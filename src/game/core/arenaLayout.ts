import gameConfig from '../../config/gameConfig.json';
import type { BoxObstacle, TeamId, Vec2 } from '../types';

export const ARENA_CONFIG = gameConfig;

export function getEnemyTeam(team: TeamId): TeamId {
  return team === 'santa' ? 'maveli' : 'santa';
}

export function distance2D(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.hypot(dx, dz);
}

/**
 * Resolves a circle against arena boundaries and axis-aligned box obstacles.
 * Pure math — no Three.js dependency, directly portable to C# Unity physics.
 */
export function resolveArenaCollisions(x: number, z: number, radius: number): Vec2 {
  const halfW = gameConfig.arena.halfWidth - radius;
  const halfD = gameConfig.arena.halfDepth - radius;
  let rx = Math.max(-halfW, Math.min(halfW, x));
  let rz = Math.max(-halfD, Math.min(halfD, z));

  const obstacles = gameConfig.obstacles as BoxObstacle[];
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const minX = obs.x - obs.halfX;
    const maxX = obs.x + obs.halfX;
    const minZ = obs.z - obs.halfZ;
    const maxZ = obs.z + obs.halfZ;

    const closestX = Math.max(minX, Math.min(rx, maxX));
    const closestZ = Math.max(minZ, Math.min(rz, maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        // Inside box: push out along nearest edge
        const toLeft = rx - minX;
        const toRight = maxX - rx;
        const toTop = rz - minZ;
        const toBottom = maxZ - rz;
        const minPen = Math.min(toLeft, toRight, toTop, toBottom);
        if (minPen === toLeft) rx = minX - radius;
        else if (minPen === toRight) rx = maxX + radius;
        else if (minPen === toTop) rz = minZ - radius;
        else rz = maxZ + radius;
      }
    }
  }

  rx = Math.max(-halfW, Math.min(halfW, rx));
  rz = Math.max(-halfD, Math.min(halfD, rz));
  return { x: rx, z: rz };
}

/**
 * Checks whether a point (projectile) hits an obstacle or exits the arena bounds.
 */
export function isBlockedByObstacle(x: number, z: number, radius: number): boolean {
  if (
    Math.abs(x) > gameConfig.arena.halfWidth + 0.5 ||
    Math.abs(z) > gameConfig.arena.halfDepth + 0.5
  ) {
    return true;
  }

  const obstacles = gameConfig.obstacles as BoxObstacle[];
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const minX = obs.x - obs.halfX - radius;
    const maxX = obs.x + obs.halfX + radius;
    const minZ = obs.z - obs.halfZ - radius;
    const maxZ = obs.z + obs.halfZ + radius;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      return true;
    }
  }

  return false;
}

/**
 * Straight-line visibility check used by the AI opponent before throwing.
 */
export function hasClearLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
  const dist = distance2D(ax, az, bx, bz);
  const steps = Math.max(2, Math.ceil(dist / 0.8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + (bx - ax) * t;
    const pz = az + (bz - az) * t;
    if (isBlockedByObstacle(px, pz, 0.3)) {
      return false;
    }
  }
  return true;
}

export function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const ARENA_WAYPOINTS: Vec2[] = [
  { x: -16, z: -8 },
  { x: -16, z: 8 },
  { x: -12, z: 0 },
  { x: -4.5, z: -6.5 },
  { x: 0, z: 0 },
  { x: -4.5, z: 6.5 },
  { x: 4.5, z: -6.5 },
  { x: 4.5, z: 6.5 },
  { x: 12, z: 0 },
  { x: 16, z: -8 },
  { x: 16, z: 8 },
];
