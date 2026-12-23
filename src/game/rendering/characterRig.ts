import * as THREE from 'three';
import type { AnimState, TeamId } from '../types';

/**
 * Shared humanoid bone hierarchy matching Unity Humanoid conventions so the
 * procedural Santa and Maveli models can be replaced 1-to-1 by the converted
 * CGTrader Santa Claus Rigged GLB in Phase 3.
 */
export interface CharacterFaceRig {
  eyeL: THREE.Group;
  eyeR: THREE.Group;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouth: THREE.Mesh;
}

export interface CharacterRig {
  team: TeamId;
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  carrySocket: THREE.Group;
  carriedGiftMesh: THREE.Group;
  carriedBananaMesh: THREE.Group;
  heldAmmoMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  face: CharacterFaceRig;
  hatAccent?: THREE.Group;
  animMemory: {
    initialized: boolean;
    blinkTimer: number;
    blinkProgress: number;
    glanceTimer: number;
    glanceX: number;
    glanceY: number;
    prevAnim: AnimState;
    throwTimer: number;
    runPhase: number;
    hitFlash: number;
  };
  dispose: () => void;
}

function makeMat(
  color: number,
  roughness: number,
  metalness = 0,
  flatShading = true,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading });
}

export function createGiftItemMesh(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.62, 0.68),
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.45,
      flatShading: true,
    }),
  );
  box.position.y = 0.31;
  box.castShadow = true;
  g.add(box);

  const ribbonMat = makeMat(0xfacc15, 0.22, 0.82);
  const ribX = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.66, 0.14), ribbonMat);
  ribX.position.y = 0.31;
  g.add(ribX);
  const ribZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.66, 0.72), ribbonMat);
  ribZ.position.y = 0.31;
  g.add(ribZ);

  const bowLeft = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 6, 10), ribbonMat);
  bowLeft.position.set(-0.14, 0.69, 0);
  bowLeft.rotation.y = 0.4;
  g.add(bowLeft);

  const bowRight = bowLeft.clone();
  bowRight.position.x = 0.14;
  bowRight.rotation.y = -0.4;
  g.add(bowRight);

  g.scale.setScalar(scale);
  return g;
}

export function createBananaMesh(scale = 1, isStuffed = false): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.1, 0),
    new THREE.Vector3(-0.14, 0.34, 0),
    new THREE.Vector3(0.16, 0.32, 0),
    new THREE.Vector3(0.36, 0.08, 0),
  ]);
  const radius = isStuffed ? 0.18 : 0.11;
  const bananaGeo = new THREE.TubeGeometry(curve, 12, radius, 8, false);
  const yellowMat = new THREE.MeshPhysicalMaterial({
    color: isStuffed ? 0xfbbf24 : 0xfacc15,
    roughness: isStuffed ? 0.62 : 0.36,
    metalness: 0.02,
    clearcoat: isStuffed ? 0.12 : 0.35,
    clearcoatRoughness: 0.4,
    flatShading: false,
  });
  const body = new THREE.Mesh(bananaGeo, yellowMat);
  body.castShadow = true;
  g.add(body);

  const tipMat = makeMat(0x6c3210, 0.85);
  const tipA = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.68, 0.14, 6), tipMat);
  tipA.position.set(-0.38, 0.06, 0);
  tipA.rotation.z = 2.1;
  g.add(tipA);

  const tipB = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.72, 0.16, 6), tipMat);
  tipB.position.set(0.4, 0.04, 0);
  tipB.rotation.z = -2.1;
  g.add(tipB);

  if (isStuffed) {
    // Festive orange/red ribbon tie to visually signify the collectible stuffed banana
    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.025, 0.035, 6, 12),
      makeMat(0xf97316, 0.32, 0.28),
    );
    tie.position.set(0.01, 0.33, 0);
    tie.rotation.y = Math.PI / 2;
    g.add(tie);
  }

  g.scale.setScalar(scale);
  return g;
}

function createExpressiveEyes(
  head: THREE.Group,
  skinColor: number,
  browColor: number,
  eyeY: number,
  browY: number,
  mouthY: number,
  mouthColor: number,
): CharacterFaceRig {
  const scleraMat = makeMat(0xf8fafc, 0.18, 0, false);
  const pupilMat = makeMat(0x0f172a, 0.12, 0.1, false);
  const lidMat = makeMat(skinColor, 0.62, 0, false);
  const browMat = makeMat(browColor, 0.82, 0, true);
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const buildEye = (side: number) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.125, eyeY, 0.305);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), scleraMat);
    sclera.scale.set(1, 1.05, 0.72);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.031, 7, 7), pupilMat);
    pupil.position.set(0, 0, 0.03);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 5, 5), sparkleMat);
    glint.position.set(0.012, 0.013, 0.024);
    pupil.add(glint);
    eyeGroup.add(pupil);

    // Upper eyelid scales vertically from top during blinks
    const eyelid = new THREE.Mesh(new THREE.SphereGeometry(0.061, 8, 6), lidMat);
    eyelid.scale.set(1.06, 0.04, 0.78);
    eyelid.position.set(0, 0.048, 0.008);
    eyeGroup.add(eyelid);

    head.add(eyeGroup);
    return { eyeGroup, pupil, eyelid };
  };

  const left = buildEye(-1);
  const right = buildEye(1);

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.046, 0.055), browMat);
  browL.position.set(-0.13, browY, 0.33);
  browL.rotation.z = 0.08;
  const browR = browL.clone();
  browR.position.x = 0.13;
  browR.rotation.z = -0.08;
  head.add(browL, browR);

  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.062, 0.018, 5, 10, Math.PI),
    makeMat(mouthColor, 0.55, 0, false),
  );
  mouth.position.set(0, mouthY, 0.325);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  return {
    eyeL: left.eyeGroup,
    eyeR: right.eyeGroup,
    pupilL: left.pupil,
    pupilR: right.pupil,
    eyelidL: left.eyelid,
    eyelidR: right.eyelid,
    browL,
    browR,
    mouth,
  };
}

export function createCharacterRig(team: TeamId, contactShadowTex: THREE.CanvasTexture): CharacterRig {
  const root = new THREE.Group();
  root.name = `${team}_Root`;

  // Ground contact shadow plane
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95, 1.95),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Spawn-protection ring/bubble
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.22, 1),
    new THREE.MeshBasicMaterial({
      color: team === 'santa' ? 0x38bdf8 : 0xfacc15,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    }),
  );
  shieldMesh.position.y = 1.15;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Shared skeletal hierarchy (pivots at exact joints)
  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.y = 0.72;
  root.add(hips);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  hips.add(torso);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 1.0, 0);
  torso.add(head);

  const leftArm = new THREE.Group();
  leftArm.name = 'LeftArm';
  leftArm.position.set(-0.56, 0.74, 0);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = 'RightArm';
  rightArm.position.set(0.56, 0.74, 0);
  torso.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.name = 'LeftLeg';
  leftLeg.position.set(-0.24, 0, 0);
  hips.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'RightLeg';
  rightLeg.position.set(0.24, 0, 0);
  hips.add(rightLeg);

  // Carry socket for stolen item held aloft above/forward of torso
  const carrySocket = new THREE.Group();
  carrySocket.name = 'CarrySocket';
  carrySocket.position.set(0, 1.88, 0.1);
  torso.add(carrySocket);

  const carriedGiftMesh = createGiftItemMesh(0.92);
  carriedGiftMesh.visible = false;
  carrySocket.add(carriedGiftMesh);

  const carriedBananaMesh = createBananaMesh(1.18, true);
  carriedBananaMesh.visible = false;
  carrySocket.add(carriedBananaMesh);

  // Held ammo indicator in right hand
  const heldAmmoMesh =
    team === 'santa'
      ? new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.22, 1),
          new THREE.MeshPhysicalMaterial({
            color: 0xf0f9ff,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.18,
            roughness: 0.18,
            clearcoat: 0.65,
            clearcoatRoughness: 0.2,
            flatShading: true,
          }),
        )
      : new THREE.Mesh(
          new THREE.CapsuleGeometry(0.08, 0.28, 4, 7),
          new THREE.MeshPhysicalMaterial({
            color: 0xfacc15,
            roughness: 0.34,
            clearcoat: 0.3,
            flatShading: false,
          }),
        );
  heldAmmoMesh.position.set(0, -0.58, 0.24);
  heldAmmoMesh.rotation.z = team === 'maveli' ? 0.8 : 0;
  rightArm.add(heldAmmoMesh);

  let face: CharacterFaceRig;
  let hatAccent: THREE.Group | undefined;

  // Build character-specific outfits on the exact same shared skeleton
  if (team === 'santa') {
    const redMat = makeMat(0xcf1d24, 0.72);
    const furMat = makeMat(0xf8fafc, 0.94);
    const bootMat = makeMat(0x2a1c15, 0.36, 0.18);
    const beltMat = makeMat(0x362115, 0.42, 0.1);
    const goldMat = makeMat(0xfbbf24, 0.18, 0.92);
    const skinMat = makeMat(0xf3be9c, 0.62, 0, false);
    const cheekMat = makeMat(0xf08c84, 0.72, 0, false);

    // Coat torso & rounded belly
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.96, 10), redMat);
    belly.position.y = 0.46;
    belly.castShadow = true;
    belly.receiveShadow = true;
    torso.add(belly);

    // Fur hem & vertical trim
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.1, 7, 12), furMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.06;
    torso.add(hem);

    const vTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), furMat);
    vTrim.position.set(0, 0.48, 0.48);
    torso.add(vTrim);

    // Belt + gold buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.54, 0.18, 10), beltMat);
    belt.position.y = 0.36;
    torso.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.1), goldMat);
    buckle.position.set(0, 0.36, 0.52);
    torso.add(buckle);

    // Head
    const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), skinMat);
    skull.position.y = 0.26;
    skull.castShadow = true;
    head.add(skull);

    // Warm rosy cheeks
    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 7), cheekMat);
    cheekL.scale.set(1.2, 0.78, 0.5);
    cheekL.position.set(-0.2, 0.23, 0.295);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.2;
    head.add(cheekL, cheekR);

    // Rosy nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), makeMat(0xea7c6e, 0.46, 0, false));
    nose.position.set(0, 0.24, 0.355);
    head.add(nose);

    face = createExpressiveEyes(head, 0xf3be9c, 0xf8fafc, 0.335, 0.425, 0.14, 0xb91c1c);

    // Fluffy white beard & moustache
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.56, 8), furMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.04, 0.22);
    head.add(beard);

    const stash = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.14), furMat);
    stash.position.set(0, 0.17, 0.32);
    head.add(stash);

    // Stocking hat + pom-pom group (for secondary jiggle motion!)
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.095, 7, 12), furMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.48;
    head.add(hatBrim);

    hatAccent = new THREE.Group();
    hatAccent.position.set(0, 0.52, 0);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.68, 8), redMat);
    hatCone.position.set(-0.08, 0.26, -0.06);
    hatCone.rotation.z = 0.32;
    hatCone.rotation.x = -0.18;
    hatCone.castShadow = true;
    hatAccent.add(hatCone);

    const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), furMat);
    pom.position.set(-0.24, 0.53, -0.14);
    hatAccent.add(pom);
    head.add(hatAccent);

    // Arms + fur cuffs + mittens
    [leftArm, rightArm].forEach((arm) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.54, 8), redMat);
      sleeve.position.y = -0.26;
      sleeve.castShadow = true;
      arm.add(sleeve);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.055, 6, 10), furMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.5;
      arm.add(cuff);
      const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), bootMat);
      hand.position.y = -0.62;
      arm.add(hand);
    });

    // Legs + boots
    [leftLeg, rightLeg].forEach((leg) => {
      const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.46, 8), redMat);
      pant.position.y = -0.24;
      pant.castShadow = true;
      leg.add(pant);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.4), bootMat);
      boot.position.set(0, -0.58, 0.07);
      boot.castShadow = true;
      leg.add(boot);
    });
  } else {
    // King Maveli (Mahabali) — authentic royal Kerala appearance on the exact same skeleton
    const skinMat = makeMat(0xc98b5b, 0.56, 0, false);
    const munduMat = makeMat(0xfef9ee, 0.78);
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
      flatShading: true,
    });
    const kasavuMat = makeMat(0xf59e0b, 0.24, 0.85);
    const hairMat = makeMat(0x1f1918, 0.82);
    const sandalMat = makeMat(0x6b3e26, 0.68);

    // Broad royal chest
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.78, 10), skinMat);
    chest.position.y = 0.56;
    chest.castShadow = true;
    chest.receiveShadow = true;
    torso.add(chest);

    // Cream-white mundu skirt/waist with bold gold kasavu border
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.34, 10), munduMat);
    waist.position.y = 0.08;
    waist.castShadow = true;
    torso.add(waist);

    const kasavuBand = new THREE.Mesh(new THREE.CylinderGeometry(0.555, 0.565, 0.1, 10), kasavuMat);
    kasavuBand.position.y = 0.14;
    torso.add(kasavuBand);

    // Layered royal gold necklaces
    const neck1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 7, 14), goldMat);
    neck1.rotation.x = Math.PI / 2.3;
    neck1.position.set(0, 0.82, 0.08);
    torso.add(neck1);

    const neck2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 7, 14), goldMat);
    neck2.rotation.x = Math.PI / 2.7;
    neck2.position.set(0, 0.68, 0.14);
    torso.add(neck2);

    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), goldMat);
    pendant.position.set(0, 0.56, 0.48);
    torso.add(pendant);

    // Head
    const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), skinMat);
    skull.position.y = 0.26;
    skull.castShadow = true;
    head.add(skull);

    // Traditional sandalwood tilak on forehead
    const tilak = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.032, 0.03),
      makeMat(0xfef3c7, 0.72),
    );
    tilak.position.set(0, 0.445, 0.33);
    const bindi = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 6, 6),
      makeMat(0xdc2626, 0.55),
    );
    bindi.position.set(0, 0.41, 0.34);
    head.add(tilak, bindi);

    // Back royal hair
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.24), hairMat);
    backHair.position.set(0, 0.18, -0.25);
    head.add(backHair);

    face = createExpressiveEyes(head, 0xc98b5b, 0x1f1918, 0.325, 0.405, 0.115, 0x7c2d12);

    // Thick expressive handlebar moustache
    const stashMain = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.13), hairMat);
    stashMain.position.set(0, 0.155, 0.34);
    const stashCurlL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), hairMat);
    stashCurlL.position.set(-0.24, 0.185, 0.33);
    stashCurlL.rotation.z = 0.85;
    const stashCurlR = stashCurlL.clone();
    stashCurlR.position.x = 0.24;
    stashCurlR.rotation.z = -0.85;
    head.add(stashMain, stashCurlL, stashCurlR);

    // Gold ear kundalams
    const earL = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.024, 6, 10), goldMat);
    earL.position.set(-0.36, 0.18, 0);
    earL.rotation.y = Math.PI / 2;
    const earR = earL.clone();
    earR.position.x = 0.36;
    head.add(earL, earR);

    // Ornate Kerala royal gold crown (Kiridam)
    hatAccent = new THREE.Group();
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.22, 10), goldMat);
    crownBase.position.y = 0.54;
    crownBase.castShadow = true;
    hatAccent.add(crownBase);

    const crownMid = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.28, 10), goldMat);
    crownMid.position.y = 0.78;
    crownMid.castShadow = true;
    hatAccent.add(crownMid);

    const crownTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 8), goldMat);
    crownTop.position.y = 1.06;
    hatAccent.add(crownTop);

    // Decorative halo disc behind crown
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 12), kasavuMat);
    halo.position.set(0, 0.66, -0.06);
    hatAccent.add(halo);

    // Emerald crown gem
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x16a34a,
        roughness: 0.1,
        metalness: 0.15,
        clearcoat: 1.0,
      }),
    );
    gem.position.set(0, 0.58, 0.35);
    hatAccent.add(gem);
    head.add(hatAccent);

    // Muscular bare arms + gold armlets & wristbands
    [leftArm, rightArm].forEach((arm) => {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.56, 8), skinMat);
      upper.position.y = -0.26;
      upper.castShadow = true;
      arm.add(upper);

      const armlet = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 6, 10), goldMat);
      armlet.rotation.x = Math.PI / 2;
      armlet.position.y = -0.18;
      arm.add(armlet);

      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 10), goldMat);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.y = -0.49;
      arm.add(bangle);

      const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), skinMat);
      hand.position.y = -0.6;
      arm.add(hand);
    });

    // Mundu-draped legs + gold border + sandals
    [leftLeg, rightLeg].forEach((leg) => {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.44, 8), munduMat);
      wrap.position.y = -0.22;
      wrap.castShadow = true;
      leg.add(wrap);

      const border = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.09, 8), kasavuMat);
      border.position.y = -0.4;
      leg.add(border);

      const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.36), sandalMat);
      sandal.position.set(0, -0.6, 0.06);
      sandal.castShadow = true;
      leg.add(sandal);
    });
  }

  return {
    team,
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    carrySocket,
    carriedGiftMesh,
    carriedBananaMesh,
    heldAmmoMesh,
    shieldMesh,
    face,
    hatAccent,
    animMemory: {
      initialized: false,
      blinkTimer: team === 'santa' ? 2.1 : 3.4,
      blinkProgress: 0,
      glanceTimer: 1.6,
      glanceX: 0,
      glanceY: 0,
      prevAnim: 'idle',
      throwTimer: 0,
      runPhase: 0,
      hitFlash: 0,
    },
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

/**
 * Expressive procedural animation state machine covering ALL 6 required animations
 * (idle, running, throwing, carrying, hit, respawn) with smooth joint blending,
 * anticipation/follow-through, eye blinking, pupil tracking, and secondary motion.
 */
export function updateCharacterAnimation(
  rig: CharacterRig,
  animState: AnimState,
  elapsed: number,
  speedRatio: number,
  ammoCount: number,
  carryingItem: TeamId | null,
  spawnProtected: boolean,
  dt = 1 / 60,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  const mem = rig.animMemory;

  rig.heldAmmoMesh.visible = ammoCount > 0 && animState !== 'hit';
  rig.carriedGiftMesh.visible = carryingItem === 'santa';
  rig.carriedBananaMesh.visible = carryingItem === 'maveli';
  rig.shieldMesh.visible = spawnProtected;
  if (spawnProtected) {
    rig.shieldMesh.rotation.y = elapsed * 2.4;
    rig.shieldMesh.rotation.x = Math.sin(elapsed * 3) * 0.2;
  }

  // Track throw sub-phase for crisp anticipation -> release -> follow-through arc
  if (animState === 'throwing' && mem.prevAnim !== 'throwing') {
    mem.throwTimer = 0;
  }
  if (animState === 'throwing') {
    mem.throwTimer = Math.min(0.32, mem.throwTimer + safeDt);
  }
  mem.prevAnim = animState;

  // Target joint transforms
  let hipsY = 0.72;
  let hipsX = 0;
  let torsoX = 0;
  let torsoY = 0;
  let torsoZ = 0;
  let torsoScaleY = 1;
  let headX = 0;
  let headY = 0;
  let headZ = 0;
  let lArmX = 0;
  let lArmY = 0;
  let lArmZ = 0.14;
  let rArmX = 0;
  let rArmY = 0;
  let rArmZ = -0.14;
  let lLegX = 0;
  let rLegX = 0;
  let rootScale = 1;
  let browTilt = 0.08;
  let browOffsetY = 0;
  let mouthScaleY = 1;

  if (animState === 'idle') {
    const breath = Math.sin(elapsed * 2.7) * 0.032;
    hipsY = 0.72 + breath;
    torsoScaleY = 1 + Math.sin(elapsed * 2.7) * 0.024;
    torsoZ = Math.sin(elapsed * 1.1) * 0.025;
    lArmX = Math.sin(elapsed * 2.1) * 0.09;
    lArmZ = 0.15 + Math.sin(elapsed * 1.8) * 0.03;
    rArmX = -Math.sin(elapsed * 2.1) * 0.09 - (ammoCount > 0 ? 0.18 : 0);
    rArmZ = -0.15 - Math.cos(elapsed * 1.8) * 0.03;
    headY = Math.sin(elapsed * 1.25) * 0.12;
    headX = Math.sin(elapsed * 0.9) * 0.04;
    browTilt = 0.06;
  } else if (animState === 'running') {
    mem.runPhase += safeDt * 13.5 * Math.max(0.55, speedRatio);
    const swing = Math.sin(mem.runPhase) * 0.82 * Math.min(1.1, Math.max(0.4, speedRatio));
    const bounce = Math.abs(Math.sin(mem.runPhase));
    hipsY = 0.72 + bounce * 0.14;
    torsoX = 0.18 + Math.min(0.1, speedRatio * 0.08);
    torsoY = -swing * 0.18; // natural counter-rotation
    torsoZ = Math.cos(mem.runPhase) * 0.055;
    lLegX = swing;
    rLegX = -swing;
    lArmX = -swing * 0.9;
    lArmZ = 0.16;
    rArmX = ammoCount > 0 ? -0.45 + swing * 0.48 : swing * 0.9;
    rArmZ = -0.16;
    headX = -0.12;
    headY = swing * 0.12;
    browTilt = 0.18;
    browOffsetY = -0.01;
  } else if (animState === 'throwing') {
    // Three-beat arc: anticipation wind-up -> whip release -> follow-through
    const p = mem.throwTimer / 0.28;
    if (p < 0.28) {
      // Wind-up back
      const k = p / 0.28;
      torsoX = -0.08 * k;
      torsoY = -0.58 * k;
      rArmX = -2.45 * k;
      rArmZ = -0.35 * k;
      lArmX = -0.4 * k;
      lArmZ = 0.45 * k;
      headY = 0.42 * k;
    } else if (p < 0.65) {
      // Fast snap forward
      const k = (p - 0.28) / 0.37;
      torsoX = 0.26 * k;
      torsoY = THREE.MathUtils.lerp(-0.58, 0.48, k);
      rArmX = THREE.MathUtils.lerp(-2.45, -0.75, k);
      rArmZ = THREE.MathUtils.lerp(-0.35, 0.22, k);
      lArmX = 0.65 * k;
      lArmZ = 0.28;
      headY = -0.25 * k;
    } else {
      // Smooth follow-through settle
      const k = Math.min(1, (p - 0.65) / 0.35);
      torsoX = THREE.MathUtils.lerp(0.26, 0.08, k);
      torsoY = THREE.MathUtils.lerp(0.48, 0.1, k);
      rArmX = THREE.MathUtils.lerp(-0.75, -0.35, k);
      rArmZ = THREE.MathUtils.lerp(0.22, -0.1, k);
      lArmX = THREE.MathUtils.lerp(0.65, 0.15, k);
      lArmZ = 0.18;
    }
    lLegX = 0.28;
    rLegX = -0.36;
    browTilt = 0.32;
    browOffsetY = -0.025;
    mouthScaleY = 1.35;
  } else if (animState === 'carrying') {
    const moving = speedRatio > 0.15;
    if (moving) mem.runPhase += safeDt * 11;
    const swing = moving ? Math.sin(mem.runPhase) * 0.68 : 0;
    hipsY = 0.72 + (moving ? Math.abs(Math.sin(mem.runPhase)) * 0.1 : Math.sin(elapsed * 4) * 0.024);
    torsoX = moving ? 0.09 : 0.02;
    torsoZ = moving ? Math.cos(mem.runPhase) * 0.04 : 0;
    lLegX = swing;
    rLegX = -swing;
    // Both arms hoisted overhead carrying the stolen item
    lArmX = -2.55 + (moving ? Math.sin(mem.runPhase) * 0.07 : 0);
    lArmZ = -0.24;
    rArmX = -2.55 - (moving ? Math.sin(mem.runPhase) * 0.07 : 0);
    rArmZ = 0.24;
    headY = Math.sin(elapsed * 3.5) * 0.14;
    browTilt = -0.12;
    browOffsetY = 0.022;
    mouthScaleY = 1.4;
    rig.carrySocket.rotation.y = elapsed * 1.65;
    rig.carrySocket.position.y = 1.88 + Math.sin(elapsed * 5) * 0.04;
  } else if (animState === 'hit') {
    torsoX = -0.58;
    torsoZ = 0.28;
    lArmX = -0.9;
    lArmZ = 0.95;
    rArmX = -0.9;
    rArmZ = -0.95;
    lLegX = 0.35;
    rLegX = -0.28;
    headX = -0.3;
    hipsX = Math.sin(elapsed * 44) * 0.065;
    browTilt = -0.28;
    browOffsetY = 0.03;
    mouthScaleY = 0.35;
  } else if (animState === 'respawn') {
    rootScale = 0.9 + Math.sin(elapsed * 20) * 0.1;
    lArmX = -0.45;
    lArmZ = 0.58;
    rArmX = -0.45;
    rArmZ = -0.58;
    browTilt = 0.12;
    mouthScaleY = 1.2;
  }

  // Smooth exponential joint blending (eliminates robotic snapping!)
  const blend = animState === 'throwing' ? 24 : animState === 'hit' ? 22 : 14;
  if (!mem.initialized) {
    rig.hips.position.set(hipsX, hipsY, 0);
    rig.torso.rotation.set(torsoX, torsoY, torsoZ);
    rig.torso.scale.set(1, torsoScaleY, 1);
    rig.head.rotation.set(headX, headY, headZ);
    rig.leftArm.rotation.set(lArmX, lArmY, lArmZ);
    rig.rightArm.rotation.set(rArmX, rArmY, rArmZ);
    rig.leftLeg.rotation.x = lLegX;
    rig.rightLeg.rotation.x = rLegX;
    rig.root.scale.setScalar(rootScale);
    mem.initialized = true;
  } else {
    rig.hips.position.x = damp(rig.hips.position.x, hipsX, 20, safeDt);
    rig.hips.position.y = damp(rig.hips.position.y, hipsY, blend, safeDt);
    rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX, blend, safeDt);
    rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoY, blend, safeDt);
    rig.torso.rotation.z = damp(rig.torso.rotation.z, torsoZ, blend, safeDt);
    rig.torso.scale.y = damp(rig.torso.scale.y, torsoScaleY, 10, safeDt);
    rig.head.rotation.x = damp(rig.head.rotation.x, headX, 12, safeDt);
    rig.head.rotation.y = damp(rig.head.rotation.y, headY, 12, safeDt);
    rig.head.rotation.z = damp(rig.head.rotation.z, headZ, 12, safeDt);
    rig.leftArm.rotation.x = damp(rig.leftArm.rotation.x, lArmX, blend, safeDt);
    rig.leftArm.rotation.y = damp(rig.leftArm.rotation.y, lArmY, blend, safeDt);
    rig.leftArm.rotation.z = damp(rig.leftArm.rotation.z, lArmZ, blend, safeDt);
    rig.rightArm.rotation.x = damp(rig.rightArm.rotation.x, rArmX, blend, safeDt);
    rig.rightArm.rotation.y = damp(rig.rightArm.rotation.y, rArmY, blend, safeDt);
    rig.rightArm.rotation.z = damp(rig.rightArm.rotation.z, rArmZ, blend, safeDt);
    rig.leftLeg.rotation.x = damp(rig.leftLeg.rotation.x, lLegX, blend, safeDt);
    rig.rightLeg.rotation.x = damp(rig.rightLeg.rotation.x, rLegX, blend, safeDt);
    const nextScale = damp(rig.root.scale.x, rootScale, 18, safeDt);
    rig.root.scale.setScalar(nextScale);
  }

  // Secondary bobbing for Santa hat pom / Maveli crown halo
  if (rig.hatAccent) {
    const hatTargetX = animState === 'running' ? -0.14 + Math.sin(mem.runPhase) * 0.08 : 0;
    const hatTargetZ = animState === 'running' ? Math.cos(mem.runPhase) * 0.05 : Math.sin(elapsed * 2) * 0.025;
    rig.hatAccent.rotation.x = damp(rig.hatAccent.rotation.x, hatTargetX, 12, safeDt);
    rig.hatAccent.rotation.z = damp(rig.hatAccent.rotation.z, hatTargetZ, 12, safeDt);
  }

  // Expressive facial animation: natural blinking + organic pupil glancing + brow/mouth mood
  mem.blinkTimer -= safeDt;
  if (mem.blinkTimer <= 0) {
    mem.blinkProgress = 1;
    mem.blinkTimer = 2.6 + Math.random() * 2.8;
  }
  if (mem.blinkProgress > 0) {
    mem.blinkProgress = Math.max(0, mem.blinkProgress - safeDt * 7.2);
  }
  const lidClosed =
    animState === 'hit'
      ? 0.92
      : Math.sin(mem.blinkProgress * Math.PI);
  const lidScaleY = 0.04 + lidClosed * 1.1;
  const lidPosY = 0.048 - lidClosed * 0.046;
  rig.face.eyelidL.scale.y = lidScaleY;
  rig.face.eyelidR.scale.y = lidScaleY;
  rig.face.eyelidL.position.y = lidPosY;
  rig.face.eyelidR.position.y = lidPosY;

  mem.glanceTimer -= safeDt;
  if (mem.glanceTimer <= 0) {
    mem.glanceTimer = 1.4 + Math.random() * 2.2;
    if (animState === 'idle') {
      mem.glanceX = (Math.random() - 0.5) * 0.028;
      mem.glanceY = (Math.random() - 0.5) * 0.018;
    } else {
      mem.glanceX = 0;
      mem.glanceY = 0;
    }
  }
  rig.face.pupilL.position.x = damp(rig.face.pupilL.position.x, mem.glanceX, 10, safeDt);
  rig.face.pupilL.position.y = damp(rig.face.pupilL.position.y, mem.glanceY, 10, safeDt);
  rig.face.pupilR.position.x = damp(rig.face.pupilR.position.x, mem.glanceX, 10, safeDt);
  rig.face.pupilR.position.y = damp(rig.face.pupilR.position.y, mem.glanceY, 10, safeDt);

  const baseBrowY = rig.team === 'santa' ? 0.425 : 0.405;
  rig.face.browL.rotation.z = damp(rig.face.browL.rotation.z, browTilt, 14, safeDt);
  rig.face.browR.rotation.z = damp(rig.face.browR.rotation.z, -browTilt, 14, safeDt);
  rig.face.browL.position.y = damp(rig.face.browL.position.y, baseBrowY + browOffsetY, 14, safeDt);
  rig.face.browR.position.y = damp(rig.face.browR.position.y, baseBrowY + browOffsetY, 14, safeDt);
  rig.face.mouth.scale.y = damp(rig.face.mouth.scale.y, mouthScaleY, 12, safeDt);
}
