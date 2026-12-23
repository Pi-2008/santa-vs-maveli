import * as THREE from 'three';
import type { TeamId } from '../types';
import { createBananaMesh, createGiftItemMesh } from './characterRig';

/**
 * Dedicated First-Person Hand & Projectile Viewmodel attached to the camera.
 * Renders Santa's gloved hand holding a frosty snowball, Maveli's royal hand
 * holding a banana, or an expressive empty hand when out of ammunition.
 */
export interface FirstPersonViewModel {
  root: THREE.Group;
  triggerThrow: () => void;
  triggerCollect: () => void;
  update: (
    dt: number,
    elapsed: number,
    speedRatio: number,
    ammoCount: number,
    carryingItem: TeamId | null,
    visible: boolean,
  ) => void;
  dispose: () => void;
}

export function createFirstPersonViewModel(team: TeamId): FirstPersonViewModel {
  const root = new THREE.Group();
  root.name = `${team}_FirstPersonView`;
  root.visible = false;

  // Hand pivot (anchored in bottom-right camera view space)
  const handPivot = new THREE.Group();
  handPivot.position.set(0.42, -0.34, -0.68);
  root.add(handPivot);

  // Subtle carried-item badge peeking from bottom-left when carrying stolen treasure
  const carryPeek = new THREE.Group();
  carryPeek.position.set(-0.46, -0.44, -0.78);
  carryPeek.rotation.set(0.15, 0.45, -0.1);
  const carryGift = createGiftItemMesh(0.28);
  const carryBanana = createBananaMesh(0.38, true);
  carryPeek.add(carryGift, carryBanana);
  root.add(carryPeek);

  // Subtle left bracing hand (appears when holding/carrying or during throws)
  const leftHandPivot = new THREE.Group();
  leftHandPivot.position.set(-0.48, -0.5, -0.7);
  root.add(leftHandPivot);

  // Build expressive stylized hand/arm tailored to Santa or Maveli
  const isSanta = team === 'santa';
  let ammoSocket = new THREE.Group();
  let thumbPivot = new THREE.Group();
  let fingerGroup = new THREE.Group();

  if (isSanta) {
    const redMat = new THREE.MeshStandardMaterial({ color: 0xcf1d24, roughness: 0.72 });
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.94 });
    const mittenMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b261c,
      roughness: 0.4,
      metalness: 0.08,
      clearcoat: 0.2,
    });

    // Right forearm sleeve extending back toward player shoulder
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.11, 0.56, 10), redMat);
    sleeve.rotation.x = Math.PI / 2 - 0.12;
    sleeve.position.set(0.04, -0.06, 0.28);
    handPivot.add(sleeve);

    // Fluffy fur cuff
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.036, 8, 14), furMat);
    cuff.position.set(0.01, -0.01, 0.04);
    handPivot.add(cuff);

    // Palm / mitten body
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), mittenMat);
    palm.scale.set(0.95, 0.72, 1.15);
    palm.position.set(0, 0.01, -0.08);
    handPivot.add(palm);

    // Curled fingers front cluster (opens when empty!)
    fingerGroup.position.set(0, 0.02, -0.14);
    const fingerMid = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.072, 5, 8), mittenMat);
    fingerMid.rotation.x = Math.PI / 2.2;
    fingerMid.rotation.z = -0.08;
    fingerMid.position.set(-0.01, 0.035, -0.04);
    fingerGroup.add(fingerMid);
    handPivot.add(fingerGroup);

    // Thumb
    thumbPivot.position.set(-0.075, 0.02, -0.06);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.065, 5, 7), mittenMat);
    thumb.rotation.set(0.55, 0, 0.65);
    thumb.position.set(-0.025, 0.03, -0.03);
    thumbPivot.add(thumb);
    handPivot.add(thumbPivot);

    // Left bracing hand cuff (visible while carrying stolen item)
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.095, 0.44, 8), redMat);
    lSleeve.rotation.x = Math.PI / 2 - 0.1;
    lSleeve.position.set(-0.04, -0.04, 0.24);
    const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.032, 7, 12), furMat);
    lCuff.position.set(-0.01, -0.01, 0.04);
    const lPalm = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mittenMat);
    lPalm.position.set(0.01, 0.02, -0.06);
    leftHandPivot.add(lSleeve, lCuff, lPalm);

    // Ammo socket for frosty snowball
    ammoSocket.position.set(-0.02, 0.11, -0.14);
    const snowball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.115, 2),
      new THREE.MeshPhysicalMaterial({
        color: 0xf0f9ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.2,
        roughness: 0.22,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
        flatShading: true,
      }),
    );
    const sparkleRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.008, 5, 16),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 }),
    );
    sparkleRing.rotation.x = Math.PI / 3;
    ammoSocket.add(snowball, sparkleRing);
    handPivot.add(ammoSocket);
  } else {
    // King Maveli royal forearm, gold armlet/bangle, warm expressive bare hand + banana
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc98b5b, roughness: 0.54 });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
    });

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.56, 10), skinMat);
    forearm.rotation.x = Math.PI / 2 - 0.1;
    forearm.position.set(0.04, -0.05, 0.28);
    handPivot.add(forearm);

    const bangle1 = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.017, 7, 14), goldMat);
    bangle1.position.set(0.015, -0.012, 0.055);
    const bangle2 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 7, 14), goldMat);
    bangle2.position.set(0.025, -0.02, 0.098);
    handPivot.add(bangle1, bangle2);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), skinMat);
    palm.scale.set(1.0, 0.65, 1.15);
    palm.position.set(0, 0.005, -0.07);
    handPivot.add(palm);

    // Individual sculpted fingers
    fingerGroup.position.set(0, 0.015, -0.12);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.058, 4, 6), skinMat);
      f.position.set(-0.048 + i * 0.032, 0.022, -0.035);
      f.rotation.x = 0.85;
      fingerGroup.add(f);
    }
    handPivot.add(fingerGroup);

    thumbPivot.position.set(-0.068, 0.018, -0.05);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.054, 4, 6), skinMat);
    thumb.rotation.set(0.55, 0, 0.65);
    thumb.position.set(-0.02, 0.028, -0.025);
    thumbPivot.add(thumb);
    handPivot.add(thumbPivot);

    // Left bracing hand with gold bangle (visible while carrying stolen item)
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.44, 8), skinMat);
    lArm.rotation.x = Math.PI / 2 - 0.1;
    lArm.position.set(-0.04, -0.04, 0.24);
    const lBangle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 12), goldMat);
    lBangle.position.set(-0.01, -0.01, 0.05);
    const lPalm = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skinMat);
    lPalm.position.set(0.01, 0.015, -0.06);
    leftHandPivot.add(lArm, lBangle, lPalm);

    // Ammo socket for curved yellow banana
    ammoSocket.position.set(-0.02, 0.09, -0.15);
    const banana = createBananaMesh(0.42, false);
    banana.rotation.set(0.35, -0.65, -0.45);
    ammoSocket.add(banana);
    handPivot.add(ammoSocket);
  }

  let throwAnim = 0; // 1 -> 0
  let collectAnim = 0; // 1 -> 0
  let bobPhase = 0;
  let emptyBlend = 0;

  return {
    root,
    triggerThrow: () => {
      throwAnim = 1;
    },
    triggerCollect: () => {
      collectAnim = 1;
    },
    update: (dt, elapsed, speedRatio, ammoCount, carryingItem, visible) => {
      root.visible = visible;
      if (!visible) return;

      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
      if (throwAnim > 0) throwAnim = Math.max(0, throwAnim - safeDt * 3.1);
      if (collectAnim > 0) collectAnim = Math.max(0, collectAnim - safeDt * 3.6);

      const hasAmmo = ammoCount > 0;
      emptyBlend = THREE.MathUtils.damp(emptyBlend, hasAmmo ? 0 : 1, 10, safeDt);
      ammoSocket.visible = hasAmmo && throwAnim < 0.62;

      // Subtle idle breathing + running bob
      const moveAmt = Math.min(1, speedRatio);
      bobPhase += safeDt * (2.2 + moveAmt * 9.5);
      const bobX = Math.cos(bobPhase * 0.5) * (0.008 + moveAmt * 0.024);
      const bobY = Math.sin(bobPhase) * (0.01 + moveAmt * 0.028);

      // Throw swing curve: anticipation pull-back -> crisp forward launch -> settle
      let swingX = 0;
      let swingY = 0;
      let swingZ = 0;
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;

      if (throwAnim > 0) {
        const p = 1 - throwAnim; // 0 -> 1
        if (p < 0.22) {
          // Anticipation pull back & lift
          const k = p / 0.22;
          swingX = 0.08 * k;
          swingY = 0.1 * k;
          swingZ = 0.14 * k;
          rotX = 0.45 * k;
          rotZ = -0.25 * k;
        } else if (p < 0.52) {
          // Fast whip forward toward crosshair
          const k = (p - 0.22) / 0.3;
          swingX = THREE.MathUtils.lerp(0.08, -0.18, k);
          swingY = THREE.MathUtils.lerp(0.1, 0.04, k);
          swingZ = THREE.MathUtils.lerp(0.14, -0.26, k);
          rotX = THREE.MathUtils.lerp(0.45, -0.68, k);
          rotY = 0.24 * k;
          rotZ = THREE.MathUtils.lerp(-0.25, 0.18, k);
        } else {
          // Follow-through return
          const k = (p - 0.52) / 0.48;
          const ease = 1 - Math.pow(1 - k, 2);
          swingX = THREE.MathUtils.lerp(-0.18, 0, ease);
          swingY = THREE.MathUtils.lerp(0.04, 0, ease);
          swingZ = THREE.MathUtils.lerp(-0.26, 0, ease);
          rotX = THREE.MathUtils.lerp(-0.68, 0, ease);
          rotY = THREE.MathUtils.lerp(0.24, 0, ease);
          rotZ = THREE.MathUtils.lerp(0.18, 0, ease);
        }
      }

      // Reload / Collect pop-in from below
      const collectDrop = Math.sin(collectAnim * Math.PI) * 0.16;
      const collectSpin = Math.sin(collectAnim * Math.PI) * 0.35;

      // Empty hand tilts slightly open/relaxed so player clearly feels out-of-ammo state
      handPivot.position.set(
        0.42 + bobX + swingX,
        -0.34 + bobY + swingY - collectDrop - emptyBlend * 0.055,
        -0.68 + swingZ + emptyBlend * 0.04,
      );
      handPivot.rotation.set(
        rotX - emptyBlend * 0.16 + collectSpin * 0.4,
        rotY + Math.sin(elapsed * 1.4) * 0.025 + emptyBlend * 0.18,
        rotZ + emptyBlend * 0.22,
      );

      // Fingers & thumb relax open when out of ammo
      fingerGroup.rotation.x = THREE.MathUtils.lerp(0.15, -0.42, emptyBlend);
      thumbPivot.rotation.z = THREE.MathUtils.lerp(0, 0.25, emptyBlend);

      // Gentle spin on held ammo for playful arcade charm
      if (ammoSocket.visible) {
        ammoSocket.rotation.y = elapsed * (isSanta ? 1.1 : 0.7);
        ammoSocket.position.y = (isSanta ? 0.11 : 0.09) + Math.sin(elapsed * 3.2) * 0.008;
      }

      // Show carried stolen item on the bottom-left side of view in FPS
      carryPeek.visible = carryingItem !== null;
      carryGift.visible = carryingItem === 'santa';
      carryBanana.visible = carryingItem === 'maveli';
      leftHandPivot.visible = carryingItem !== null;
      if (carryingItem !== null) {
        carryPeek.position.y = -0.42 + Math.sin(bobPhase * 0.9) * 0.02;
        carryPeek.rotation.y = 0.4 + Math.sin(elapsed * 1.8) * 0.1;
        leftHandPivot.position.y = -0.48 + Math.sin(bobPhase * 0.9) * 0.018;
      }
    },
    dispose: () => {
      root.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
