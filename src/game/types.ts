export type TeamId = 'santa' | 'maveli';

export type ScreenId =
  | 'menu'
  | 'character-select'
  | 'intro-video'
  | 'mode-select'
  | 'match'
  | 'results'
  | 'unity-prep';

export type AiDifficulty = 'casual' | 'competitive' | 'champion';

export type AnimState =
  | 'idle'
  | 'running'
  | 'throwing'
  | 'carrying'
  | 'hit'
  | 'respawn';

export interface Vec2 {
  x: number;
  z: number;
}

export interface BoxObstacle {
  id: string;
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  height: number;
}

/**
 * Abstract input frame shared identically by the human player and the AI bot.
 * Designed so online networking in Phase 3 can serialize this exact struct.
 */
export interface PlayerInput {
  moveX: number; // -1..1 world X after camera-relative conversion
  moveZ: number; // -1..1 world Z after camera-relative conversion
  aimDirX: number; // optional explicit facing/throw X (0 if using movement facing)
  aimDirZ: number; // optional explicit facing/throw Z (0 if using movement facing)
  collectPressed: boolean;
  throwPressed: boolean;
  interactPressed: boolean;
  jumpPressed: boolean;
  sprint: boolean;
}

export interface PlayerState {
  team: TeamId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingAngle: number; // radians; 0 points +Z, Math.PI/2 points +X
  ammo: number;
  maxAmmo: number;
  carryingItem: TeamId | null; // team ID of the stolen item (e.g. Santa carries 'maveli' banana)
  eliminated: boolean;
  respawnTimer: number;
  spawnProtectionTimer: number;
  throwCooldown: number;
  collectCooldown: number;
  throwAnimTimer: number;
  hitAnimTimer: number;
  respawnAnimTimer: number;
  score: number;
  eliminations: number;
  steals: number;
  animState: AnimState;
}

export interface ProjectileState {
  id: number;
  owner: TeamId;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  distanceTraveled: number;
  maxRange: number;
}

export interface AmmoSourceState {
  id: string;
  team: TeamId;
  x: number;
  z: number;
  cooldownTimer: number;
}

export interface LockerState {
  owner: TeamId;
  x: number;
  z: number;
  initialStock: number;
  availableStock: number;
}

export type GameEventType =
  | 'collect'
  | 'throw'
  | 'hit'
  | 'respawn'
  | 'steal'
  | 'item-return'
  | 'deposit'
  | 'match-end';

export interface GameEvent {
  type: GameEventType;
  actor?: TeamId;
  target?: TeamId;
  x?: number;
  z?: number;
  message?: string;
}

export interface ContextPrompt {
  action: 'collect' | 'steal' | 'deposit' | null;
  label: string;
  keyHint: string;
  ready: boolean;
  cooldownRatio: number; // 0 ready, 1 cooling down
}

export interface MatchBanner {
  id: number;
  title: string;
  subtitle: string;
  tone: 'santa' | 'maveli' | 'neutral';
  remainingSeconds: number;
}

export interface MatchState {
  status: 'playing' | 'ended';
  timeRemaining: number;
  targetScore: number;
  winner: TeamId | 'draw' | null;
  players: Record<TeamId, PlayerState>;
  projectiles: ProjectileState[];
  ammoSources: AmmoSourceState[];
  lockers: Record<TeamId, LockerState>;
  banner: MatchBanner | null;
  nextProjectileId: number;
  nextBannerId: number;
  elapsedTime: number;
}

export interface MatchHudSnapshot {
  status: 'playing' | 'ended';
  timeRemaining: number;
  targetScore: number;
  winner: TeamId | 'draw' | null;
  humanTeam: TeamId;
  santaScore: number;
  maveliScore: number;
  santaCarrying: boolean;
  maveliCarrying: boolean;
  santaStock: number;
  maveliStock: number;
  humanAmmo: number;
  humanMaxAmmo: number;
  humanEliminated: boolean;
  humanRespawnTimer: number;
  humanCarrying: boolean;
  canCollect: boolean;
  canThrow: boolean;
  canInteract: boolean;
  prompt: ContextPrompt;
  banner: MatchBanner | null;
  stats: {
    santaEliminations: number;
    maveliEliminations: number;
    santaSteals: number;
    maveliSteals: number;
  };
}
