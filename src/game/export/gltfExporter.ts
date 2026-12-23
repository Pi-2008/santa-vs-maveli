import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import gameConfig from '../../config/gameConfig.json';
import { buildArena, buildBananaTree, buildLocker, buildMaveliHq, buildPineTree, buildSantaHq } from '../rendering/arenaBuilder';
import { createBananaMesh, createCharacterRig, createGiftItemMesh } from '../rendering/characterRig';
import { createArenaTextures } from '../rendering/textures';

export type ExportableAssetId =
  | 'santa'
  | 'maveli'
  | 'gift'
  | 'stuffed-banana'
  | 'santa-hq'
  | 'maveli-hq'
  | 'locker-santa'
  | 'locker-maveli'
  | 'pine-tree'
  | 'banana-tree'
  | 'arena';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createDummyShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 4;
  return new THREE.CanvasTexture(c);
}

function buildObjectForExport(assetId: ExportableAssetId): { obj: THREE.Object3D; filename: string; cleanup: () => void } {
  const dummyTex = createDummyShadowTexture();

  if (assetId === 'santa') {
    const rig = createCharacterRig('santa', dummyTex);
    // Remove unlit shadow billboard plane from GLB export so Unity handles shadows natively
    rig.root.remove(rig.root.children[0]);
    rig.shieldMesh.visible = false;
    rig.carriedBananaMesh.visible = false;
    rig.carriedGiftMesh.visible = false;
    return {
      obj: rig.root,
      filename: 'santa_character.glb',
      cleanup: () => {
        rig.dispose();
        dummyTex.dispose();
      },
    };
  }
  if (assetId === 'maveli') {
    const rig = createCharacterRig('maveli', dummyTex);
    rig.root.remove(rig.root.children[0]);
    rig.shieldMesh.visible = false;
    rig.carriedBananaMesh.visible = false;
    rig.carriedGiftMesh.visible = false;
    return {
      obj: rig.root,
      filename: 'maveli_character.glb',
      cleanup: () => {
        rig.dispose();
        dummyTex.dispose();
      },
    };
  }
  if (assetId === 'gift') {
    const g = createGiftItemMesh(1);
    return { obj: g, filename: 'christmas_gift_item.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'stuffed-banana') {
    const g = createBananaMesh(1, true);
    return { obj: g, filename: 'stuffed_banana_item.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'santa-hq') {
    const g = buildSantaHq();
    return { obj: g, filename: 'santa_hq.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'maveli-hq') {
    const g = buildMaveliHq();
    return { obj: g, filename: 'maveli_hq.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'locker-santa') {
    const l = buildLocker('santa', gameConfig.teams.santa.locker.initialStock);
    return { obj: l.group, filename: 'locker_santa.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'locker-maveli') {
    const l = buildLocker('maveli', gameConfig.teams.maveli.locker.initialStock);
    return { obj: l.group, filename: 'locker_maveli.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'pine-tree') {
    const g = buildPineTree(1);
    return { obj: g, filename: 'christmas_pine_tree.glb', cleanup: () => dummyTex.dispose() };
  }
  if (assetId === 'banana-tree') {
    const g = buildBananaTree(1, true);
    return { obj: g, filename: 'kerala_banana_tree.glb', cleanup: () => dummyTex.dispose() };
  }

  const textures = createArenaTextures(4);
  const arena = buildArena(textures);
  return {
    obj: arena.group,
    filename: 'santa_vs_maveli_arena.glb',
    cleanup: () => {
      arena.dispose();
      textures.dispose();
      dummyTex.dispose();
    },
  };
}

export async function exportAssetAsGlb(assetId: ExportableAssetId): Promise<string> {
  const exporter = new GLTFExporter();
  const { obj, filename, cleanup } = buildObjectForExport(assetId);

  try {
    const glbBuffer = await exporter.parseAsync(obj, { binary: true });
    if (glbBuffer instanceof ArrayBuffer) {
      const blob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
      downloadBlob(blob, filename);
      return filename;
    }
    const jsonBlob = new Blob([JSON.stringify(glbBuffer)], { type: 'application/json' });
    downloadBlob(jsonBlob, filename.replace('.glb', '.gltf'));
    return filename.replace('.glb', '.gltf');
  } finally {
    cleanup();
  }
}

export function downloadGameConfigJson(): void {
  const blob = new Blob([JSON.stringify(gameConfig, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'gameConfig.json');
}

export function buildUnityHandoffMarkdown(): string {
  const { arena, match, player, projectile, ammoSource, teams, obstacles, ai } = gameConfig;
  const obstacleLines = obstacles
    .map(
      (o) =>
        `| \`${o.id}\` | (${o.x}, 0, ${o.z}) | ${o.halfX * 2} × ${o.height} × ${o.halfZ * 2} | BoxCollider |`,
    )
    .join('\n');

  return `# SANTA vs MAVELI — Unity 6 Handoff Reference

## 1. Coordinate System Note
Three.js uses a **right-handed** Y-up system (+X right, +Y up, +Z toward viewer).
Unity uses a **left-handed** Y-up system (+X right, +Y up, +Z forward).
When recreating coordinates manually in Unity, keep \`X\` and \`Y\` identical and negate \`Z\` (or import the exported \`.glb\` via Unity glTFast, which converts axes automatically).

## 2. Arena Dimensions
- Playable Width (X): **${arena.halfWidth * 2}m** (\`${-arena.halfWidth}\` to \`+${arena.halfWidth}\`)
- Playable Depth (Z): **${arena.halfDepth * 2}m** (\`${-arena.halfDepth}\` to \`+${arena.halfDepth}\`)
- Central Respawn Courtyard: \`X = -${arena.centerZoneHalfWidth}\` to \`+${arena.centerZoneHalfWidth}\`
- Player Capsule Radius: **${arena.playerRadius}m**

## 3. Team Landmarks & Exact Coordinates
### Santa Claus (Christmas Territory — West)
- Palette: Primary \`${teams.santa.palette.primary}\`, Secondary \`${teams.santa.palette.secondary}\`, Accent \`${teams.santa.palette.accent}\`
- Spawn: \`(${teams.santa.spawn.x}, 0, ${teams.santa.spawn.z})\`
- Respawn (Center): \`(${teams.santa.respawn.x}, 0, ${teams.santa.respawn.z})\`
- HQ Deposit Zone: \`(${teams.santa.hqDeposit.x}, 0, ${teams.santa.hqDeposit.z})\`, Radius \`${teams.santa.hqDeposit.radius}m\`
- Gift Locker: \`(${teams.santa.locker.x}, 0, ${teams.santa.locker.z})\`, Initial Stock \`${teams.santa.locker.initialStock}\`
- Snowball Piles: ${teams.santa.ammoSources.map((s) => `\`(${s.x}, 0, ${s.z})\``).join(', ')}

### King Maveli (Kerala Territory — East)
- Palette: Primary \`${teams.maveli.palette.primary}\`, Secondary \`${teams.maveli.palette.secondary}\`, Accent \`${teams.maveli.palette.accent}\`
- Spawn: \`(${teams.maveli.spawn.x}, 0, ${teams.maveli.spawn.z})\`
- Respawn (Center): \`(${teams.maveli.respawn.x}, 0, ${teams.maveli.respawn.z})\`
- HQ Deposit Zone: \`(${teams.maveli.hqDeposit.x}, 0, ${teams.maveli.hqDeposit.z})\`, Radius \`${teams.maveli.hqDeposit.radius}m\`
- Banana Locker: \`(${teams.maveli.locker.x}, 0, ${teams.maveli.locker.z})\`, Initial Stock \`${teams.maveli.locker.initialStock}\`
- Banana Trees: ${teams.maveli.ammoSources.map((s) => `\`(${s.x}, 0, ${s.z})\``).join(', ')}

## 4. Obstacle Colliders
| ID | Center (X, Y, Z) | Full Size (W × H × D) | Unity Component |
| :--- | :--- | :--- | :--- |
${obstacleLines}

## 5. Core Gameplay Parameters (from gameConfig.json)
- Match Duration: **${match.durationSeconds}s** | Target Score: **${match.targetScore}**
- Respawn Delay: **${match.respawnDelaySeconds}s** | Spawn Protection: **${match.spawnProtectionSeconds}s**
- Move Speed: **${player.moveSpeed} m/s** | Carry Multiplier: **${player.carrySpeedMultiplier}x**
- Max Ammo: **${player.maxAmmo}** | Starting Ammo: **${player.startingAmmo}** | Source Cooldown: **${ammoSource.cooldownSeconds}s**
- Collect Range: **${player.collectRange}m** | Interact Range: **${player.interactRange}m**
- Throw Cooldown: **${player.throwCooldownSeconds}s**
- Straight-Line Projectile: Speed **${projectile.speed} m/s**, Height **${projectile.height}m**, Radius **${projectile.radius}m**, Hit Radius **${projectile.hitRadius}m**, Max Range **${projectile.maxRange}m** (**zero gravity / no curve**)

## 6. Critical Rule Checklist
1. One hit eliminates the opponent immediately (no health/heart system).
2. Eliminated player respawns at the arena center and clears carried ammunition to \`0\`.
3. Any stolen item carried by an eliminated player **immediately returns to its original team's locker**. It must **NEVER** drop on the ground.
4. Max **1** stolen item carried per player; both players may steal simultaneously.
5. Undeposited items do not count toward score.

## 7. Shared Character Rig & Animator States
Both Santa and Maveli share identical bone pivot names:
\`Root → Hips → Torso → Head\`, \`LeftArm\`, \`RightArm\`, \`LeftLeg\`, \`RightLeg\`, \`CarrySocket\`
Required Animator states: \`idle\`, \`running\`, \`throwing\`, \`carrying\`, \`hit\`, \`respawn\`.

## 8. CGTrader Preferred Base Model Verification Checklist
Model URL: \`Santa Claus Rigged – P3POLYGON\`
- [ ] Download package & verify license allows commercial/non-commercial game use and modification.
- [ ] Check mesh format (FBX / Blend / GLB) and bone hierarchy compatibility with Unity Humanoid Avatar.
- [ ] Verify proportions work for Maveli once beard/hat/coat are swapped for crown, handlebar moustache, gold jewellery, and cream-gold kasavu mundu.
- [ ] Bake textures & export both \`santa.fbx/.glb\` and \`maveli.fbx/.glb\` keeping identical bone names and rest pose.

## 9. Scripted AI Difficulty Presets
- Casual: attack range \`${ai.casual.attackRange}m\`, reaction \`${ai.casual.reactionSeconds}s\`, aim jitter \`${ai.casual.aimJitterRad} rad\`
- Competitive: attack range \`${ai.competitive.attackRange}m\`, reaction \`${ai.competitive.reactionSeconds}s\`, aim jitter \`${ai.competitive.aimJitterRad} rad\`
- Champion: attack range \`${ai.champion.attackRange}m\`, reaction \`${ai.champion.reactionSeconds}s\`, aim jitter \`${ai.champion.aimJitterRad} rad\`
`;
}

export function downloadUnityHandoffSpec(): void {
  const md = buildUnityHandoffMarkdown();
  const blob = new Blob([md], { type: 'text/markdown' });
  downloadBlob(blob, 'UNITY_HANDOFF_SPEC.md');
}
