import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { TeamId } from '../types';
import { createCharacterRig, type CharacterRig } from './characterRig';

/**
 * Optional external GLB/GLTF loader hook prepared for Phase 2 (Unity prep).
 * When you export the CGTrader "Santa Claus Rigged – P3POLYGON" base model as
 * `/public/models/santa.glb` and `/public/models/maveli.glb`, pass their URLs here.
 * In Phase 1, this resolves cleanly to our shared procedural CharacterRig with zero 404s.
 */
export async function loadCharacterModelOrProcedural(
  team: TeamId,
  contactShadowTex: THREE.CanvasTexture,
  optionalGlbUrl?: string,
): Promise<{ rig: CharacterRig; externalMixer: THREE.AnimationMixer | null }> {
  const procedural = createCharacterRig(team, contactShadowTex);

  if (!optionalGlbUrl) {
    return { rig: procedural, externalMixer: null };
  }

  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(optionalGlbUrl);
    const model = gltf.scene;
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    const mixer = gltf.animations.length > 0 ? new THREE.AnimationMixer(model) : null;
    procedural.hips.clear();
    procedural.hips.add(model);
    return { rig: procedural, externalMixer: mixer };
  } catch {
    return { rig: procedural, externalMixer: null };
  }
}
