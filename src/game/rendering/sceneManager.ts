import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AiDifficulty, GameEvent, MatchHudSnapshot, MatchState, TeamId } from '../types';
import { BotController } from '../ai/botController';
import { soundEngine } from '../audio/soundEngine';
import { distance2D, isBlockedByObstacle } from '../core/arenaLayout';
import { buildHudSnapshot, createMatchState, stepMatch } from '../core/simulation';
import { InputController } from '../input/inputController';
import { buildArena, type ArenaVisuals } from './arenaBuilder';
import { createBananaMesh, createCharacterRig, updateCharacterAnimation, type CharacterRig } from './characterRig';
import { createFirstPersonViewModel, type FirstPersonViewModel } from './firstPersonView';
import { createArenaTextures, type ArenaTextureSet } from './textures';
import gameConfig from '../../config/gameConfig.json';

export type CameraPreset = 'first-person' | 'chase' | 'action' | 'overhead';

export interface SceneFeedback {
  hitMarker: number; // 0..1 fading X on crosshair
  recoilBloom: number; // 0..1 crosshair kick
  targetLocked: boolean; // enemy aligned with crosshair / aim beam
  screenFlash: 'none' | 'hit' | 'score' | 'steal' | 'collect';
  screenFlashStrength: number; // 0..1
  weatherBlend: number; // 0 winter, 1 tropical Kerala summer
}

const CAMERA_PRESETS: Record<CameraPreset, { pitch: number; dist: number; fov: number; label: string }> = {
  'first-person': { pitch: 0.0, dist: 0.0, fov: 68, label: '1st' },
  chase: { pitch: 0.34, dist: 11.2, fov: 56, label: 'Chase' },
  action: { pitch: 0.54, dist: 14.2, fov: 52, label: 'Action' },
  overhead: { pitch: 0.96, dist: 21.0, fov: 50, label: 'Top' },
};

// Palette endpoints for smooth freezing winter <-> blazing Kerala summer transitions
const WINTER_SKY = new THREE.Color(0x9bd0f2);
const SUMMER_SKY = new THREE.Color(0xf6cf88);
const WINTER_FOG = new THREE.Color(0xbce0f7);
const SUMMER_FOG = new THREE.Color(0xf5d69f);
const WINTER_HEMI_SKY = new THREE.Color(0xdbeafe);
const SUMMER_HEMI_SKY = new THREE.Color(0xfef3c7);
const WINTER_HEMI_GROUND = new THREE.Color(0x7aa2c4);
const SUMMER_HEMI_GROUND = new THREE.Color(0x7a9326);
const WINTER_KEY = new THREE.Color(0xeef6ff);
const SUMMER_KEY = new THREE.Color(0xffe19c);
const WINTER_RIM = new THREE.Color(0x7dd3fc);
const SUMMER_RIM = new THREE.Color(0xfbbf24);

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _fpsLookDir = new THREE.Vector3();
const _tmpColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class SceneManager {
  private readonly container: HTMLElement;
  private readonly humanTeam: TeamId;
  private readonly difficulty: AiDifficulty;
  private readonly onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  private readonly onFeedback?: (fb: SceneFeedback) => void;
  private readonly input = new InputController();
  private readonly bot: BotController;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private keySun: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private textures: ArenaTextureSet;
  private arena: ArenaVisuals;
  private rigs: Record<TeamId, CharacterRig>;
  private fpView: FirstPersonViewModel;
  private environmentTex: THREE.Texture | null = null;
  private aimBeam: THREE.Mesh;
  private aimLandingRing: THREE.Mesh;
  private aimLandingDot: THREE.Mesh;
  private objectiveArrow: THREE.Group;
  private snowballGeo: THREE.BufferGeometry;
  private snowballMat: THREE.MeshPhysicalMaterial;
  private bananaTemplate: THREE.Group;
  private projectileMeshes = new Map<number, THREE.Object3D>();
  private particles: BurstParticle[] = [];
  private rings: ShockRing[] = [];
  private particleGeo = new THREE.IcosahedronGeometry(0.16, 0);
  private shockRingGeo = new THREE.RingGeometry(0.55, 0.85, 24);

  private matchState: MatchState;
  private cameraYaw: number;
  private cameraPitch = CAMERA_PRESETS.action.pitch;
  private fpsPitch = 0; // vertical look in first-person
  private cameraDist = CAMERA_PRESETS.action.dist;
  private targetPitch = CAMERA_PRESETS.action.pitch;
  private targetDist = CAMERA_PRESETS.action.dist;
  private targetFov = CAMERA_PRESETS.action.fov;
  private cameraPreset: CameraPreset = 'action';
  private lastThirdPersonPreset: Exclude<CameraPreset, 'first-person'> = 'action';

  // Feel, juice & dynamic weather state
  private weatherBlend = 0.5;
  private lastAudioBlend = -1;
  private shakeTrauma = 0;
  private hitMarker = 0;
  private recoilBloom = 0;
  private recoilPitchOffset = 0;
  private targetLocked = false;
  private screenFlash: SceneFeedback['screenFlash'] = 'none';
  private screenFlashStrength = 0;
  private feedbackEmitTimer = 0;

  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private activeTouchLookId: number | null = null;
  private activeNativeTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private usingNativeTouch = false;
  private lastFrameTime = performance.now();
  private simAccumulator = 0;
  private readonly fixedDt = 1 / 60;
  private paused = false;
  private hudEmitTimer = 0;
  private frameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    humanTeam: TeamId,
    difficulty: AiDifficulty,
    onHudUpdate: (snapshot: MatchHudSnapshot) => void,
    onFeedback?: (fb: SceneFeedback) => void,
  ) {
    this.container = container;
    this.humanTeam = humanTeam;
    this.difficulty = difficulty;
    this.onHudUpdate = onHudUpdate;
    this.onFeedback = onFeedback;
    this.bot = new BotController(humanTeam === 'santa' ? 'maveli' : 'santa', difficulty);
    this.isSoftwareGl = detectSoftwareGl();

    // Start camera behind player facing enemy territory
    this.cameraYaw = humanTeam === 'santa' ? -Math.PI / 2 : Math.PI / 2;
    this.weatherBlend = humanTeam === 'santa' ? 0.08 : 0.92;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    (this.renderer.domElement.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = 'none';
    this.container.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Scene & dynamic horizon-matched fog
    this.scene = new THREE.Scene();
    this.scene.background = WINTER_SKY.clone().lerp(SUMMER_SKY, this.weatherBlend);
    this.fog = new THREE.FogExp2(
      WINTER_FOG.clone().lerp(SUMMER_FOG, this.weatherBlend).getHex(),
      0.013,
    );
    this.scene.fog = this.fog;

    // Studio environment reflections (RoomEnvironment) for metallic gold/crown highlights
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environmentTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.environmentTex;
    pmrem.dispose();

    this.shockRingGeo.rotateX(-Math.PI / 2);

    // Cached projectile geometry & material pool (zero GC / allocation spikes during combat)
    this.snowballGeo = new THREE.IcosahedronGeometry(gameConfig.projectile.radius, 1);
    this.snowballMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0f9ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.2,
      clearcoat: 0.65,
      flatShading: true,
    });
    this.bananaTemplate = createBananaMesh(0.95, false);

    // Camera (must be added to scene so First-Person ViewModel renders cleanly as child)
    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(CAMERA_PRESETS.action.fov, aspect, 0.14, 240);
    this.scene.add(this.camera);

    // First-person hand + ammo viewmodel
    this.fpView = createFirstPersonViewModel(humanTeam);
    this.camera.add(this.fpView.root);

    // Warm/cool 3-point lighting rig (dynamically blended per territory!)
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x6b8e23, 0.92);
    this.scene.add(this.hemiLight);

    this.keySun = new THREE.DirectionalLight(0xfff4d6, 1.92);
    this.keySun.position.set(16, 30, 20);
    this.keySun.castShadow = !this.isSoftwareGl;
    this.keySun.shadow.mapSize.set(1024, 1024);
    this.keySun.shadow.camera.near = 6;
    this.keySun.shadow.camera.far = 85;
    this.keySun.shadow.camera.left = -32;
    this.keySun.shadow.camera.right = 32;
    this.keySun.shadow.camera.top = 24;
    this.keySun.shadow.camera.bottom = -24;
    this.keySun.shadow.bias = -0.0005;
    this.keySun.shadow.normalBias = 0.025;
    this.scene.add(this.keySun);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    this.rimLight.position.set(-22, 14, -18);
    this.scene.add(this.rimLight);

    // Textures, Arena, Characters
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createArenaTextures(maxAniso);
    this.arena = buildArena(this.textures);
    this.scene.add(this.arena.group);

    this.rigs = {
      santa: createCharacterRig('santa', this.textures.contactShadow),
      maveli: createCharacterRig('maveli', this.textures.contactShadow),
    };
    this.scene.add(this.rigs.santa.root, this.rigs.maveli.root);

    // Highlighted straight-line projectile aim beam + landing target marker (3rd person)
    const aimColor = humanTeam === 'santa' ? 0x38bdf8 : 0xfacc15;
    const beamGeo = new THREE.BoxGeometry(0.22, 0.06, 1);
    beamGeo.translate(0, 0, 0.5);
    this.aimBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: aimColor,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.scene.add(this.aimBeam);

    const landingGeo = new THREE.RingGeometry(0.45, 0.78, 24);
    landingGeo.rotateX(-Math.PI / 2);
    this.aimLandingRing = new THREE.Mesh(
      landingGeo,
      new THREE.MeshBasicMaterial({
        color: aimColor,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.scene.add(this.aimLandingRing);

    const dotGeo = new THREE.CircleGeometry(0.26, 16);
    dotGeo.rotateX(-Math.PI / 2);
    this.aimLandingDot = new THREE.Mesh(
      dotGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.scene.add(this.aimLandingDot);

    // Diegetic floating objective waypoint arrow around human player
    this.objectiveArrow = new THREE.Group();
    const arrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.64, 4),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }),
    );
    arrowCone.rotation.x = Math.PI / 2;
    arrowCone.position.set(0, 0.14, 2.05);
    this.objectiveArrow.add(arrowCone);
    this.scene.add(this.objectiveArrow);

    this.matchState = createMatchState(humanTeam);
    this.syncVisualsFromState(0.016);
    this.snapCameraToPlayer();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind input, swipe-look (both Pointer + direct Touch fallback for mobile iframes/WebViews), & resize listeners
    this.input.attach();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleWindowBlur);
    this.container.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);
    this.container.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    window.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    window.addEventListener('touchend', this.handleTouchEnd);
    window.addEventListener('touchcancel', this.handleTouchEnd);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    // Start ambient audio & background groove
    soundEngine.startMatchAudio();
    soundEngine.setWeatherBlend(this.weatherBlend);

    this.onHudUpdate(buildHudSnapshot(this.matchState, this.humanTeam));
    this.emitFeedback();
    this.lastFrameTime = performance.now();
    this.loop();
  }

  public getInputController(): InputController {
    return this.input;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.lastFrameTime = performance.now();
    this.simAccumulator = 0;
    soundEngine.setMusicPaused(paused);
  }

  public rotateCameraByDelta(deltaX: number, deltaY = 0): void {
    if (this.cameraPreset === 'first-person') {
      this.cameraYaw -= deltaX * 0.0085;
      this.fpsPitch = Math.max(-0.42, Math.min(0.42, this.fpsPitch - deltaY * 0.0055));
      return;
    }
    this.cameraYaw -= deltaX * 0.0092;
    const nextPitch = Math.max(0.22, Math.min(1.15, this.targetPitch + deltaY * 0.0052));
    this.targetPitch = nextPitch;
    this.cameraPitch = nextPitch;
  }

  public toggleFirstPerson(): CameraPreset {
    if (this.cameraPreset === 'first-person') {
      this.cameraPreset = this.lastThirdPersonPreset;
      soundEngine.playViewToggle(false);
    } else {
      this.lastThirdPersonPreset = this.cameraPreset;
      this.cameraPreset = 'first-person';
      this.fpsPitch = 0;
      soundEngine.playViewToggle(true);
    }
    this.input.setTouchAim(0, 0);
    this.activeTouchLookId = null;
    this.activeNativeTouchId = null;
    const preset = CAMERA_PRESETS[this.cameraPreset];
    this.targetPitch = preset.pitch;
    this.targetDist = preset.dist;
    this.targetFov = preset.fov;
    return this.cameraPreset;
  }

  public cycleCameraPreset(): CameraPreset {
    const order: CameraPreset[] = ['first-person', 'chase', 'action', 'overhead'];
    const idx = order.indexOf(this.cameraPreset);
    const next = order[(idx + 1) % order.length];
    const wasFps = this.cameraPreset === 'first-person';
    this.cameraPreset = next;
    if (next !== 'first-person') {
      this.lastThirdPersonPreset = next;
    } else {
      this.fpsPitch = 0;
    }
    const preset = CAMERA_PRESETS[next];
    this.targetPitch = preset.pitch;
    this.targetDist = preset.dist;
    this.targetFov = preset.fov;
    if (wasFps !== (next === 'first-person')) {
      soundEngine.playViewToggle(next === 'first-person');
    }
    return next;
  }

  public getCameraPreset(): CameraPreset {
    return this.cameraPreset;
  }

  public resetCameraBehindPlayer(): void {
    this.cameraYaw = this.humanTeam === 'santa' ? -Math.PI / 2 : Math.PI / 2;
    this.cameraPreset = 'action';
    this.lastThirdPersonPreset = 'action';
    this.fpsPitch = 0;
    this.targetPitch = CAMERA_PRESETS.action.pitch;
    this.targetDist = CAMERA_PRESETS.action.dist;
    this.targetFov = CAMERA_PRESETS.action.fov;
  }

  public restartMatch(): void {
    this.projectileMeshes.forEach((m) => this.scene.remove(m));
    this.projectileMeshes.clear();
    this.matchState = createMatchState(this.humanTeam);
    this.simAccumulator = 0;
    this.paused = false;
    this.shakeTrauma = 0;
    this.hitMarker = 0;
    this.recoilBloom = 0;
    this.screenFlashStrength = 0;
    soundEngine.setMusicPaused(false);
    this.resetCameraBehindPlayer();
    this.syncVisualsFromState(0.016);
    this.snapCameraToPlayer();
    this.onHudUpdate(buildHudSnapshot(this.matchState, this.humanTeam));
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private isUiTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('[data-ui-control="true"], button'));
  }

  private handleWindowBlur = (): void => {
    this.isDraggingCamera = false;
    this.activeTouchLookId = null;
    this.activeNativeTouchId = null;
  };

  private handleTouchStart = (e: TouchEvent): void => {
    this.usingNativeTouch = true;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (this.isUiTarget(touch.target)) continue;
      if (this.activeNativeTouchId === null) {
        this.activeNativeTouchId = touch.identifier;
        this.lastTouchX = touch.clientX;
        this.lastTouchY = touch.clientY;
        break;
      }
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.activeNativeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === this.activeNativeTouchId) {
        e.preventDefault();
        const dx = touch.clientX - this.lastTouchX;
        const dy = touch.clientY - this.lastTouchY;
        this.lastTouchX = touch.clientX;
        this.lastTouchY = touch.clientY;
        this.rotateCameraByDelta(dx, dy);
        break;
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (this.activeNativeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeNativeTouchId) {
        this.activeNativeTouchId = null;
        break;
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.isUiTarget(e.target)) return;
    if (e.pointerType === 'touch') {
      if (this.usingNativeTouch) return;
      if (this.activeTouchLookId === null) {
        this.activeTouchLookId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        try {
          this.container.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if unsupported
        }
      }
      return;
    }
    this.isDraggingCamera = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (this.usingNativeTouch) return;
      if (e.pointerId === this.activeTouchLookId) {
        this.rotateCameraByDelta(e.clientX - this.lastPointerX, e.clientY - this.lastPointerY);
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      return;
    }
    if (!this.isDraggingCamera) return;
    this.rotateCameraByDelta(e.clientX - this.lastPointerX, e.clientY - this.lastPointerY);
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (e.pointerId === this.activeTouchLookId) {
        this.activeTouchLookId = null;
      }
      return;
    }
    if (!this.isDraggingCamera) return;
    this.isDraggingCamera = false;
    const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    if (e.button === 0 && moved < 6 && !this.paused && this.matchState.status === 'playing') {
      this.input.triggerThrow();
    }
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (e.pointerId === this.activeTouchLookId) {
      this.activeTouchLookId = null;
    }
    this.isDraggingCamera = false;
  };

  private addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private triggerFlash(type: SceneFeedback['screenFlash'], strength = 0.7): void {
    this.screenFlash = type;
    this.screenFlashStrength = Math.max(this.screenFlashStrength, strength);
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed = 5.5): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const spd = 2.0 + Math.random() * speed;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.0 + Math.random() * 4.8,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.3,
        rotSpeed: (Math.random() - 0.5) * 12,
      });
    }
  }

  private spawnRing(x: number, y: number, z: number, color: number, maxScale = 3.2): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockRingGeo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0, maxLife: 0.48, maxScale });
  }

  private processEvents(events: GameEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'collect' && ev.actor) {
        soundEngine.playCollect(ev.actor);
        this.spawnBurst(
          ev.x ?? 0,
          1.1,
          ev.z ?? 0,
          ev.actor === 'santa' ? 0xbae6fd : 0xfacc15,
          9,
          4.2,
        );
        this.spawnRing(ev.x ?? 0, 0.14, ev.z ?? 0, ev.actor === 'santa' ? 0x38bdf8 : 0xfacc15, 2.6);
        if (ev.actor === this.humanTeam) {
          this.fpView.triggerCollect();
          this.triggerFlash('collect', 0.4);
          this.addShake(0.12);
        }
      } else if (ev.type === 'throw') {
        soundEngine.playThrow();
        if (ev.actor === this.humanTeam) {
          this.fpView.triggerThrow();
          this.recoilBloom = 1;
          this.recoilPitchOffset = this.cameraPreset === 'first-person' ? 0.048 : 0.01;
          this.addShake(0.16);
        }
      } else if (ev.type === 'hit') {
        if (ev.message === 'player') {
          soundEngine.playHitPlayer();
          this.spawnBurst(
            ev.x ?? 0,
            1.35,
            ev.z ?? 0,
            ev.actor === 'santa' ? 0xe0f2fe : 0xfacc15,
            18,
            6.5,
          );
          this.spawnRing(ev.x ?? 0, 0.2, ev.z ?? 0, ev.actor === 'santa' ? 0x38bdf8 : 0xf97316, 4.0);
          if (ev.actor === this.humanTeam) {
            this.hitMarker = 1;
            this.addShake(0.32);
          } else if (ev.target === this.humanTeam) {
            this.addShake(0.68);
            this.triggerFlash('hit', 0.92);
          }
        } else {
          soundEngine.playHitObstacle();
          this.spawnBurst(ev.x ?? 0, 1.2, ev.z ?? 0, 0xf8fafc, 6, 3.6);
        }
      } else if (ev.type === 'steal') {
        soundEngine.playSteal();
        this.spawnBurst(ev.x ?? 0, 1.5, ev.z ?? 0, 0xfbbf24, 15, 5.8);
        this.spawnRing(ev.x ?? 0, 0.16, ev.z ?? 0, 0xfacc15, 3.6);
        if (ev.actor === this.humanTeam) {
          this.triggerFlash('steal', 0.65);
          this.addShake(0.24);
        }
      } else if (ev.type === 'item-return') {
        soundEngine.playItemReturn();
        this.spawnBurst(
          ev.x ?? 0,
          1.5,
          ev.z ?? 0,
          ev.target === 'santa' ? 0x38bdf8 : 0xf97316,
          12,
          4.8,
        );
        this.spawnRing(ev.x ?? 0, 0.16, ev.z ?? 0, ev.target === 'santa' ? 0x38bdf8 : 0xf97316, 3.0);
      } else if (ev.type === 'deposit') {
        soundEngine.playDeposit();
        this.spawnBurst(
          ev.x ?? 0,
          1.8,
          ev.z ?? 0,
          ev.actor === 'santa' ? 0x38bdf8 : 0xfacc15,
          26,
          7.2,
        );
        this.spawnBurst(ev.x ?? 0, 2.1, ev.z ?? 0, 0xfef08a, 14, 6.4);
        this.spawnRing(ev.x ?? 0, 0.2, ev.z ?? 0, 0x4ade80, 5.2);
        this.addShake(ev.actor === this.humanTeam ? 0.36 : 0.22);
        if (ev.actor === this.humanTeam) {
          this.triggerFlash('score', 0.85);
        }
      } else if (ev.type === 'respawn') {
        soundEngine.playRespawn();
        this.spawnBurst(ev.x ?? 0, 1.2, ev.z ?? 0, 0xffffff, 12, 4.4);
        this.spawnRing(ev.x ?? 0, 0.16, ev.z ?? 0, ev.actor === 'santa' ? 0x38bdf8 : 0xfacc15, 3.1);
      } else if (ev.type === 'match-end') {
        soundEngine.playMatchEnd(ev.actor === this.humanTeam);
      }
    }
  }

  private updateAtmosphere(dt: number, t: number): void {
    const human = this.matchState.players[this.humanTeam];
    const targetBlend = smoothstep(-14, 14, human.x); // 0 winter, 1 blazing summer
    this.weatherBlend = THREE.MathUtils.damp(this.weatherBlend, targetBlend, 3.2, dt);
    const b = this.weatherBlend;

    // Smoothly blend sky, fog color & fog density (thicker misty frost in winter!)
    _tmpColor.copy(WINTER_SKY).lerp(SUMMER_SKY, b);
    (this.scene.background as THREE.Color).copy(_tmpColor);
    this.fog.color.copy(WINTER_FOG).lerp(SUMMER_FOG, b);
    this.fog.density = THREE.MathUtils.lerp(0.0165, 0.0105, b);

    // Lighting temperature & exposure shift
    this.hemiLight.color.copy(WINTER_HEMI_SKY).lerp(SUMMER_HEMI_SKY, b);
    this.hemiLight.groundColor.copy(WINTER_HEMI_GROUND).lerp(SUMMER_HEMI_GROUND, b);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.88, b);

    this.keySun.color.copy(WINTER_KEY).lerp(SUMMER_KEY, b);
    this.keySun.intensity = THREE.MathUtils.lerp(1.52, 2.38, b);
    this.rimLight.color.copy(WINTER_RIM).lerp(SUMMER_RIM, b);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.82, 0.56, b);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06, 1.13, b);

    // Crossfade environmental ambience audio only when blend changes meaningfully
    if (Math.abs(b - this.lastAudioBlend) >= 0.02) {
      this.lastAudioBlend = b;
      soundEngine.setWeatherBlend(b);
    }

    // Update GLSL heat-haze waves & drifting sun glow in Kerala zone
    this.arena.heatHazeMat.uniforms.uTime.value = t;
    this.arena.heatHazeMat.uniforms.uIntensity.value = 0.72 + b * 0.6;
    const sunPulse = 1 + Math.sin(t * 1.4) * 0.04;
    this.arena.sunDisc.scale.setScalar(sunPulse);

    // Subtle flicker on Maveli's Nilavilakku lamp halos
    for (let i = 0; i < this.arena.lampHalos.length; i++) {
      const h = this.arena.lampHalos[i];
      const f = 0.94 + Math.sin(t * 7.5 + i * 2.1) * 0.08;
      h.scale.setScalar(f);
    }

    // Wind-driven multi-depth falling snow in Santa's winter territory
    const snowArr = (this.arena.snowParticles.geometry.attributes.position as THREE.BufferAttribute)
      .array as Float32Array;
    for (let i = 0; i < snowArr.length; i += 3) {
      snowArr[i + 1] -= dt * 2.35;
      snowArr[i + 2] += dt * (1.25 + Math.sin(t * 0.7 + i) * 0.4);
      snowArr[i] += Math.sin(t * 1.2 + i * 0.3) * dt * 0.45;
      if (snowArr[i + 1] < 0) snowArr[i + 1] = 16;
      if (snowArr[i + 2] > 19) snowArr[i + 2] = -19;
      if (snowArr[i] > -0.5) snowArr[i] = -32;
      if (snowArr[i] < -33) snowArr[i] = -1;
    }
    this.arena.snowParticles.geometry.attributes.position.needsUpdate = true;

    const snowFarArr = (
      this.arena.snowFarParticles.geometry.attributes.position as THREE.BufferAttribute
    ).array as Float32Array;
    for (let i = 0; i < snowFarArr.length; i += 3) {
      snowFarArr[i + 1] -= dt * 1.4;
      snowFarArr[i + 2] += dt * 0.95;
      if (snowFarArr[i + 1] < 0) snowFarArr[i + 1] = 18;
      if (snowFarArr[i + 2] > 22) snowFarArr[i + 2] = -22;
    }
    this.arena.snowFarParticles.geometry.attributes.position.needsUpdate = true;

    // Gentle low-lying winter mist drift (faces camera softly without obstructing vision)
    for (let i = 0; i < this.arena.frostMistPlanes.length; i++) {
      const m = this.arena.frostMistPlanes[i];
      m.mesh.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * 2.8;
      m.mesh.position.z = m.baseZ + Math.cos(t * m.speed * 0.8 + m.phase) * 1.6;
      m.mesh.lookAt(this.camera.position.x, m.mesh.position.y, this.camera.position.z);
    }

    // Warm golden pollen / marigold petal updrafts in Kerala zone
    const petalArr = (this.arena.petalParticles.geometry.attributes.position as THREE.BufferAttribute)
      .array as Float32Array;
    for (let i = 0; i < petalArr.length; i += 3) {
      petalArr[i + 1] -= dt * 0.65;
      petalArr[i] += Math.sin(t * 0.9 + i) * dt * 0.55;
      petalArr[i + 2] += Math.cos(t * 0.7 + i) * dt * 0.35;
      if (petalArr[i + 1] < 0) petalArr[i + 1] = 13;
    }
    this.arena.petalParticles.geometry.attributes.position.needsUpdate = true;
  }

  private syncVisualsFromState(dt: number): void {
    const t = this.matchState.elapsedTime;
    const isFps = this.cameraPreset === 'first-person';

    // 1. Update players with expressive smooth animations
    (['santa', 'maveli'] as TeamId[]).forEach((team) => {
      const p = this.matchState.players[team];
      const rig = this.rigs[team];
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.facingAngle;

      // Hide own body in first-person so camera never clips inside the skull
      const hideLocalBody = isFps && team === this.humanTeam;
      rig.root.visible = !hideLocalBody && (!p.eliminated || p.hitAnimTimer > 0.05);

      const speedRatio = Math.hypot(p.vx, p.vz) / gameConfig.player.moveSpeed;
      updateCharacterAnimation(
        rig,
        p.animState,
        t,
        speedRatio,
        p.ammo,
        p.carryingItem,
        p.spawnProtectionTimer > 0 && !p.eliminated,
        dt,
      );
    });

    // 1b. Update First-Person Hand & Ammo Viewmodel
    const human = this.matchState.players[this.humanTeam];
    const humanSpeedRatio = Math.hypot(human.vx, human.vz) / gameConfig.player.moveSpeed;
    this.fpView.update(
      dt,
      t,
      humanSpeedRatio,
      human.ammo,
      human.carryingItem,
      isFps && !human.eliminated,
    );

    // 2. Sync projectiles using pooled geometries & materials (straight-line motion)
    const activeIds = new Set<number>();
    for (let i = 0; i < this.matchState.projectiles.length; i++) {
      const proj = this.matchState.projectiles[i];
      activeIds.add(proj.id);
      let mesh = this.projectileMeshes.get(proj.id);
      if (!mesh) {
        if (proj.owner === 'santa') {
          mesh = new THREE.Mesh(this.snowballGeo, this.snowballMat);
        } else {
          mesh = this.bananaTemplate.clone();
        }
        this.scene.add(mesh);
        this.projectileMeshes.set(proj.id, mesh);
      }
      mesh.position.set(proj.x, proj.y, proj.z);
      mesh.rotation.y += dt * 11;
      mesh.rotation.x += dt * 8;
    }
    this.projectileMeshes.forEach((mesh, id) => {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    });

    // 2b. Check straight-line target alignment (drives FPS reticle lock AND 3rd-person aim beam!)
    const enemyTeam: TeamId = this.humanTeam === 'santa' ? 'maveli' : 'santa';
    const enemy = this.matchState.players[enemyTeam];
    const dirX = isFps ? -Math.sin(this.cameraYaw) : Math.sin(human.facingAngle);
    const dirZ = isFps ? -Math.cos(this.cameraYaw) : Math.cos(human.facingAngle);
    const startX = human.x + dirX * 0.9;
    const startZ = human.z + dirZ * 0.9;
    const maxRange = gameConfig.projectile.maxRange;
    const step = 0.5;
    let dist = 0;
    let hitsEnemy = false;

    if (!human.eliminated && human.ammo > 0) {
      for (let d = step; d <= maxRange; d += step) {
        const px = startX + dirX * d;
        const pz = startZ + dirZ * d;
        if (
          !enemy.eliminated &&
          distance2D(px, pz, enemy.x, enemy.z) <= gameConfig.projectile.hitRadius + 0.1
        ) {
          dist = d;
          hitsEnemy = true;
          break;
        }
        if (isBlockedByObstacle(px, pz, gameConfig.projectile.radius)) {
          dist = Math.max(0.5, d - step * 0.4);
          break;
        }
        dist = d;
      }
    }
    this.targetLocked = hitsEnemy;

    const showBeam = !isFps && !human.eliminated && human.ammo > 0;
    this.aimBeam.visible = showBeam;
    this.aimLandingRing.visible = showBeam;
    this.aimLandingDot.visible = showBeam;

    if (showBeam) {
      const endX = startX + dirX * dist;
      const endZ = startZ + dirZ * dist;
      const teamColor = this.humanTeam === 'santa' ? 0x38bdf8 : 0xfacc15;
      const beamColor = hitsEnemy ? 0xf97316 : teamColor;

      this.aimBeam.position.set(startX, 0.14, startZ);
      this.aimBeam.rotation.y = human.facingAngle;
      this.aimBeam.scale.set(hitsEnemy ? 1.45 : 1, 1, Math.max(0.6, dist));
      (this.aimBeam.material as THREE.MeshBasicMaterial).color.setHex(beamColor);
      (this.aimBeam.material as THREE.MeshBasicMaterial).opacity = hitsEnemy ? 0.92 : 0.62;

      const pulse = 1 + Math.sin(t * 7) * (hitsEnemy ? 0.18 : 0.07);
      this.aimLandingRing.position.set(endX, 0.12, endZ);
      this.aimLandingRing.scale.setScalar(hitsEnemy ? pulse * 1.25 : pulse);
      (this.aimLandingRing.material as THREE.MeshBasicMaterial).color.setHex(beamColor);

      this.aimLandingDot.position.set(endX, 0.13, endZ);
      (this.aimLandingDot.material as THREE.MeshBasicMaterial).color.setHex(
        hitsEnemy ? 0xfef08a : 0xffffff,
      );
    }

    // 2c. Diegetic objective waypoint arrow (compact in 3rd-person; tucked lower in FPS)
    if (human.eliminated) {
      this.objectiveArrow.visible = false;
    } else {
      let goalX = this.matchState.lockers[enemyTeam].x;
      let goalZ = this.matchState.lockers[enemyTeam].z;
      let arrowColor = this.humanTeam === 'santa' ? 0x38bdf8 : 0xfacc15;

      if (human.carryingItem !== null) {
        goalX = gameConfig.teams[this.humanTeam].hqDeposit.x;
        goalZ = gameConfig.teams[this.humanTeam].hqDeposit.z;
        arrowColor = 0x4ade80;
      } else if (human.ammo === 0) {
        let bestDist = Infinity;
        for (let i = 0; i < this.matchState.ammoSources.length; i++) {
          const s = this.matchState.ammoSources[i];
          if (s.team !== this.humanTeam) continue;
          const d = Math.hypot(s.x - human.x, s.z - human.z);
          if (d < bestDist) {
            bestDist = d;
            goalX = s.x;
            goalZ = s.z;
          }
        }
        arrowColor = 0xfbbf24;
      }

      const distGoal = Math.hypot(goalX - human.x, goalZ - human.z);
      this.objectiveArrow.visible = !isFps && distGoal > 4.2;
      this.objectiveArrow.position.set(human.x, 0.08 + Math.sin(t * 4.5) * 0.04, human.z);
      this.objectiveArrow.rotation.y = Math.atan2(goalX - human.x, goalZ - human.z);
      const cone = this.objectiveArrow.children[0] as THREE.Mesh;
      (cone.material as THREE.MeshBasicMaterial).color.setHex(arrowColor);
    }

    // 3. Sync locker stock visibility
    (['santa', 'maveli'] as TeamId[]).forEach((owner) => {
      const lv = this.arena.lockers[owner];
      const stock = this.matchState.lockers[owner].availableStock;
      lv.stockMeshes.forEach((m, idx) => {
        m.visible = idx < stock;
        if (m.visible) {
          m.rotation.y = Math.sin(t * 1.4 + idx) * 0.14;
        }
      });
      lv.beaconRing.scale.setScalar(0.96 + Math.sin(t * 2.8) * 0.04);
    });

    // 4. Sync ammo source cooldown rings & floating pickup bob
    for (let i = 0; i < this.arena.ammoSources.length; i++) {
      const av = this.arena.ammoSources[i];
      const src = this.matchState.ammoSources.find((s) => s.id === av.id);
      if (!src) continue;
      const ready = src.cooldownTimer <= 0;
      av.topVisual.visible = ready;
      if (ready && av.team === 'santa') {
        av.topVisual.position.y = 1.45 + Math.sin(t * 3 + i) * 0.12;
        av.topVisual.rotation.y = t * 1.5;
      }
      (av.ring.material as THREE.MeshBasicMaterial).opacity = ready ? 0.72 : 0.2;
    }

    // 5. Pulse deposit zone rings subtly when human is carrying stolen item
    const humanCarrying = this.matchState.players[this.humanTeam].carryingItem !== null;
    const depositRing = this.arena.depositRings[this.humanTeam];
    depositRing.scale.setScalar(humanCarrying ? 1.0 + Math.sin(t * 6) * 0.07 : 1.0);
    (depositRing.material as THREE.MeshBasicMaterial).opacity = humanCarrying ? 0.96 : 0.55;

    // 6. Update atmospheric weather systems
    this.updateAtmosphere(dt, t);

    // 7. Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const bp = this.particles[i];
      bp.life += dt;
      if (bp.life >= bp.maxLife) {
        this.scene.remove(bp.mesh);
        (bp.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      bp.vy -= 9.8 * dt;
      bp.mesh.position.x += bp.vx * dt;
      bp.mesh.position.y += bp.vy * dt;
      bp.mesh.position.z += bp.vz * dt;
      bp.mesh.rotation.x += bp.rotSpeed * dt;
      bp.mesh.rotation.y += bp.rotSpeed * 0.7 * dt;
      const ratio = 1 - bp.life / bp.maxLife;
      bp.mesh.scale.setScalar(ratio);
      (bp.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }

    // 8. Update expanding shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      const easeOut = 1 - Math.pow(1 - p, 2);
      r.mesh.scale.setScalar(0.6 + easeOut * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
    }

    // Decay HUD feedback timers
    if (this.hitMarker > 0) this.hitMarker = Math.max(0, this.hitMarker - dt * 4.2);
    if (this.recoilBloom > 0) this.recoilBloom = Math.max(0, this.recoilBloom - dt * 5.2);
    if (this.screenFlashStrength > 0) {
      this.screenFlashStrength = Math.max(0, this.screenFlashStrength - dt * 3.0);
    }
    this.recoilPitchOffset = THREE.MathUtils.damp(this.recoilPitchOffset, 0, 14, dt);
  }

  private emitFeedback(): void {
    if (!this.onFeedback) return;
    this.onFeedback({
      hitMarker: this.hitMarker,
      recoilBloom: this.recoilBloom,
      targetLocked: this.targetLocked,
      screenFlash: this.screenFlash,
      screenFlashStrength: this.screenFlashStrength,
      weatherBlend: this.weatherBlend,
    });
  }

  private snapCameraToPlayer(): void {
    const p = this.matchState.players[this.humanTeam];
    if (this.cameraPreset === 'first-person') {
      this.camera.position.set(p.x, 1.56 + p.y, p.z);
      const fwdX = -Math.sin(this.cameraYaw);
      const fwdZ = -Math.cos(this.cameraYaw);
      _camTarget.set(p.x + fwdX * 10, 1.56 + Math.sin(this.fpsPitch) * 10, p.z + fwdZ * 10);
      this.camera.lookAt(_camTarget);
      return;
    }
    _camTarget.set(p.x, 1.85, p.z);
    const horiz = Math.cos(this.cameraPitch) * this.cameraDist;
    this.camera.position.set(
      p.x + Math.sin(this.cameraYaw) * horiz,
      Math.sin(this.cameraPitch) * this.cameraDist + 1.4,
      p.z + Math.cos(this.cameraYaw) * horiz,
    );
    this.camera.lookAt(_camTarget);
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-9.5 * dt);
    const isFps = this.cameraPreset === 'first-person';

    // Right aim joystick turns camera smoothly in FPS OR pans when held firmly in 3rd-person
    const aim = this.input.getTouchAim();
    if (isFps) {
      if (Math.abs(aim.x) > 0.08) {
        this.cameraYaw -= aim.x * 2.55 * dt;
      }
      if (Math.abs(aim.y) > 0.08) {
        this.fpsPitch = Math.max(-0.32, Math.min(0.32, this.fpsPitch - aim.y * 1.15 * dt));
      }
    } else if (Math.abs(aim.x) > 0.72) {
      this.cameraYaw -= Math.sign(aim.x) * (Math.abs(aim.x) - 0.72) * 2.4 * dt;
    }

    // Smoothly interpolate FOV (wider in first-person + tiny punch on throw)
    const fovTarget = this.targetFov + this.recoilBloom * (isFps ? 2.8 : 1.0);
    if (Math.abs(this.camera.fov - fovTarget) > 0.04) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fovTarget, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma-based camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.6);
      const amt = this.shakeTrauma * this.shakeTrauma * (isFps ? 0.14 : 0.38);
      shakeX = (Math.random() - 0.5) * 2 * amt;
      shakeY = (Math.random() - 0.5) * 2 * amt;
    }

    const p = this.matchState.players[this.humanTeam];
    if (isFps) {
      const speedRatio = Math.hypot(p.vx, p.vz) / gameConfig.player.moveSpeed;
      const strideBob =
        !p.eliminated && speedRatio > 0.1
          ? Math.sin(this.matchState.elapsedTime * 11.5) * 0.042 * speedRatio
          : Math.sin(this.matchState.elapsedTime * 2.4) * 0.012;

      const eyeY = (p.eliminated ? 0.95 : 1.56) + p.y + (p.y > 0.05 ? 0 : strideBob);
      _desiredCamPos.set(p.x, eyeY, p.z);
      this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-18 * dt));
      this.camera.position.x += shakeX * 0.5;
      this.camera.position.y += shakeY * 0.5;

      const totalPitch = this.fpsPitch + this.recoilPitchOffset;
      _fpsLookDir.set(
        -Math.sin(this.cameraYaw) * Math.cos(totalPitch),
        Math.sin(totalPitch),
        -Math.cos(this.cameraYaw) * Math.cos(totalPitch),
      );
      _camTarget.copy(this.camera.position).addScaledVector(_fpsLookDir, 12);
      this.camera.lookAt(_camTarget);
      return;
    }

    this.cameraPitch += (this.targetPitch - this.cameraPitch) * damp;
    this.cameraDist += (this.targetDist - this.cameraDist) * damp;

    _camTarget.set(p.x + shakeX * 0.35, 1.85 + shakeY * 0.35, p.z);
    const horiz = Math.cos(this.cameraPitch) * this.cameraDist;
    _desiredCamPos.set(
      p.x + Math.sin(this.cameraYaw) * horiz + shakeX,
      Math.sin(this.cameraPitch) * this.cameraDist + 1.4 + shakeY,
      p.z + Math.cos(this.cameraYaw) * horiz,
    );
    this.camera.position.lerp(_desiredCamPos, damp);
    this.camera.lookAt(_camTarget);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;

    if (!this.paused) {
      // Deterministic 60Hz fixed-timestep accumulator matching Unity's FixedUpdate()
      this.simAccumulator = Math.min(this.simAccumulator + dt, 0.1);
      const events: GameEvent[] = [];
      const isFps = this.cameraPreset === 'first-person';

      while (this.simAccumulator >= this.fixedDt) {
        const forwardX = -Math.sin(this.cameraYaw);
        const forwardZ = -Math.cos(this.cameraYaw);
        const humanInput = this.input.sample(forwardX, forwardZ, isFps);
        const botInput = this.bot.computeInput(this.matchState, this.fixedDt);
        const inputs =
          this.humanTeam === 'santa'
            ? { santa: humanInput, maveli: botInput }
            : { santa: botInput, maveli: humanInput };

        const stepEvents = stepMatch(this.matchState, inputs, this.fixedDt);
        for (let i = 0; i < stepEvents.length; i++) events.push(stepEvents[i]);
        this.simAccumulator -= this.fixedDt;
      }

      this.processEvents(events);
      this.syncVisualsFromState(dt);
      this.updateCamera(dt);

      // Emit React HUD snapshot at ~20Hz or immediately on key gameplay events
      this.hudEmitTimer += dt;
      if (
        this.hudEmitTimer >= 0.05 ||
        events.some(
          (e) =>
            e.type === 'match-end' ||
            e.type === 'deposit' ||
            e.type === 'steal' ||
            e.type === 'hit' ||
            e.type === 'collect',
        )
      ) {
        this.hudEmitTimer = 0;
        this.onHudUpdate(buildHudSnapshot(this.matchState, this.humanTeam));
      }

      // Emit lightweight visual feedback at ~30Hz for silky FPS crosshair & flash transitions
      this.feedbackEmitTimer += dt;
      if (this.feedbackEmitTimer >= 0.033 || events.length > 0) {
        this.feedbackEmitTimer = 0;
        this.emitFeedback();
      }
    }

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopMatchAudio();
    this.input.detach();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    this.container.removeEventListener('pointerdown', this.handlePointerDown);
    this.container.removeEventListener('touchstart', this.handleTouchStart);
    window.removeEventListener('touchmove', this.handleTouchMove);
    window.removeEventListener('touchend', this.handleTouchEnd);
    window.removeEventListener('touchcancel', this.handleTouchEnd);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    });
    this.rings.forEach((r) => {
      this.scene.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    });
    this.particleGeo.dispose();
    this.shockRingGeo.dispose();
    this.snowballGeo.dispose();
    this.snowballMat.dispose();
    this.bananaTemplate.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.aimBeam.geometry.dispose();
    (this.aimBeam.material as THREE.Material).dispose();
    this.aimLandingRing.geometry.dispose();
    (this.aimLandingRing.material as THREE.Material).dispose();
    this.aimLandingDot.geometry.dispose();
    (this.aimLandingDot.material as THREE.Material).dispose();
    this.objectiveArrow.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.projectileMeshes.forEach((m) => this.scene.remove(m));
    this.fpView.dispose();
    this.environmentTex?.dispose();
    this.rigs.santa.dispose();
    this.rigs.maveli.dispose();
    this.arena.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
