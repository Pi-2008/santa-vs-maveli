import gameConfig from '../../config/gameConfig.json';
import type { AiDifficulty, MatchState, PlayerInput, TeamId } from '../types';
import {
  distance2D,
  getEnemyTeam,
  hasClearLineOfSight,
  isBlockedByObstacle,
} from '../core/arenaLayout';

/**
 * Simple scripted, rule-based AI opponent (no machine learning).
 * Produces the exact same PlayerInput struct as a human player so it obeys all game rules.
 */
export class BotController {
  private readonly team: TeamId;
  private readonly difficulty: AiDifficulty;
  private decisionTimer = 0;
  private cachedThrowCooldown = 0;
  private stuckTimer = 0;
  private lastX = 0;
  private lastZ = 0;
  private dodgeSign = 1;
  private dodgeTimer = 0;

  constructor(team: TeamId, difficulty: AiDifficulty) {
    this.team = team;
    this.difficulty = difficulty;
  }

  public computeInput(state: MatchState, dt: number): PlayerInput {
    const input: PlayerInput = {
      moveX: 0,
      moveZ: 0,
      aimDirX: 0,
      aimDirZ: 0,
      collectPressed: false,
      throwPressed: false,
      interactPressed: false,
      jumpPressed: false,
      sprint: false,
    };

    const me = state.players[this.team];
    if (me.eliminated || state.status !== 'playing') {
      return input;
    }

    const cfg = gameConfig.ai[this.difficulty];
    const enemyTeam = getEnemyTeam(this.team);
    const enemy = state.players[enemyTeam];
    const ownLocker = state.lockers[this.team];
    const enemyLocker = state.lockers[enemyTeam];
    const ownDeposit = gameConfig.teams[this.team].hqDeposit;

    this.decisionTimer -= dt;
    this.cachedThrowCooldown -= dt;
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);

    // Track stuck detection to steer smoothly around rocks/pillars
    const moved = distance2D(me.x, me.z, this.lastX, this.lastZ);
    if (moved < 0.08 * dt * 60) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 0.35) {
        this.dodgeSign = -this.dodgeSign;
        this.dodgeTimer = 0.55;
        this.stuckTimer = 0;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt);
    }
    this.lastX = me.x;
    this.lastZ = me.z;

    let targetX = me.x;
    let targetZ = me.z;

    const enemyDistToMyLocker = distance2D(enemy.x, enemy.z, ownLocker.x, ownLocker.z);
    const enemyThreateningHome =
      !enemy.eliminated &&
      (enemy.carryingItem === this.team || enemyDistToMyLocker < cfg.defendRadius);

    // 1. High priority: if carrying stolen item, sprint home to deposit
    if (me.carryingItem !== null) {
      targetX = ownDeposit.x;
      targetZ = ownDeposit.z;
      const distHome = distance2D(me.x, me.z, ownDeposit.x, ownDeposit.z);
      if (distHome <= ownDeposit.radius + 0.35) {
        input.interactPressed = true;
      }
    }
    // 2. Defend own locker if enemy is stealing or close with item
    else if (enemyThreateningHome && me.ammo > 0) {
      targetX = enemy.x;
      targetZ = enemy.z;
    }
    // 3. Collect ammo if low before pushing enemy territory
    else if (me.ammo < cfg.minAmmoBeforeSteal) {
      let bestSrc = null;
      let bestScore = Infinity;
      for (let i = 0; i < state.ammoSources.length; i++) {
        const src = state.ammoSources[i];
        if (src.team !== this.team) continue;
        const d = distance2D(me.x, me.z, src.x, src.z);
        const penalty = src.cooldownTimer > 0 ? src.cooldownTimer * 8 : 0;
        if (d + penalty < bestScore) {
          bestScore = d + penalty;
          bestSrc = src;
        }
      }
      if (bestSrc) {
        targetX = bestSrc.x;
        targetZ = bestSrc.z;
        const distSrc = distance2D(me.x, me.z, bestSrc.x, bestSrc.z);
        if (distSrc <= gameConfig.player.collectRange - 0.3 && bestSrc.cooldownTimer <= 0) {
          input.collectPressed = true;
        }
      }
    }
    // 4. Push enemy locker and steal!
    else {
      targetX = enemyLocker.x;
      targetZ = enemyLocker.z;
      const distLocker = distance2D(me.x, me.z, enemyLocker.x, enemyLocker.z);
      if (distLocker <= gameConfig.player.interactRange - 0.35 && enemyLocker.availableStock > 0) {
        input.interactPressed = true;
      }
    }

    // Also opportunistically grab ammo when passing right beside a ready pile
    if (me.ammo < me.maxAmmo && !input.collectPressed) {
      for (let i = 0; i < state.ammoSources.length; i++) {
        const src = state.ammoSources[i];
        if (src.team !== this.team || src.cooldownTimer > 0) continue;
        if (distance2D(me.x, me.z, src.x, src.z) <= gameConfig.player.collectRange - 0.2) {
          input.collectPressed = true;
          break;
        }
      }
    }

    // Compute desired movement vector with lightweight obstacle whisker avoidance
    const dx = targetX - me.x;
    const dz = targetZ - me.z;
    const distToTarget = Math.hypot(dx, dz);

    if (distToTarget > 0.45) {
      let dirX = dx / distToTarget;
      let dirZ = dz / distToTarget;

      // Look ahead for obstacles and deflect perpendicular
      const probeDist = 2.0;
      const px = me.x + dirX * probeDist;
      const pz = me.z + dirZ * probeDist;
      if (isBlockedByObstacle(px, pz, 0.85) || this.dodgeTimer > 0) {
        const perpX = -dirZ * this.dodgeSign;
        const perpZ = dirX * this.dodgeSign;
        dirX = dirX * 0.45 + perpX * 0.9;
        dirZ = dirZ * 0.45 + perpZ * 0.9;
        const len = Math.hypot(dirX, dirZ) || 1;
        dirX /= len;
        dirZ /= len;
      }

      input.moveX = dirX * cfg.moveScale;
      input.moveZ = dirZ * cfg.moveScale;
    }

    // Opportunistic straight-line attack when enemy is visible & in range
    if (!enemy.eliminated && me.ammo > 0 && me.throwCooldown <= 0) {
      const distEnemy = distance2D(me.x, me.z, enemy.x, enemy.z);
      if (
        distEnemy <= cfg.attackRange &&
        this.cachedThrowCooldown <= 0 &&
        hasClearLineOfSight(me.x, me.z, enemy.x, enemy.z)
      ) {
        this.cachedThrowCooldown = cfg.reactionSeconds + Math.random() * 0.55;
        if (Math.random() <= cfg.throwChance) {
          const baseAngle = Math.atan2(enemy.x - me.x, enemy.z - me.z);
          const jitter = (Math.random() * 2 - 1) * cfg.aimJitterRad;
          const aimAngle = baseAngle + jitter;
          input.aimDirX = Math.sin(aimAngle);
          input.aimDirZ = Math.cos(aimAngle);
          input.throwPressed = true;
        }
      }
    }

    // Slight defensive sway when holding an item near the enemy
    if (this.decisionTimer <= 0 && me.carryingItem !== null) {
      this.decisionTimer = 0.7;
      this.dodgeSign = -this.dodgeSign;
    }

    return input;
  }
}
