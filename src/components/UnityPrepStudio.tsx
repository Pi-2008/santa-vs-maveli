import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, CheckSquare, Download, FileCode, FileText, Package } from 'lucide-react';
import gameConfig from '../config/gameConfig.json';
import {
  downloadGameConfigJson,
  downloadUnityHandoffSpec,
  exportAssetAsGlb,
  type ExportableAssetId,
} from '../game/export/gltfExporter';
import { buildBananaTree, buildLocker, buildMaveliHq, buildPineTree, buildSantaHq } from '../game/rendering/arenaBuilder';
import { createBananaMesh, createCharacterRig, createGiftItemMesh, updateCharacterAnimation, type CharacterRig } from '../game/rendering/characterRig';
import type { AnimState } from '../game/types';

interface UnityPrepStudioProps {
  onBack: () => void;
}

const PREVIEW_ITEMS: Array<{ id: ExportableAssetId; label: string; category: string }> = [
  { id: 'santa', label: 'Santa Rig', category: 'Character' },
  { id: 'maveli', label: 'Maveli Rig', category: 'Character' },
  { id: 'gift', label: 'Christmas Gift', category: 'Item' },
  { id: 'stuffed-banana', label: 'Stuffed Banana', category: 'Item' },
  { id: 'santa-hq', label: 'Santa HQ', category: 'Building' },
  { id: 'maveli-hq', label: 'Maveli HQ', category: 'Building' },
  { id: 'locker-santa', label: 'Gift Locker', category: 'Prop' },
  { id: 'locker-maveli', label: 'Banana Locker', category: 'Prop' },
  { id: 'pine-tree', label: 'Pine Tree', category: 'Foliage' },
  { id: 'banana-tree', label: 'Banana Tree', category: 'Foliage' },
  { id: 'arena', label: 'Full Arena', category: 'Map' },
];

const ANIM_STATES: AnimState[] = ['idle', 'running', 'throwing', 'carrying', 'hit', 'respawn'];

export function UnityPrepStudio({ onBack }: UnityPrepStudioProps) {
  const [activeAsset, setActiveAsset] = useState<ExportableAssetId>('santa');
  const [animState, setAnimState] = useState<AnimState>('idle');
  const [exportStatus, setExportStatus] = useState<string>('');
  const [exporting, setExporting] = useState(false);

  const mountRef = useRef<HTMLDivElement>(null);
  const animStateRef = useRef<AnimState>(animState);
  animStateRef.current = animState;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 400);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101c31);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      45,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 400),
      0.1,
      200,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.0));
    const key = new THREE.DirectionalLight(0xfff4d6, 1.6);
    key.position.set(8, 12, 10);
    scene.add(key);

    const grid = new THREE.GridHelper(14, 14, 0x334155, 0x1e293b);
    scene.add(grid);

    const dummyC = document.createElement('canvas');
    dummyC.width = 4;
    dummyC.height = 4;
    const dummyTex = new THREE.CanvasTexture(dummyC);

    let rig: CharacterRig | null = null;
    let displayObj: THREE.Object3D;

    if (activeAsset === 'santa' || activeAsset === 'maveli') {
      rig = createCharacterRig(activeAsset, dummyTex);
      rig.root.remove(rig.root.children[0]); // Hide shadow billboard in inspector
      displayObj = rig.root;
      camera.position.set(2.4, 2.2, 4.0);
      controls.target.set(0, 1.15, 0);
    } else if (activeAsset === 'gift') {
      displayObj = createGiftItemMesh(1.8);
      camera.position.set(2.0, 1.8, 2.6);
      controls.target.set(0, 0.55, 0);
    } else if (activeAsset === 'stuffed-banana') {
      displayObj = createBananaMesh(2.2, true);
      camera.position.set(2.0, 1.6, 2.4);
      controls.target.set(0, 0.45, 0);
    } else if (activeAsset === 'santa-hq') {
      displayObj = buildSantaHq();
      camera.position.set(9.5, 6.2, 10.5);
      controls.target.set(0, 2.2, 0);
    } else if (activeAsset === 'maveli-hq') {
      displayObj = buildMaveliHq();
      camera.position.set(-9.5, 6.2, 10.5);
      controls.target.set(0, 2.2, 0);
    } else if (activeAsset === 'locker-santa') {
      displayObj = buildLocker('santa', gameConfig.teams.santa.locker.initialStock).group;
      camera.position.set(3.2, 2.4, 4.2);
      controls.target.set(0, 1.1, 0);
    } else if (activeAsset === 'locker-maveli') {
      displayObj = buildLocker('maveli', gameConfig.teams.maveli.locker.initialStock).group;
      camera.position.set(3.2, 2.4, 4.2);
      controls.target.set(0, 1.1, 0);
    } else if (activeAsset === 'pine-tree') {
      displayObj = buildPineTree(1);
      camera.position.set(4.5, 3.6, 5.5);
      controls.target.set(0, 2.0, 0);
    } else if (activeAsset === 'banana-tree') {
      displayObj = buildBananaTree(1, true);
      camera.position.set(4.5, 3.4, 5.5);
      controls.target.set(0, 1.8, 0);
    } else {
      const grp = new THREE.Group();
      const sHq = buildSantaHq();
      sHq.position.set(-23.6, 0, 0);
      const mHq = buildMaveliHq();
      mHq.position.set(23.6, 0, 0);
      const sL = buildLocker('santa', 6).group;
      sL.position.set(-21.2, 0, -5.8);
      const mL = buildLocker('maveli', 6).group;
      mL.position.set(21.2, 0, 5.8);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(52, 0.2, 32),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
      );
      floor.position.y = -0.1;
      grp.add(floor, sHq, mHq, sL, mL);
      displayObj = grp;
      grid.scale.set(4, 1, 4);
      camera.position.set(0, 28, 44);
      controls.target.set(0, 0, 0);
    }

    scene.add(displayObj);
    controls.update();

    const clock = new THREE.Clock();
    let frameId = 0;

    const tick = () => {
      frameId = requestAnimationFrame(tick);
      const elapsed = clock.getElapsedTime();
      if (rig) {
        const st = animStateRef.current;
        const carryTeam = st === 'carrying' ? (rig.team === 'santa' ? 'maveli' : 'santa') : null;
        updateCharacterAnimation(rig, st, elapsed, st === 'running' ? 1 : 0, 1, carryTeam, st === 'respawn');
      }
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    const handleResize = () => {
      const w = container.clientWidth || 640;
      const h = Math.max(1, container.clientHeight || 400);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      envTex.dispose();
      dummyTex.dispose();
      rig?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeAsset]);

  const handleExportGlb = async (id: ExportableAssetId) => {
    setExporting(true);
    setExportStatus(`Exporting ${id}...`);
    try {
      const filename = await exportAssetAsGlb(id);
      setExportStatus(`Downloaded ${filename}`);
    } catch {
      setExportStatus('Export failed. Try again.');
    } finally {
      setExporting(false);
    }
  };

  const isCharacter = activeAsset === 'santa' || activeAsset === 'maveli';

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0b1322] text-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 text-sm font-semibold hover:bg-white/12 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Menu
        </button>

        <div className="text-center">
          <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
            Phase 2 · Unity 6 Prep Kit
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              downloadGameConfigJson();
              setExportStatus('Downloaded gameConfig.json');
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold hover:bg-white/12 cursor-pointer whitespace-nowrap"
          >
            <FileCode className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden sm:inline">JSON Config</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadUnityHandoffSpec();
              setExportStatus('Downloaded UNITY_HANDOFF_SPEC.md');
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold hover:bg-white/12 cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-yellow-300" />
            <span className="hidden sm:inline">Handoff Spec</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left: Live 3D Reference Viewport */}
        <div className="relative flex flex-col lg:col-span-7 min-h-[300px] border-b lg:border-b-0 lg:border-r border-white/10">
          <div ref={mountRef} className="relative flex-1 w-full" />

          {/* Bottom Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d1729] px-4 py-3">
            {isCharacter ? (
              <div className="flex flex-wrap items-center gap-1">
                {ANIM_STATES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAnimState(st)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      animState === st
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-xs text-slate-300">
                Drag to orbit · Scroll to zoom
              </span>
            )}

            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExportGlb(activeAsset)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-yellow-400 px-4 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-yellow-300 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              Export GLB
            </button>
          </div>
        </div>

        {/* Right: Asset Catalog, Exact Coordinates & Checklist */}
        <div className="flex flex-col gap-5 overflow-y-auto p-5 lg:col-span-5">
          {exportStatus && (
            <div className="rounded-lg border border-sky-300/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200">
              {exportStatus}
            </div>
          )}

          {/* Asset Picker */}
          <section>
            <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-white">
              <Package className="h-4 w-4 text-yellow-300" />
              Reusable GLB Assets
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {PREVIEW_ITEMS.map((item) => {
                const selected = activeAsset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveAsset(item.id)}
                    className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-sky-300 bg-sky-500/18 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-xs font-bold">{item.label}</span>
                    <span className="text-[11px] text-slate-400">{item.category}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Exact Arena Coordinates */}
          <section className="border-t border-white/10 pt-4">
            <h2 className="mb-2 text-sm font-bold text-white">
              Arena Dimensions & Key Coordinates
            </h2>
            <p className="mb-2 text-xs text-slate-400">
              Playable size: {gameConfig.arena.halfWidth * 2}m × {gameConfig.arena.halfDepth * 2}m · Target: {gameConfig.match.targetScore} pts · Timer: {gameConfig.match.durationSeconds}s
            </p>
            <div className="space-y-1 text-xs font-mono-num text-slate-200">
              <div className="flex justify-between border-b border-white/5 py-1">
                <span className="font-sans text-sky-300">Santa HQ / Deposit</span>
                <span>({gameConfig.teams.santa.hqDeposit.x}, 0, {gameConfig.teams.santa.hqDeposit.z})</span>
              </div>
              <div className="flex justify-between border-b border-white/5 py-1">
                <span className="font-sans text-sky-300">Santa Gift Locker</span>
                <span>({gameConfig.teams.santa.locker.x}, 0, {gameConfig.teams.santa.locker.z})</span>
              </div>
              <div className="flex justify-between border-b border-white/5 py-1">
                <span className="font-sans text-yellow-300">Maveli HQ / Deposit</span>
                <span>({gameConfig.teams.maveli.hqDeposit.x}, 0, {gameConfig.teams.maveli.hqDeposit.z})</span>
              </div>
              <div className="flex justify-between border-b border-white/5 py-1">
                <span className="font-sans text-yellow-300">Maveli Banana Locker</span>
                <span>({gameConfig.teams.maveli.locker.x}, 0, {gameConfig.teams.maveli.locker.z})</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="font-sans text-slate-300">Center Respawns</span>
                <span>(-2.2, 0, 0) / (+2.2, 0, 0)</span>
              </div>
            </div>
          </section>

          {/* CGTrader Verification Checklist */}
          <section className="border-t border-white/10 pt-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <CheckSquare className="h-4 w-4 text-emerald-300" />
              Phase 3 Model Import Checklist
            </h2>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
              <li>1. Download <span className="font-semibold text-white">Santa Claus Rigged – P3POLYGON</span> from CGTrader and confirm license permits game use.</li>
              <li>2. Check bone hierarchy in Blender so both Santa and Maveli share one Unity Humanoid Avatar.</li>
              <li>3. Install free <span className="font-mono-num text-sky-200">com.unity.cloud.gltfast</span> package in Unity 6 to import exported GLB props and arena.</li>
              <li>4. Import exported <span className="font-mono-num text-yellow-200">gameConfig.json</span> and follow <span className="font-mono-num text-yellow-200">UNITY_HANDOFF_SPEC.md</span>.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
