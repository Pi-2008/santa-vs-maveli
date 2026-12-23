import gameConfig from '../../config/gameConfig.json';
import type {
  AmmoSourceState,
  ContextPrompt,
  GameEvent,
  LockerState,
  MatchHudSnapshot,
  MatchState,
  PlayerInput,
  PlayerState,
  TeamId,
} from '../types';
import {
  clamp,
  distance2D,
  getEnemyTeam,
  isBlockedByObstacle,
  normalizeAngleDiff,
  resolveArenaCollisions,
} from './arenaLayout';

function createPlayer(team: TeamId, isBot: boolean): PlayerState {
  const teamCfg = gameConfig.teams[team];
  const facingAngle = team === 'santa' ? Math.PI / 2 : -Math.PI / 2;
  return {
    team,
    isBot,
    x: teamCfg.spawn.x,
    y: 0,
    z: teamCfg.spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingAngle,
    ammo: gameConfig.player.startingAmmo,
    maxAmmo: gameConfig.player.maxAmmo,
    carryingItem: null,
    eliminated: false,
    respawnTimer: 0,
    spawnProtectionTimer: 0,
    throwCooldown: 0,
    collectCooldown: 0,
    throwAnimTimer: 0,
    hitAnimTimer: 0,
    respawnAnimTimer: 0,
    score: 0,
    eliminations: 0,
    steals: 0,
    animState: 'idle',
  };
}

function createAmmoSources(): AmmoSourceState[] {
  const sources: AmmoSourceState[] = [];
  (['santa', 'maveli'] as TeamId[]).forEach((team) => {
    gameConfig.teams[team].ammoSources.forEach((src) => {
      sources.push({
        id: src.id,
        team,
        x: src.x,
        z: src.z,
        cooldownTimer: 0,
      });
    });
  });
  return sources;
}

function createLocker(owner: TeamId): LockerState {
  const cfg = gameConfig.teams[owner].locker;
  return {
    owner,
    x: cfg.x,
    z: cfg.z,
    initialStock: cfg.initialStock,
    availableStock: cfg.initialStock,
  };
}

export function createMatchState(humanTeam: TeamId): MatchState {
  return {
    status: 'playing',
    timeRemaining: gameConfig.match.durationSeconds,
    targetScore: gameConfig.match.targetScore,
    winner: null,
    players: {
      santa: createPlayer('santa', humanTeam !== 'santa'),
      maveli: createPlayer('maveli', humanTeam !== 'maveli'),
    },
    projectiles: [],
    ammoSources: createAmmoSources(),
    lockers: {
      santa: createLocker('santa'),
      maveli: createLocker('maveli'),
    },
    banner: {
      id: 1,
      title: 'Match Start',
      subtitle: 'Steal from the rival locker and return to your HQ',
      tone: 'neutral',
      remainingSeconds: gameConfig.match.bannerDurationSeconds,
    },
    nextProjectileId: 1,
    nextBannerId: 2,
    elapsedTime: 0,
  };
}

function pushBanner(
  state: MatchState,
  title: string,
  subtitle: string,
  tone: 'santa' | 'maveli' | 'neutral',
): void {
  state.banner = {
    id: state.nextBannerId++,
    title,
    subtitle,
    tone,
    remainingSeconds: gameConfig.match.bannerDurationSeconds,
  };
}

function findNearestAmmoSource(
  state: MatchState,
  player: PlayerState,
): { source: AmmoSourceState; dist: number } | null {
  let best: AmmoSourceState | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < state.ammoSources.length; i++) {
    const src = state.ammoSources[i];
    if (src.team !== player.team) continue;
    const d = distance2D(player.x, player.z, src.x, src.z);
    if (d < bestDist) {
      bestDist = d;
      best = src;
    }
  }
  return best ? { source: best, dist: bestDist } : null;
}

function updatePlayerActions(
  state: MatchState,
  player: PlayerState,
  input: PlayerInput,
  dt: number,
  events: GameEvent[],
): void {
  if (player.eliminated) {
    player.vx = 0;
    player.vz = 0;
    player.respawnTimer -= dt;
    player.animState = 'hit';
    if (player.respawnTimer <= 0) {
      const respawn = gameConfig.teams[player.team].respawn;
      player.eliminated = false;
      player.x = respawn.x;
      player.z = respawn.z;
      player.vx = 0;
      player.vz = 0;
      player.facingAngle = player.team === 'santa' ? Math.PI / 2 : -Math.PI / 2;
      player.spawnProtectionTimer = gameConfig.match.spawnProtectionSeconds;
      player.respawnAnimTimer = 0.65;
      player.animState = 'respawn';
      events.push({
        type: 'respawn',
        actor: player.team,
        x: player.x,
        z: player.z,
      });
    }
    return;
  }

  // Movement
  const mag = Math.hypot(input.moveX, input.moveZ);
  const moveX = mag > 1 ? input.moveX / mag : input.moveX;
  const moveZ = mag > 1 ? input.moveZ / mag : input.moveZ;
  const speedMultiplier = player.carryingItem ? gameConfig.player.carrySpeedMultiplier : 1;
  const sprintMultiplier = input.sprint ? 1.45 : 1;
  const speed = gameConfig.player.moveSpeed * speedMultiplier * sprintMultiplier;

  player.vx = moveX * speed;
  player.vz = moveZ * speed;

  if (input.jumpPressed && player.y <= 0.001) {
    player.vy = 7.2;
  }
  player.vy -= 20 * dt;
  player.y += player.vy * dt;
  if (player.y <= 0) {
    player.y = 0;
    player.vy = 0;
  }

  const resolved = resolveArenaCollisions(
    player.x + player.vx * dt,
    player.z + player.vz * dt,
    gameConfig.arena.playerRadius,
  );
  player.x = resolved.x;
  player.z = resolved.z;

  // Rotation — explicit aim direction takes priority when firing or commanded by AI
  const aimMag = Math.hypot(input.aimDirX, input.aimDirZ);
  if (aimMag > 0.1) {
    const targetAngle = Math.atan2(input.aimDirX, input.aimDirZ);
    const diff = normalizeAngleDiff(targetAngle, player.facingAngle);
    player.facingAngle += diff * Math.min(1, gameConfig.player.rotationSpeed * 1.4 * dt);
  } else if (mag > 0.1) {
    const targetAngle = Math.atan2(moveX, moveZ);
    const diff = normalizeAngleDiff(targetAngle, player.facingAngle);
    player.facingAngle += diff * Math.min(1, gameConfig.player.rotationSpeed * dt);
  }

  // Collect ammo
  if (input.collectPressed && player.collectCooldown <= 0 && player.ammo < player.maxAmmo) {
    const nearest = findNearestAmmoSource(state, player);
    if (
      nearest &&
      nearest.dist <= gameConfig.player.collectRange &&
      nearest.source.cooldownTimer <= 0
    ) {
      player.ammo = Math.min(player.maxAmmo, player.ammo + gameConfig.ammoSource.refillAmount);
      player.collectCooldown = gameConfig.player.collectCooldownSeconds;
      nearest.source.cooldownTimer = gameConfig.ammoSource.cooldownSeconds;
      events.push({
        type: 'collect',
        actor: player.team,
        x: nearest.source.x,
        z: nearest.source.z,
      });
    }
  }

  // Interact: Steal from enemy locker OR Deposit at own HQ
  if (input.interactPressed) {
    const enemyTeam = getEnemyTeam(player.team);
    const enemyLocker = state.lockers[enemyTeam];
    const ownDeposit = gameConfig.teams[player.team].hqDeposit;

    if (player.carryingItem === enemyTeam) {
      const distHome = distance2D(player.x, player.z, ownDeposit.x, ownDeposit.z);
      if (distHome <= ownDeposit.radius + 0.5) {
        // Deposit stolen item for +1 point
        player.carryingItem = null;
        player.score += 1;
        // Return the item stock cleanly to its origin locker after scoring so match stays active
        enemyLocker.availableStock = Math.min(
          enemyLocker.initialStock,
          enemyLocker.availableStock + 1,
        );
        const actorName = gameConfig.teams[player.team].shortName;
        const itemName = gameConfig.teams[enemyTeam].itemName;
        pushBanner(
          state,
          `${actorName} Scored!`,
          `${actorName} deposited a ${itemName} (+1 pt)`,
          player.team,
        );
        events.push({
          type: 'deposit',
          actor: player.team,
          target: enemyTeam,
          x: ownDeposit.x,
          z: ownDeposit.z,
        });
      }
    } else if (player.carryingItem === null) {
      const distLocker = distance2D(player.x, player.z, enemyLocker.x, enemyLocker.z);
      if (distLocker <= gameConfig.player.interactRange && enemyLocker.availableStock > 0) {
        player.carryingItem = enemyTeam;
        player.steals += 1;
        enemyLocker.availableStock -= 1;
        const actorName = gameConfig.teams[player.team].shortName;
        const itemName = gameConfig.teams[enemyTeam].itemName;
        pushBanner(
          state,
          `${actorName} Stole a ${itemName}!`,
          `Return it to ${actorName} HQ to score`,
          player.team,
        );
        events.push({
          type: 'steal',
          actor: player.team,
          target: enemyTeam,
          x: enemyLocker.x,
          z: enemyLocker.z,
        });
      }
    }
  }

  // Throw straight-line projectile
  if (input.throwPressed && player.throwCooldown <= 0 && player.ammo > 0) {
    let dirX = aimMag > 0.1 ? input.aimDirX / aimMag : Math.sin(player.facingAngle);
    let dirZ = aimMag > 0.1 ? input.aimDirZ / aimMag : Math.cos(player.facingAngle);
    const len = Math.hypot(dirX, dirZ) || 1;
    dirX /= len;
    dirZ /= len;

    player.facingAngle = Math.atan2(dirX, dirZ);
    player.ammo -= 1;
    player.throwCooldown = gameConfig.player.throwCooldownSeconds;
    player.throwAnimTimer = 0.28;

    state.projectiles.push({
      id: state.nextProjectileId++,
      owner: player.team,
      x: player.x + dirX * 0.9,
      y: gameConfig.projectile.height,
      z: player.z + dirZ * 0.9,
      dirX,
      dirZ,
      speed: gameConfig.projectile.speed,
      distanceTraveled: 0,
      maxRange: gameConfig.projectile.maxRange,
    });

    events.push({
      type: 'throw',
      actor: player.team,
      x: player.x,
      z: player.z,
    });
  }

  // Derive clean animation state for renderer & Unity animator parity
  if (player.hitAnimTimer > 0) {
    player.animState = 'hit';
  } else if (player.respawnAnimTimer > 0) {
    player.animState = 'respawn';
  } else if (player.throwAnimTimer > 0) {
    player.animState = 'throwing';
  } else if (player.carryingItem !== null) {
    player.animState = 'carrying';
  } else if (Math.hypot(player.vx, player.vz) > 0.6) {
    player.animState = 'running';
  } else {
    player.animState = 'idle';
  }
}

function updateProjectiles(state: MatchState, dt: number, events: GameEvent[]): void {
  const remaining = [];
  for (let i = 0; i < state.projectiles.length; i++) {
    const p = state.projectiles[i];
    const step = p.speed * dt;
    p.x += p.dirX * step;
    p.z += p.dirZ * step;
    p.distanceTraveled += step;

    if (p.distanceTraveled >= p.maxRange) {
      continue;
    }

    if (isBlockedByObstacle(p.x, p.z, gameConfig.projectile.radius)) {
      events.push({ type: 'hit', actor: p.owner, x: p.x, z: p.z, message: 'obstacle' });
      continue;
    }

    const enemyTeam = getEnemyTeam(p.owner);
    const target = state.players[enemyTeam];

    if (
      !target.eliminated &&
      target.spawnProtectionTimer <= 0 &&
      distance2D(p.x, p.z, target.x, target.z) <= gameConfig.projectile.hitRadius
    ) {
      // One-hit elimination!
      const attacker = state.players[p.owner];
      attacker.eliminations += 1;

      const hitX = target.x;
      const hitZ = target.z;
      const carriedItem = target.carryingItem;

      target.eliminated = true;
      target.respawnTimer = gameConfig.match.respawnDelaySeconds;
      target.hitAnimTimer = 0.5;
      target.ammo = 0; // Clear carried ammunition on elimination
      target.vx = 0;
      target.vz = 0;

      // Critical rule: Stolen item NEVER drops on the ground — immediately returns to its original locker
      if (carriedItem !== null) {
        const originLocker = state.lockers[carriedItem];
        originLocker.availableStock = Math.min(
          originLocker.initialStock,
          originLocker.availableStock + 1,
        );
        target.carryingItem = null;
        const itemName = gameConfig.teams[carriedItem].itemName;
        pushBanner(
          state,
          `${gameConfig.teams[p.owner].shortName} Hit!`,
          `${itemName} returned straight to locker`,
          p.owner,
        );
        events.push({
          type: 'item-return',
          actor: p.owner,
          target: carriedItem,
          x: originLocker.x,
          z: originLocker.z,
        });
      } else {
        pushBanner(
          state,
          `${gameConfig.teams[target.team].shortName} Eliminated`,
          `Respawning at arena center`,
          p.owner,
        );
      }

      events.push({
        type: 'hit',
        actor: p.owner,
        target: target.team,
        x: hitX,
        z: hitZ,
        message: 'player',
      });
      continue;
    }

    remaining.push(p);
  }
  state.projectiles = remaining;
}

export function stepMatch(
  state: MatchState,
  inputs: Record<TeamId, PlayerInput>,
  dtRaw: number,
): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.status !== 'playing') return events;

  const dt = Math.min(dtRaw, 0.05);
  state.elapsedTime += dt;
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);

  if (state.banner) {
    state.banner.remainingSeconds -= dt;
    if (state.banner.remainingSeconds <= 0) {
      state.banner = null;
    }
  }

  // Tick cooldowns
  for (let i = 0; i < state.ammoSources.length; i++) {
    state.ammoSources[i].cooldownTimer = Math.max(0, state.ammoSources[i].cooldownTimer - dt);
  }

  (['santa', 'maveli'] as TeamId[]).forEach((team) => {
    const p = state.players[team];
    p.throwCooldown = Math.max(0, p.throwCooldown - dt);
    p.collectCooldown = Math.max(0, p.collectCooldown - dt);
    p.spawnProtectionTimer = Math.max(0, p.spawnProtectionTimer - dt);
    p.throwAnimTimer = Math.max(0, p.throwAnimTimer - dt);
    p.hitAnimTimer = Math.max(0, p.hitAnimTimer - dt);
    p.respawnAnimTimer = Math.max(0, p.respawnAnimTimer - dt);
  });

  // Step players using identical input contracts
  updatePlayerActions(state, state.players.santa, inputs.santa, dt, events);
  updatePlayerActions(state, state.players.maveli, inputs.maveli, dt, events);

  // Step straight-line projectiles
  updateProjectiles(state, dt, events);

  // Check win conditions
  const santaScore = state.players.santa.score;
  const maveliScore = state.players.maveli.score;
  if (santaScore >= state.targetScore || maveliScore >= state.targetScore || state.timeRemaining <= 0) {
    state.status = 'ended';
    if (santaScore > maveliScore) state.winner = 'santa';
    else if (maveliScore > santaScore) state.winner = 'maveli';
    else state.winner = 'draw';

    events.push({
      type: 'match-end',
      actor: state.winner === 'draw' ? undefined : state.winner,
    });
  }

  return events;
}

export function getContextPrompt(state: MatchState, team: TeamId): ContextPrompt {
  const player = state.players[team];
  if (player.eliminated) {
    return { action: null, label: '', keyHint: '', ready: false, cooldownRatio: 0 };
  }

  const enemyTeam = getEnemyTeam(team);
  const ownDeposit = gameConfig.teams[team].hqDeposit;
  const enemyLocker = state.lockers[enemyTeam];

  if (player.carryingItem === enemyTeam) {
    const distHome = distance2D(player.x, player.z, ownDeposit.x, ownDeposit.z);
    if (distHome <= ownDeposit.radius + 0.7) {
      return {
        action: 'deposit',
        label: `Deposit ${gameConfig.teams[enemyTeam].itemName}`,
        keyHint: 'F',
        ready: true,
        cooldownRatio: 0,
      };
    }
  } else if (player.carryingItem === null) {
    const distLocker = distance2D(player.x, player.z, enemyLocker.x, enemyLocker.z);
    if (distLocker <= gameConfig.player.interactRange + 0.4 && enemyLocker.availableStock > 0) {
      return {
        action: 'steal',
        label: `Steal ${gameConfig.teams[enemyTeam].itemName}`,
        keyHint: 'F',
        ready: true,
        cooldownRatio: 0,
      };
    }
  }

  const nearestAmmo = findNearestAmmoSource(state, player);
  if (nearestAmmo && nearestAmmo.dist <= gameConfig.player.collectRange + 0.3) {
    const isFull = player.ammo >= player.maxAmmo;
    const ratio = clamp(
      nearestAmmo.source.cooldownTimer / gameConfig.ammoSource.cooldownSeconds,
      0,
      1,
    );
    return {
      action: 'collect',
      label: isFull
        ? `${gameConfig.teams[team].ammoNamePlural} Full`
        : `Collect ${gameConfig.teams[team].ammoName}`,
      keyHint: 'E',
      ready: !isFull && nearestAmmo.source.cooldownTimer <= 0,
      cooldownRatio: ratio,
    };
  }

  return { action: null, label: '', keyHint: '', ready: false, cooldownRatio: 0 };
}

export function buildHudSnapshot(state: MatchState, humanTeam: TeamId): MatchHudSnapshot {
  const human = state.players[humanTeam];
  const prompt = getContextPrompt(state, humanTeam);
  return {
    status: state.status,
    timeRemaining: state.timeRemaining,
    targetScore: state.targetScore,
    winner: state.winner,
    humanTeam,
    santaScore: state.players.santa.score,
    maveliScore: state.players.maveli.score,
    santaCarrying: state.players.santa.carryingItem !== null,
    maveliCarrying: state.players.maveli.carryingItem !== null,
    santaStock: state.lockers.santa.availableStock,
    maveliStock: state.lockers.maveli.availableStock,
    humanAmmo: human.ammo,
    humanMaxAmmo: human.maxAmmo,
    humanEliminated: human.eliminated,
    humanRespawnTimer: human.respawnTimer,
    humanCarrying: human.carryingItem !== null,
    canCollect: prompt.action === 'collect' && prompt.ready,
    canThrow: !human.eliminated && human.ammo > 0 && human.throwCooldown <= 0,
    canInteract: (prompt.action === 'steal' || prompt.action === 'deposit') && prompt.ready,
    prompt,
    banner: state.banner ? { ...state.banner } : null,
    stats: {
      santaEliminations: state.players.santa.eliminations,
      maveliEliminations: state.players.maveli.eliminations,
      santaSteals: state.players.santa.steals,
      maveliSteals: state.players.maveli.steals,
    },
  };
}
