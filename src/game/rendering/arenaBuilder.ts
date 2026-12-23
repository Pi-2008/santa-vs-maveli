import * as THREE from 'three';
import gameConfig from '../../config/gameConfig.json';
import type { TeamId } from '../types';
import { createBananaMesh, createGiftItemMesh } from './characterRig';
import type { ArenaTextureSet } from './textures';

export interface AmmoSourceVisual {
  id: string;
  team: TeamId;
  group: THREE.Group;
  ring: THREE.Mesh;
  topVisual: THREE.Object3D;
}

export interface LockerVisual {
  owner: TeamId;
  group: THREE.Group;
  beaconRing: THREE.Mesh;
  stockMeshes: THREE.Object3D[];
}

export interface ArenaVisuals {
  group: THREE.Group;
  ammoSources: AmmoSourceVisual[];
  lockers: Record<TeamId, LockerVisual>;
  depositRings: Record<TeamId, THREE.Mesh>;
  snowParticles: THREE.Points;
  snowFarParticles: THREE.Points;
  petalParticles: THREE.Points;
  frostMistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }>;
  heatHazeMat: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  lampHalos: THREE.Mesh[];
  dispose: () => void;
}

function stdMat(
  color: number,
  roughness: number,
  metalness = 0,
  flatShading = true,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading });
}

export function buildPineTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6),
    stdMat(0x5c3a21, 0.9),
  );
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = stdMat(0x1b6b4a, 0.85);
  const snowMat = stdMat(0xf1f5f9, 0.75);

  const tiers = [
    { y: 1.8, r: 1.45, h: 1.7 },
    { y: 2.95, r: 1.15, h: 1.55 },
    { y: 3.95, r: 0.78, h: 1.3 },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), leafMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    g.add(cone);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.72, t.h * 0.42, 7), snowMat);
    cap.position.y = t.y + t.h * 0.34;
    g.add(cap);
  });

  g.scale.setScalar(scale);
  return g;
}

export function buildBananaTree(scale = 1, includeBunch = true): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 2.5, 6),
    stdMat(0x6b8e23, 0.82),
  );
  trunk.position.y = 1.25;
  trunk.castShadow = true;
  g.add(trunk);

  const frondMat = stdMat(0x22c55e, 0.72);
  const frondDarkMat = stdMat(0x15803d, 0.76);
  const numFronds = 6;
  for (let i = 0; i < numFronds; i++) {
    const angle = (i / numFronds) * Math.PI * 2;
    const frond = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.08, 2.1),
      i % 2 === 0 ? frondMat : frondDarkMat,
    );
    frond.position.set(Math.sin(angle) * 0.9, 2.65, Math.cos(angle) * 0.9);
    frond.rotation.y = angle;
    frond.rotation.x = 0.48;
    frond.castShadow = true;
    g.add(frond);
  }

  let bunch: THREE.Group | null = null;
  if (includeBunch) {
    bunch = new THREE.Group();
    bunch.position.set(0.35, 1.95, 0.3);
    for (let i = 0; i < 4; i++) {
      const b = createBananaMesh(0.7, false);
      b.position.y = -i * 0.14;
      b.rotation.y = i * 0.6;
      bunch.add(b);
    }
    g.add(bunch);
  }

  g.userData.bunch = bunch;
  g.scale.setScalar(scale);
  return g;
}

export function buildSantaHq(): THREE.Group {
  const g = new THREE.Group();
  const woodRed = stdMat(0xc81e1e, 0.75);
  const roofWhite = stdMat(0xf8fafc, 0.65);
  const trimGold = stdMat(0xfbbf24, 0.28, 0.78);
  const doorWood = stdMat(0x5c3419, 0.8);
  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });

  // Main cabin body (matches santa-hq-body collider 4.8 × 8.4)
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.3, 8.0), woodRed);
  body.position.y = 1.65;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.4, 8.3), stdMat(0x64748b, 0.9));
  base.position.y = 0.2;
  g.add(base);

  // Sloped snow-covered gable roof
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.38, 8.8), roofWhite);
  roofL.position.set(-1.35, 3.85, 0);
  roofL.rotation.z = 0.56;
  roofL.castShadow = true;
  const roofR = roofL.clone();
  roofR.position.x = 1.35;
  roofR.rotation.z = -0.56;
  g.add(roofL, roofR);

  // Roof gable cap
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 8.8), stdMat(0x991b1b, 0.7));
  ridge.position.y = 4.65;
  g.add(ridge);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 1.1), stdMat(0x475569, 0.9));
  chimney.position.set(-1.1, 4.9, -2.1);
  chimney.castShadow = true;
  const chimSnow = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 1.32), roofWhite);
  chimSnow.position.set(-1.1, 6.0, -2.1);
  g.add(chimney, chimSnow);

  // Front porch & door facing +X
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 1.5), doorWood);
  door.position.set(2.3, 1.1, 0);
  g.add(door);

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.1, 6, 10), stdMat(0x15803d, 0.8));
  wreath.position.set(2.46, 1.7, 0);
  wreath.rotation.y = Math.PI / 2;
  g.add(wreath);

  // Glowing side windows
  [-2.4, 2.4].forEach((zOff) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 1.25), windowGlow);
    win.position.set(2.32, 1.95, zOff);
    g.add(win);
  });

  // Golden star above front gable
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), trimGold);
  star.position.set(2.5, 3.85, 0);
  g.add(star);

  // Small decorated Christmas trees flanking the lodge
  const mini1 = buildPineTree(0.75);
  mini1.position.set(2.1, 0, -5.0);
  const mini2 = buildPineTree(0.68);
  mini2.position.set(2.1, 0, 5.0);
  g.add(mini1, mini2);

  return g;
}

export function buildMaveliHq(): THREE.Group {
  const g = new THREE.Group();
  const creamWall = stdMat(0xfef3c7, 0.78);
  const teakWood = stdMat(0x78350f, 0.75);
  const terracotta = stdMat(0xc2410c, 0.72);
  const goldMat = stdMat(0xfbbf24, 0.22, 0.88);
  const marigoldMat = stdMat(0xf97316, 0.85);
  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });

  // Raised stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.55, 8.4), stdMat(0x92400e, 0.82));
  plinth.position.y = 0.275;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main pavilion body
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.9, 7.6), creamWall);
  body.position.y = 1.9;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Ornate front wooden columns facing -X
  [-3.2, -1.3, 1.3, 3.2].forEach((zOff) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.9, 8), teakWood);
    col.position.set(-2.35, 1.9, zOff);
    col.castShadow = true;
    g.add(col);
  });

  // Tiered Kerala sloping terracotta roof with gold ridge & kalasam finials
  const roofLower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 5.4, 1.35, 4), terracotta);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.scale.set(0.88, 1, 1.48);
  roofLower.position.y = 3.9;
  roofLower.castShadow = true;
  g.add(roofLower);

  const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.55, 4), goldMat);
  roofUpper.rotation.y = Math.PI / 4;
  roofUpper.scale.set(0.85, 1, 1.35);
  roofUpper.position.y = 5.1;
  roofUpper.castShadow = true;
  g.add(roofUpper);

  // Kalasam golden spire
  const kalasam = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), goldMat);
  kalasam.position.y = 6.05;
  g.add(kalasam);

  // Marigold festoon trim along front eaves
  for (let i = -3; i <= 3; i++) {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 6, 6),
      i % 2 === 0 ? marigoldMat : goldMat,
    );
    bead.position.set(-2.45, 3.18, i * 1.05);
    g.add(bead);
  }

  // Front doorway
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 1.5), teakWood);
  door.position.set(-2.22, 1.55, 0);
  g.add(door);

  // Traditional brass Nilavilakku lamps flanking the pavilion entrance
  [-3.9, 3.9].forEach((zOff) => {
    const lamp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.25, 8), goldMat);
    base.position.y = 0.125;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 6), goldMat);
    stem.position.y = 0.8;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.22, 8), goldMat);
    bowl.position.y = 1.48;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), lanternGlow);
    flame.position.y = 1.78;
    lamp.add(base, stem, bowl, flame);
    lamp.position.set(-2.8, 0, zOff);
    g.add(lamp);
  });

  return g;
}

export function buildLocker(owner: TeamId, initialStock: number): LockerVisual {
  const group = new THREE.Group();
  const isSanta = owner === 'santa';

  // Glowing ground ring showing interact area
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.15, 28),
    new THREE.MeshBasicMaterial({
      color: isSanta ? 0x38bdf8 : 0xfacc15,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  // Open display locker rack so players can visually count remaining stock!
  const frameMat = stdMat(isSanta ? 0xb91c1c : 0x15803d, 0.55);
  const trimMat = stdMat(isSanta ? 0xe0f2fe : 0xfbbf24, 0.25, isSanta ? 0.2 : 0.85);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.6), frameMat);
  floor.position.y = 0.12;
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.15, 0.22), frameMat);
  backWall.position.set(0, 1.15, isSanta ? -0.68 : 0.68);
  backWall.castShadow = true;
  group.add(backWall);

  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.15, 1.6), frameMat);
  sideL.position.set(-1.19, 1.15, 0);
  const sideR = sideL.clone();
  sideR.position.x = 1.19;
  group.add(sideL, sideR);

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.26, 1.76), trimMat);
  topBar.position.y = 2.28;
  topBar.castShadow = true;
  group.add(topBar);

  // Middle shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.35), trimMat);
  shelf.position.y = 1.12;
  group.add(shelf);

  // Stacked visual copies of the team's treasure inside the locker
  const stockMeshes: THREE.Object3D[] = [];
  for (let i = 0; i < initialStock; i++) {
    const row = i < 3 ? 0 : 1;
    const col = i % 3;
    const xPos = (col - 1) * 0.7;
    const yPos = row === 0 ? 0.26 : 1.22;

    const item = isSanta ? createGiftItemMesh(0.84) : createBananaMesh(0.95, true);
    item.position.set(xPos, yPos + (isSanta ? 0 : 0.15), 0);
    if (!isSanta) item.rotation.y = (col - 1) * 0.25;
    group.add(item);
    stockMeshes.push(item);
  }

  return { owner, group, beaconRing: ring, stockMeshes };
}

function buildAmmoSource(team: TeamId, id: string, x: number, z: number): AmmoSourceVisual {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const isSanta = team === 'santa';
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.82, 24),
    new THREE.MeshBasicMaterial({
      color: isSanta ? 0x38bdf8 : 0xfacc15,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  let topVisual: THREE.Object3D;
  if (isSanta) {
    // Low-poly snowball pile
    const snowMat = stdMat(0xf8fafc, 0.45);
    const iceMat = stdMat(0xbae6fd, 0.3, 0.05);
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), snowMat);
    mound.scale.set(1.25, 0.48, 1.25);
    mound.position.y = 0.25;
    mound.castShadow = true;
    group.add(mound);

    const offsets: Array<[number, number, number]> = [
      [-0.42, 0.62, 0.25],
      [0.42, 0.62, 0.25],
      [0, 0.62, -0.42],
    ];
    offsets.forEach(([ox, oy, oz]) => {
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), iceMat);
      ball.position.set(ox, oy, oz);
      ball.castShadow = true;
      group.add(ball);
    });

    const floatingBall = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.34, 0),
      stdMat(0xe0f2fe, 0.22, 0.12),
    );
    floatingBall.position.y = 1.45;
    group.add(floatingBall);
    topVisual = floatingBall;
  } else {
    // Collectible banana tree
    const tree = buildBananaTree(0.92, true);
    group.add(tree);
    topVisual = (tree.userData.bunch as THREE.Object3D) || tree;
  }

  return { id, team, group, ring, topVisual };
}

function buildRockObstacle(x: number, z: number, halfX: number, halfZ: number, height: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const isSnow = x < -2;
  const isCenter = Math.abs(x) < 2;

  if (isCenter) {
    // Decorative stone courtyard pillar
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(halfX * 2, 0.45, halfZ * 2),
      stdMat(0x64748b, 0.88),
    );
    plinth.position.y = 0.225;
    plinth.castShadow = true;
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(halfX * 1.5, height - 0.85, halfZ * 1.5),
      stdMat(0x94a3b8, 0.8),
    );
    shaft.position.y = 0.45 + (height - 0.85) / 2;
    shaft.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(halfX * 1.35, 0.72, 4),
      stdMat(0xf59e0b, 0.35, 0.55),
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.y = height + 0.05;
    g.add(plinth, shaft, cap);
  } else {
    // Low-poly natural boulder cluster matching exact collision footprint
    const rockMat = stdMat(isSnow ? 0x64748b : 0x78716c, 0.9);
    const capMat = stdMat(isSnow ? 0xf8fafc : 0x4d7c0f, 0.78);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
    rock.scale.set(halfX * 1.05, height * 0.65, halfZ * 1.05);
    rock.position.y = height * 0.48;
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);

    const topCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), capMat);
    topCap.scale.set(halfX * 0.92, height * 0.25, halfZ * 0.92);
    topCap.position.y = height * 0.9;
    g.add(topCap);
  }

  return g;
}

export function buildArena(textures: ArenaTextureSet): ArenaVisuals {
  const group = new THREE.Group();
  const halfW = gameConfig.arena.halfWidth;
  const halfD = gameConfig.arena.halfDepth;
  const centerW = gameConfig.arena.centerZoneHalfWidth;

  // Vast surrounding horizon ground planes (prevents floating arena island!)
  const westGround = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 140),
    new THREE.MeshStandardMaterial({ map: textures.snowGround, roughness: 0.88, metalness: 0 }),
  );
  westGround.rotation.x = -Math.PI / 2;
  westGround.position.set(-centerW - 55, 0, 0);
  westGround.receiveShadow = true;
  group.add(westGround);

  const eastGround = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 140),
    new THREE.MeshStandardMaterial({ map: textures.keralaGround, roughness: 0.9, metalness: 0 }),
  );
  eastGround.rotation.x = -Math.PI / 2;
  eastGround.position.set(centerW + 55, 0, 0);
  eastGround.receiveShadow = true;
  group.add(eastGround);

  const centerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(centerW * 2, 140),
    new THREE.MeshStandardMaterial({ map: textures.stoneCourtyard, roughness: 0.82, metalness: 0.05 }),
  );
  centerGround.rotation.x = -Math.PI / 2;
  centerGround.position.y = 0.01;
  centerGround.receiveShadow = true;
  group.add(centerGround);

  // Center split emblem
  const emblem = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 8.2),
    new THREE.MeshBasicMaterial({
      map: textures.centerEmblem,
      transparent: true,
      depthWrite: false,
    }),
  );
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.y = 0.03;
  group.add(emblem);

  // Onam Pookalam floral carpet in Kerala territory
  const pookalam = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 6.8),
    new THREE.MeshBasicMaterial({
      map: textures.pookalam,
      transparent: true,
      depthWrite: false,
    }),
  );
  pookalam.rotation.x = -Math.PI / 2;
  pookalam.position.set(13.2, 0.03, 0.2);
  group.add(pookalam);

  // Soft low-poly border curb lines framing the playable zone cleanly
  const borderCurbMatWest = stdMat(0xbae6fd, 0.55);
  const borderCurbMatEast = stdMat(0xfbbf24, 0.45, 0.35);

  const northBorderW = new THREE.Mesh(new THREE.BoxGeometry(halfW + 0.5, 0.35, 0.5), borderCurbMatWest);
  northBorderW.position.set(-halfW / 2, 0.17, -halfD - 0.35);
  const southBorderW = northBorderW.clone();
  southBorderW.position.z = halfD + 0.35;
  const northBorderE = new THREE.Mesh(new THREE.BoxGeometry(halfW + 0.5, 0.35, 0.5), borderCurbMatEast);
  northBorderE.position.set(halfW / 2, 0.17, -halfD - 0.35);
  const southBorderE = northBorderE.clone();
  southBorderE.position.z = halfD + 0.35;
  group.add(northBorderW, southBorderW, northBorderE, southBorderE);

  // Santa & Maveli Headquarters
  const santaHq = buildSantaHq();
  santaHq.position.set(-23.6, 0, 0);
  group.add(santaHq);

  const maveliHq = buildMaveliHq();
  maveliHq.position.set(23.6, 0, 0);
  group.add(maveliHq);

  // Deposit zone rings in front of each HQ
  const santaDepositRing = new THREE.Mesh(
    new THREE.RingGeometry(gameConfig.teams.santa.hqDeposit.radius - 0.4, gameConfig.teams.santa.hqDeposit.radius, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  santaDepositRing.rotation.x = -Math.PI / 2;
  santaDepositRing.position.set(
    gameConfig.teams.santa.hqDeposit.x,
    0.04,
    gameConfig.teams.santa.hqDeposit.z,
  );
  group.add(santaDepositRing);

  const maveliDepositRing = new THREE.Mesh(
    new THREE.RingGeometry(gameConfig.teams.maveli.hqDeposit.radius - 0.4, gameConfig.teams.maveli.hqDeposit.radius, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  maveliDepositRing.rotation.x = -Math.PI / 2;
  maveliDepositRing.position.set(
    gameConfig.teams.maveli.hqDeposit.x,
    0.04,
    gameConfig.teams.maveli.hqDeposit.z,
  );
  group.add(maveliDepositRing);

  // Lockers
  const santaLocker = buildLocker('santa', gameConfig.teams.santa.locker.initialStock);
  santaLocker.group.position.set(gameConfig.teams.santa.locker.x, 0, gameConfig.teams.santa.locker.z);
  group.add(santaLocker.group);

  const maveliLocker = buildLocker('maveli', gameConfig.teams.maveli.locker.initialStock);
  maveliLocker.group.position.set(gameConfig.teams.maveli.locker.x, 0, gameConfig.teams.maveli.locker.z);
  group.add(maveliLocker.group);

  // Ammo sources
  const ammoSources: AmmoSourceVisual[] = [];
  (['santa', 'maveli'] as TeamId[]).forEach((team) => {
    gameConfig.teams[team].ammoSources.forEach((src) => {
      const av = buildAmmoSource(team, src.id, src.x, src.z);
      group.add(av.group);
      ammoSources.push(av);
    });
  });

  // Gameplay obstacles (excluding the HQ buildings already constructed above)
  gameConfig.obstacles.forEach((obs) => {
    if (obs.id === 'santa-hq-body' || obs.id === 'maveli-hq-body') return;
    group.add(buildRockObstacle(obs.x, obs.z, obs.halfX, obs.halfZ, obs.height));
  });

  // Natural perimeter scenery: pine forest + snowy peaks on west, banana/palm grove + golden hills on east
  const perimeterCount = 22;
  for (let i = 0; i < perimeterCount; i++) {
    const t = i / (perimeterCount - 1);
    const zNorth = -halfD - 3.6 - (i % 3) * 2.1;
    const zSouth = halfD + 3.6 + ((i + 1) % 3) * 2.1;
    const xPos = -halfW - 4 + t * (halfW * 2 + 8);
    const scale = 0.85 + (i % 4) * 0.14;

    if (xPos < -1.5) {
      const p1 = buildPineTree(scale);
      p1.position.set(xPos, 0, zNorth);
      const p2 = buildPineTree(scale * 0.95);
      p2.position.set(xPos, 0, zSouth);
      group.add(p1, p2);
    } else if (xPos > 1.5) {
      const b1 = buildBananaTree(scale, false);
      b1.position.set(xPos, 0, zNorth);
      const b2 = buildBananaTree(scale * 0.95, false);
      b2.position.set(xPos, 0, zSouth);
      group.add(b1, b2);
    }
  }

  // Background flanking trees behind HQs
  for (let i = -3; i <= 3; i++) {
    const p = buildPineTree(1.05 + Math.abs(i % 2) * 0.25);
    p.position.set(-halfW - 5.5 - Math.abs(i % 2) * 2.5, 0, i * 4.5);
    group.add(p);

    const b = buildBananaTree(1.05 + Math.abs(i % 2) * 0.2, false);
    b.position.set(halfW + 5.5 + Math.abs(i % 2) * 2.5, 0, i * 4.5);
    group.add(b);
  }

  // Distant faceted mountain ridges for sky horizon depth
  const snowPeakMat = stdMat(0xcbe4f9, 0.92);
  const keralaHillMat = stdMat(0x4d7c3f, 0.92);
  for (let i = 0; i < 8; i++) {
    const peakW = new THREE.Mesh(
      new THREE.ConeGeometry(12 + (i % 3) * 4, 18 + (i % 2) * 7, 5),
      snowPeakMat,
    );
    peakW.position.set(-46 - (i % 2) * 8, 8, -42 + i * 12);
    group.add(peakW);

    const hillE = new THREE.Mesh(
      new THREE.ConeGeometry(14 + (i % 3) * 4, 13 + (i % 2) * 5, 6),
      keralaHillMat,
    );
    hillE.position.set(46 + (i % 2) * 8, 5.5, -42 + i * 12);
    group.add(hillE);
  }

  // Ambient falling snow (near + far layers with soft glowing snowflake sprites)
  const snowCount = 190;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = -1 - Math.random() * 32;
    snowPos[i * 3 + 1] = Math.random() * 16;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 38;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowParticles = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      color: 0xf8fafc,
      map: textures.snowFlake,
      size: 0.52,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  group.add(snowParticles);

  const snowFarCount = 120;
  const snowFarPos = new Float32Array(snowFarCount * 3);
  for (let i = 0; i < snowFarCount; i++) {
    snowFarPos[i * 3] = -2 - Math.random() * 38;
    snowFarPos[i * 3 + 1] = Math.random() * 18;
    snowFarPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const snowFarGeo = new THREE.BufferGeometry();
  snowFarGeo.setAttribute('position', new THREE.BufferAttribute(snowFarPos, 3));
  const snowFarParticles = new THREE.Points(
    snowFarGeo,
    new THREE.PointsMaterial({
      color: 0xe0f2fe,
      map: textures.snowFlake,
      size: 0.34,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  group.add(snowFarParticles);

  // Low-lying drifting frost mist wisps across Santa's winter territory
  const mistGeo = new THREE.PlaneGeometry(11, 5.5);
  const frostMistPlanes: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    baseZ: number;
    speed: number;
    phase: number;
  }> = [];
  const mistCoords: Array<[number, number, number, number]> = [
    [-9, -9, 0.2, 0],
    [-14, 2, 0.24, 1.3],
    [-19, -5, 0.16, 2.5],
    [-12, 10, 0.18, 3.8],
    [-22, 8, 0.22, 4.9],
    [-7, 4, 0.15, 5.6],
  ];
  mistCoords.forEach(([mx, mz, spd, phase]) => {
    const mat = new THREE.MeshBasicMaterial({
      map: textures.mistWisp,
      color: 0xdff2ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(mistGeo, mat);
    m.position.set(mx, 0.95 + (phase % 2) * 0.35, mz);
    m.rotation.x = -0.25;
    group.add(m);
    frostMistPlanes.push({ mesh: m, baseX: mx, baseZ: mz, speed: spd, phase });
  });

  // Warm floating golden pollen / marigold petals across Kerala territory
  const petalCount = 100;
  const petalPos = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = 2 + Math.random() * 32;
    petalPos[i * 3 + 1] = Math.random() * 13;
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 38;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalParticles = new THREE.Points(
    petalGeo,
    new THREE.PointsMaterial({
      color: 0xfde047,
      map: textures.sunGlow,
      size: 0.48,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(petalParticles);

  // Blazing Kerala golden sun disc hovering over eastern horizon
  const sunDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshBasicMaterial({
      map: textures.sunGlow,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sunDisc.position.set(52, 21, -24);
  sunDisc.rotation.y = -Math.PI / 2.6;
  group.add(sunDisc);

  // Lightweight GLSL animated heat-wave / heat-haze ribbons over Maveli's tropical terrain
  const heatHazeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.x += sin(uv.y * 10.0 - uTime * 2.4 + pos.z * 0.35) * 0.28;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float wave1 = sin(vUv.y * 18.0 - uTime * 3.1 + sin(vUv.x * 8.0) * 1.4);
        float wave2 = sin(vUv.y * 11.0 - uTime * 2.2 - vUv.x * 6.0);
        float ribbon = smoothstep(0.35, 1.0, (wave1 + wave2) * 0.5 + 0.35);
        float fadeX = sin(vUv.x * 3.14159);
        float fadeY = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        vec3 warmCol = mix(vec3(1.0, 0.76, 0.28), vec3(1.0, 0.94, 0.65), vUv.y);
        float alpha = ribbon * fadeX * fadeY * 0.14 * uIntensity;
        gl_FragColor = vec4(warmCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const heatPlaneGeo = new THREE.PlaneGeometry(24, 5.2, 8, 8);
  const heatCoords: Array<[number, number, number]> = [
    [13, -11, 0.12],
    [18, 0, -0.08],
    [12, 10, 0.22],
    [22, 6, -0.25],
  ];
  heatCoords.forEach(([hx, hz, ry]) => {
    const plane = new THREE.Mesh(heatPlaneGeo, heatHazeMat);
    plane.position.set(hx, 2.2, hz);
    plane.rotation.y = ry;
    group.add(plane);
  });

  // Warm additive glow halos on Maveli HQ brass Nilavilakku lamps & subtle locker shafts
  const lampHalos: THREE.Mesh[] = [];
  const haloGeo = new THREE.PlaneGeometry(2.6, 2.6);
  [-3.9, 3.9].forEach((zOff) => {
    const halo = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({
        map: textures.sunGlow,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    halo.position.set(20.8, 1.85, zOff);
    halo.rotation.y = -Math.PI / 2;
    group.add(halo);
    lampHalos.push(halo);
  });

  // Subtle vertical light shafts marking both treasure lockers from afar
  const shaftGeo = new THREE.CylinderGeometry(1.1, 1.75, 7.5, 14, 1, true);
  const santaShaft = new THREE.Mesh(
    shaftGeo,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  santaShaft.position.set(
    gameConfig.teams.santa.locker.x,
    3.8,
    gameConfig.teams.santa.locker.z,
  );
  const maveliShaft = new THREE.Mesh(
    shaftGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.095,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  maveliShaft.position.set(
    gameConfig.teams.maveli.locker.x,
    3.8,
    gameConfig.teams.maveli.locker.z,
  );
  group.add(santaShaft, maveliShaft);

  return {
    group,
    ammoSources,
    lockers: {
      santa: santaLocker,
      maveli: maveliLocker,
    },
    depositRings: {
      santa: santaDepositRing,
      maveli: maveliDepositRing,
    },
    snowParticles,
    snowFarParticles,
    petalParticles,
    frostMistPlanes,
    heatHazeMat,
    sunDisc,
    lampHalos,
    dispose: () => {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
      snowGeo.dispose();
      (snowParticles.material as THREE.Material).dispose();
      snowFarGeo.dispose();
      (snowFarParticles.material as THREE.Material).dispose();
      petalGeo.dispose();
      (petalParticles.material as THREE.Material).dispose();
      mistGeo.dispose();
      heatPlaneGeo.dispose();
      heatHazeMat.dispose();
      haloGeo.dispose();
      shaftGeo.dispose();
    },
  };
}
