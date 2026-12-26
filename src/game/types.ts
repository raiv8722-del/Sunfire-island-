export type GameState =
  | 'TITLE_MENU'
  | 'DROP_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type GameMode = 'classic' | 'blitz';

export type HeroId = 'kira' | 'rico' | 'zara';

export interface HeroDefinition {
  id: HeroId;
  name: string;
  role: string;
  skillName: string;
  skillShort: string;
  skillCooldown: number;
  portraitUrl: string;
  jacketColor: string;
  accentColor: string;
  headwearColor: string;
  visorColor: string;
  armorTrim: string;
  skinTone: string;
  hairColor: string;
  backpackColor: string;
  maxHp: number;
  moveSpeed: number;
}

export type WeaponId = 'ar' | 'smg' | 'shotgun' | 'sniper';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  damage: number;
  fireRate: number; // shots per second
  bulletSpeed: number;
  spread: number; // radians
  pellets: number;
  magSize: number;
  reloadTime: number; // seconds
  range: number;
  tracerColor: string;
  recoilKick: number;
  critChance: number;
  movePenalty: number; // multiplier while firing
  length: number;
  bodyColor: string;
}

export interface WeaponSlot {
  id: WeaponId;
  rarity: Rarity;
  magAmmo: number;
  reserveAmmo: number;
}

export interface Landmark {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  color: string;
}

export type ObstacleKind =
  | 'palm'
  | 'jungle_tree'
  | 'sakura_tree'
  | 'mango_tree'
  | 'rock'
  | 'ruin_pillar'
  | 'ruin_wall'
  | 'hut'
  | 'stall'
  | 'fountain'
  | 'crate'
  | 'statue'
  | 'tower'
  | 'car'
  | 'bus'
  | 'container'
  | 'kiosk';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  radius: number; // circle collision radius (0 if rect)
  w?: number; // rect collision width
  h?: number; // rect collision height
  angle?: number;
  color: string;
  accent: string;
  blocksBullets: boolean;
  canopyRadius?: number;
  swayOffset?: number;
  hp?: number;
  maxHp?: number;
}

export interface GlooWall {
  id: number;
  ownerId: number;
  x: number;
  y: number;
  angle: number;
  width: number;
  hp: number;
  maxHp: number;
  life: number;
  color: string;
  createdAt: number;
}

export interface JumpPad {
  id: number;
  x: number;
  y: number;
  radius: number;
  angle: number;
  power: number;
  cooldownByEntity: Record<number, number>;
}

export interface SunShrine {
  id: number;
  name: string;
  x: number;
  y: number;
  radius: number;
  progress: number; // 0..1
  claimed: boolean;
  claimedBy?: string;
  glowPhase: number;
}

export type LootKind =
  | 'weapon'
  | 'ammo'
  | 'medkit'
  | 'gloo'
  | 'vest'
  | 'coin';

export interface LootItem {
  id: number;
  kind: LootKind;
  x: number;
  y: number;
  weaponId?: WeaponId;
  rarity?: Rarity;
  amount: number;
  bobPhase: number;
  fromAirdrop?: boolean;
}

export interface Airdrop {
  id: number;
  x: number;
  y: number;
  altitude: number; // starts high, drops to 0
  landed: boolean;
  opened: boolean;
  openProgress: number;
  flarePhase: number;
}

export interface Survivor {
  id: number;
  name: string;
  isPlayer: boolean;
  heroId: HeroId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  kills: number;
  damageDealt: number;
  weapons: WeaponSlot[];
  activeSlot: number;
  reloading: boolean;
  reloadTimer: number;
  reloadDuration: number;
  fireCooldown: number;
  medkits: number;
  glooWalls: number;
  healTimer: number;
  healDuration: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  speedBoostTimer: number;
  hitFlash: number;
  muzzleFlash: number;
  walkPhase: number;
  // Parachute drop state
  dropping: boolean;
  altitude: number; // 0 = landed, 1 = high sky
  dropTargetX: number;
  dropTargetY: number;
  parachuteColor: string;
  // Outfit colors (distinct for modern artificial bots)
  jacketColor: string;
  accentColor: string;
  headwearColor: string;
  visorColor?: string;
  armorTrim?: string;
  skinTone: string;
  hairColor: string;
  backpackColor: string;
  // AI fields
  aiState?: 'loot' | 'roam' | 'engage' | 'zone' | 'shrine';
  aiPersonality?: 'rusher' | 'scout' | 'sniper' | 'balanced';
  aiTimer?: number;
  aiTargetX?: number;
  aiTargetY?: number;
  aiTargetEnemyId?: number | null;
  aiStrafeDir?: number;
  aiBurstTimer?: number;
  aiGlooCooldown?: number;
  launchVx: number;
  launchVy: number;
  launchTimer: number;
}

export interface Projectile {
  id: number;
  ownerId: number;
  ownerName: string;
  weaponId: WeaponId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  critChance: number;
  isSniper: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  gravity?: number;
  ring?: boolean;
  rotation?: number;
  vRot?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
  kind: 'petal' | 'leaf' | 'spark';
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  isPlayerInvolved: boolean;
  timestamp: number;
}

export interface SafeZone {
  phase: number;
  cx: number;
  cy: number;
  radius: number;
  targetCx: number;
  targetCy: number;
  targetRadius: number;
  startCx: number;
  startCy: number;
  startRadius: number;
  state: 'waiting' | 'shrinking';
  timer: number;
  duration: number;
  damagePerSec: number;
}

export interface PlaneFlyover {
  x: number;
  y: number;
  angle: number;
  speed: number;
  dropAtX: number;
  dropAtY: number;
  dropped: boolean;
}

export interface Bridge {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
}

export interface WaterPool {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
}

export interface WorldData {
  size: number;
  islandCenterX: number;
  islandCenterY: number;
  islandPoints: Array<{ x: number; y: number }>;
  beachPoints: Array<{ x: number; y: number }>;
  waterPools: WaterPool[];
  bridges: Bridge[];
  landmarks: Landmark[];
  obstacles: Obstacle[];
  shrines: SunShrine[];
  jumpPads: JumpPad[];
  loot: LootItem[];
  decorFlowers: Array<{ x: number; y: number; color: string; r: number }>;
  decorPaths: Array<Array<{ x: number; y: number }>>;
}

export interface HudSnapshot {
  gameState: GameState;
  mode: GameMode;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  aliveCount: number;
  totalCount: number;
  kills: number;
  damageDealt: number;
  shrinesClaimed: number;
  totalShrines: number;
  coinsThisMatch: number;
  placement: number;
  survivalTime: number;
  weapons: WeaponSlot[];
  activeSlot: number;
  reloading: boolean;
  reloadProgress: number;
  medkits: number;
  glooWalls: number;
  healing: boolean;
  healProgress: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillName: string;
  zonePhase: number;
  zoneState: 'waiting' | 'shrinking';
  zoneTimer: number;
  outsideZone: boolean;
  dropping: boolean;
  altitude: number;
  killFeed: KillFeedEntry[];
  nearbyPrompt: string | null;
  muted: boolean;
  zoneWarningBanner: string | null;
  activeWeaponName: string;
  activeWeaponRarity: Rarity;
  activeLandmark: string;
  hitMarkerTimer: number;
}

export interface PlayerProgress {
  wins: number;
  matches: number;
  totalKills: number;
  bestKills: number;
  bestPlacement: number;
  shrinesUnlocked: number;
  coins: number;
  bestScore: number;
}

export const WORLD_SIZE = 3200;

export const RARITY_MULT: Record<Rarity, number> = {
  common: 1.0,
  rare: 1.15,
  epic: 1.32,
  legendary: 1.52,
};

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#94a3b8',
  rare: '#0ea5e9',
  epic: '#a855f7',
  legendary: '#f59e0b',
};

export const HEROES: Record<HeroId, HeroDefinition> = {
  kira: {
    id: 'kira',
    name: 'Kira',
    role: 'Exo Striker',
    skillName: 'Dash Surge',
    skillShort: 'Jet burst dash + shield charge',
    skillCooldown: 7,
    portraitUrl: '/src/assets/images/modern_kira_exo_1798264204276.jpg',
    jacketColor: '#f8fafc',
    accentColor: '#f97316',
    headwearColor: '#e2e8f0',
    visorColor: '#22d3ee',
    armorTrim: '#fb923c',
    skinTone: '#d99a74',
    hairColor: '#e2e8f0',
    backpackColor: '#334155',
    maxHp: 115,
    moveSpeed: 256,
  },
  rico: {
    id: 'rico',
    name: 'Rico',
    role: 'Cyber Titan',
    skillName: 'Vital Pulse',
    skillShort: 'Instant +42 HP & overdrive boost',
    skillCooldown: 12,
    portraitUrl: '/src/assets/images/modern_rico_exo_1798264204545.jpg',
    jacketColor: '#2563eb',
    accentColor: '#f59e0b',
    headwearColor: '#1e3a8a',
    visorColor: '#fbbf24',
    armorTrim: '#38bdf8',
    skinTone: '#e6b292',
    hairColor: '#1e293b',
    backpackColor: '#1e293b',
    maxHp: 125,
    moveSpeed: 244,
  },
  zara: {
    id: 'zara',
    name: 'Zara',
    role: 'Mecha Ranger',
    skillName: 'Gloo Fortress',
    skillShort: 'Deploys twin holo barrier walls',
    skillCooldown: 11,
    portraitUrl: '/src/assets/images/modern_zara_exo_1798264204721.jpg',
    jacketColor: '#eab308',
    accentColor: '#0d9488',
    headwearColor: '#134e4a',
    visorColor: '#2dd4bf',
    armorTrim: '#fde047',
    skinTone: '#b0724d',
    hairColor: '#1c1917',
    backpackColor: '#0f172a',
    maxHp: 120,
    moveSpeed: 248,
  },
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  ar: {
    id: 'ar',
    name: 'Solar AR',
    shortName: 'AR',
    damage: 21,
    fireRate: 6.8,
    bulletSpeed: 1080,
    spread: 0.055,
    pellets: 1,
    magSize: 28,
    reloadTime: 1.55,
    range: 720,
    tracerColor: '#fef08a',
    recoilKick: 2.2,
    critChance: 0.16,
    movePenalty: 0.92,
    length: 26,
    bodyColor: '#f59e0b',
  },
  smg: {
    id: 'smg',
    name: 'Breeze SMG',
    shortName: 'SMG',
    damage: 14,
    fireRate: 11.2,
    bulletSpeed: 960,
    spread: 0.1,
    pellets: 1,
    magSize: 34,
    reloadTime: 1.25,
    range: 520,
    tracerColor: '#67e8f9',
    recoilKick: 1.4,
    critChance: 0.14,
    movePenalty: 0.98,
    length: 20,
    bodyColor: '#06b6d4',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Coral SG',
    shortName: 'SG',
    damage: 15,
    fireRate: 1.45,
    bulletSpeed: 880,
    spread: 0.24,
    pellets: 6,
    magSize: 6,
    reloadTime: 1.65,
    range: 340,
    tracerColor: '#fdba74',
    recoilKick: 6.5,
    critChance: 0.2,
    movePenalty: 0.95,
    length: 24,
    bodyColor: '#f97316',
  },
  sniper: {
    id: 'sniper',
    name: 'Apex SR',
    shortName: 'SR',
    damage: 76,
    fireRate: 0.95,
    bulletSpeed: 1620,
    spread: 0.008,
    pellets: 1,
    magSize: 5,
    reloadTime: 1.9,
    range: 1120,
    tracerColor: '#f0abfc',
    recoilKick: 7.5,
    critChance: 0.34,
    movePenalty: 0.85,
    length: 34,
    bodyColor: '#c026d3',
  },
};
