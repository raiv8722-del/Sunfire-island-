import { GameRenderer } from './renderer';
import { sound } from './sound';
import { saveMatchProgress } from './storage';
import {
  Airdrop,
  AmbientMote,
  FloatingText,
  GameMode,
  GameState,
  GlooWall,
  HEROES,
  HeroId,
  HudSnapshot,
  KillFeedEntry,
  Landmark,
  LootItem,
  Obstacle,
  Particle,
  PlaneFlyover,
  Projectile,
  RARITY_MULT,
  Rarity,
  SafeZone,
  Survivor,
  WEAPONS,
  WORLD_SIZE,
  WeaponId,
  WeaponSlot,
  WorldData,
} from './types';
import { generateWorld, pointInPolygon } from './world';

const BOT_NAMES = [
  'Luna', 'Kai', 'Milo', 'Sora', 'Taro',
  'Nova', 'Finn', 'Maya', 'Leo', 'Asha',
  'Zed', 'Iris', 'Niko', 'Ruby', 'Cole',
];

const BOT_OUTFITS = [
  { jacket: '#ef4444', accent: '#fde047', head: '#7f1d1d', visor: '#fde047', trim: '#fb7185', skin: '#e6b292', hair: '#292524', pack: '#1e293b' },
  { jacket: '#8b5cf6', accent: '#67e8f9', head: '#4c1d95', visor: '#22d3ee', trim: '#c084fc', skin: '#d99a74', hair: '#1e1b4b', pack: '#0f172a' },
  { jacket: '#10b981', accent: '#fef08a', head: '#064e3b', visor: '#6ee7b7', trim: '#facc15', skin: '#b0724d', hair: '#1c1917', pack: '#1e293b' },
  { jacket: '#ec4899', accent: '#ffffff', head: '#831843', visor: '#f472b6', trim: '#ffffff', skin: '#f1c2a2', hair: '#451a03', pack: '#0f172a' },
  { jacket: '#0ea5e9', accent: '#fb923c', head: '#0c4a6e', visor: '#38bdf8', trim: '#fb923c', skin: '#c6865e', hair: '#27272a', pack: '#1e293b' },
  { jacket: '#f59e0b', accent: '#10b981', head: '#78350f', visor: '#fef08a', trim: '#34d399', skin: '#e8b99a', hair: '#713f12', pack: '#0f172a' },
  { jacket: '#14b8a6', accent: '#fde047', head: '#134e4a', visor: '#2dd4bf', trim: '#fde047', skin: '#9d6241', hair: '#09090b', pack: '#1e293b' },
  { jacket: '#fb7185', accent: '#fef3c7', head: '#881337', visor: '#fda4af', trim: '#e0f2fe', skin: '#ecc3a6', hair: '#57534e', pack: '#0f172a' },
];

const PARACHUTE_COLORS = [
  '#f97316', '#06b6d4', '#ec4899', '#eab308', '#10b981', '#8b5cf6', '#f43f5e', '#3b82f6',
];

const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
};

function makeWeaponSlot(id: WeaponId, rarity: Rarity): WeaponSlot {
  const def = WEAPONS[id];
  return {
    id,
    rarity,
    magAmmo: def.magSize,
    reserveAmmo: id === 'sniper' ? 20 : id === 'shotgun' ? 24 : 96,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function circleRectResolve(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { x: number; y: number; hit: boolean } {
  const halfW = rw / 2;
  const halfH = rh / 2;
  const closestX = clamp(cx, rx - halfW, rx + halfW);
  const closestY = clamp(cy, ry - halfH, ry + halfH);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= r * r) return { x: cx, y: cy, hit: false };
  const dist = Math.sqrt(distSq);
  if (dist > 0.0001) {
    const push = r - dist;
    return { x: cx + (dx / dist) * push, y: cy + (dy / dist) * push, hit: true };
  }
  const overlapX = halfW + r - Math.abs(cx - rx);
  const overlapY = halfH + r - Math.abs(cy - ry);
  if (overlapX < overlapY) {
    return { x: cx + (cx < rx ? -overlapX : overlapX), y: cy, hit: true };
  }
  return { x: cx, y: cy + (cy < ry ? -overlapY : overlapY), hit: true };
}

function pointHitsRect(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  return Math.abs(px - rx) <= rw / 2 && Math.abs(py - ry) <= rh / 2;
}

export class SunfireEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private renderer = new GameRenderer();
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private hudTimer = 0;
  private hitstopTimer = 0;

  private gameState: GameState = 'TITLE_MENU';
  private mode: GameMode = 'classic';
  private heroId: HeroId = 'kira';

  private world: WorldData;
  private survivors: Survivor[] = [];
  private player: Survivor | null = null;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambientMotes: AmbientMote[] = [];
  private glooWalls: GlooWall[] = [];
  private airdrops: Airdrop[] = [];
  private plane: PlaneFlyover | null = null;
  private killFeed: KillFeedEntry[] = [];
  private safeZone: SafeZone;

  private cameraX = WORLD_SIZE / 2;
  private cameraY = WORLD_SIZE / 2;
  private zoom = 1;
  private shakeMag = 0;
  private damageFlash = 0;
  private hitMarkerTimer = 0;
  private hitMarkerCrit = false;

  private survivalTime = 0;
  private shrinesClaimedByPlayer = 0;
  private coinsThisMatch = 0;
  private placement = 16;
  private nextAirdropTimer = 24;
  private zoneWarningBanner: string | null = null;
  private zoneBannerTimer = 0;
  private nextEntityId = 100;
  private matchProgressSaved = false;

  // Input state
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseWorldX = WORLD_SIZE / 2;
  private mouseWorldY = WORLD_SIZE / 2;
  private mouseDown = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAimX = 0;
  private touchAimY = 0;
  private touchFiring = false;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    this.world = generateWorld(Date.now());
    this.safeZone = this.createInitialZone('classic');
    this.initAmbientMotes();
    this.handleResize();
    this.bindEvents();
    this.pushHud();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public getWorld(): WorldData {
    return this.world;
  }

  public getLandmarks(): Landmark[] {
    return this.world.landmarks;
  }

  public setHero(heroId: HeroId): void {
    this.heroId = heroId;
    sound.click();
    this.pushHud();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    sound.click();
    this.pushHud();
  }

  public openDropSelect(): void {
    sound.unlock();
    sound.click();
    this.world = generateWorld(Date.now());
    this.renderer.ensureTerrainCache(this.world);
    this.safeZone = this.createInitialZone(this.mode);
    this.gameState = 'DROP_SELECT';
    this.pushHud();
  }

  public backToTitle(): void {
    sound.click();
    this.gameState = 'TITLE_MENU';
    this.mouseDown = false;
    this.touchFiring = false;
    this.keys.clear();
    this.pushHud();
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.mouseDown = false;
      this.touchFiring = false;
      this.pushHud();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastTs = performance.now();
      this.pushHud();
    }
  }

  public toggleMute(): void {
    sound.unlock();
    sound.toggleMute();
    this.pushHud();
  }

  public setTouchMove(dx: number, dy: number): void {
    this.touchMoveX = clamp(dx, -1, 1);
    this.touchMoveY = clamp(dy, -1, 1);
  }

  public setTouchAim(dx: number, dy: number, firing: boolean): void {
    this.touchAimX = dx;
    this.touchAimY = dy;
    this.touchFiring = firing;
  }

  public startMatch(dropX?: number, dropY?: number): void {
    sound.unlock();
    sound.dash();

    // Regenerate fresh world only if returning from finished match
    if (this.gameState === 'VICTORY' || this.gameState === 'GAME_OVER') {
      this.world = generateWorld(Date.now());
      this.renderer.ensureTerrainCache(this.world);
    }

    this.survivors = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.glooWalls = [];
    this.airdrops = [];
    this.killFeed = [];
    this.plane = null;
    this.initAmbientMotes();

    this.survivalTime = 0;
    this.shrinesClaimedByPlayer = 0;
    this.coinsThisMatch = 0;
    this.shakeMag = 0;
    this.damageFlash = 0;
    this.hitMarkerTimer = 0;
    this.matchProgressSaved = false;
    this.zoneWarningBanner = null;
    this.zoneBannerTimer = 0;
    this.nextAirdropTimer = this.mode === 'blitz' ? 14 : 24;

    this.safeZone = this.createInitialZone(this.mode);
    const totalCount = this.mode === 'blitz' ? 12 : 16;
    this.placement = totalCount;

    // Determine player drop target
    const targetX = dropX ?? this.world.islandCenterX + (Math.random() - 0.5) * 180;
    const targetY = dropY ?? this.world.islandCenterY + (Math.random() - 0.5) * 180;
    const hero = HEROES[this.heroId];

    const player: Survivor = {
      id: 1,
      name: hero.name,
      isPlayer: true,
      heroId: this.heroId,
      x: targetX + (Math.random() - 0.5) * 60,
      y: targetY + (Math.random() - 0.5) * 60,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 23,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      shield: 35,
      maxShield: 100,
      alive: true,
      kills: 0,
      damageDealt: 0,
      weapons: [makeWeaponSlot('ar', 'common'), makeWeaponSlot('shotgun', 'common')],
      activeSlot: 0,
      reloading: false,
      reloadTimer: 0,
      reloadDuration: 1.5,
      fireCooldown: 0,
      medkits: 2,
      glooWalls: 3,
      healTimer: 0,
      healDuration: 2.0,
      skillCooldown: 0,
      skillMaxCooldown: hero.skillCooldown,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      speedBoostTimer: 0,
      hitFlash: 0,
      muzzleFlash: 0,
      walkPhase: 0,
      dropping: true,
      altitude: 1.0,
      dropTargetX: targetX,
      dropTargetY: targetY,
      parachuteColor: hero.jacketColor,
      jacketColor: hero.jacketColor,
      accentColor: hero.accentColor,
      headwearColor: hero.headwearColor,
      visorColor: hero.visorColor,
      armorTrim: hero.armorTrim,
      skinTone: hero.skinTone,
      hairColor: hero.hairColor,
      backpackColor: hero.backpackColor,
      launchVx: 0,
      launchVy: 0,
      launchTimer: 0,
    };

    this.player = player;
    this.survivors.push(player);

    // Spawn smart AI survivors around the island landmarks
    const botCount = totalCount - 1;
    const personalities: Array<'rusher' | 'scout' | 'sniper' | 'balanced'> = [
      'rusher', 'scout', 'sniper', 'balanced',
    ];
    for (let i = 0; i < botCount; i++) {
      const lm = this.world.landmarks[(i + 1) % this.world.landmarks.length];
      const ang = Math.random() * Math.PI * 2;
      const dist = 160 + Math.random() * 620;
      let bx = lm.x + Math.cos(ang) * dist;
      let by = lm.y + Math.sin(ang) * dist;
      if (!pointInPolygon(bx, by, this.world.islandPoints)) {
        bx = this.world.islandCenterX + Math.cos(ang) * (250 + Math.random() * 650);
        by = this.world.islandCenterY + Math.sin(ang) * (250 + Math.random() * 650);
      }
      // Keep bots away from instant spawn-camping the player
      if (Math.hypot(bx - targetX, by - targetY) < 280) {
        bx += bx >= targetX ? 280 : -280;
        by += by >= targetY ? 200 : -200;
      }
      const outfit = BOT_OUTFITS[i % BOT_OUTFITS.length];
      const startWeapons: WeaponId[] = ['ar', 'smg', 'shotgun', 'sniper'];
      const wId = startWeapons[i % startWeapons.length];
      const bot: Survivor = {
        id: 2 + i,
        name: BOT_NAMES[i % BOT_NAMES.length],
        isPlayer: false,
        heroId: 'kira',
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        radius: 23,
        hp: 95,
        maxHp: 95,
        shield: 15,
        maxShield: 80,
        alive: true,
        kills: 0,
        damageDealt: 0,
        weapons: [makeWeaponSlot(wId, 'common')],
        activeSlot: 0,
        reloading: false,
        reloadTimer: 0,
        reloadDuration: 1.8,
        fireCooldown: 0.5 + Math.random() * 0.5,
        medkits: 1,
        glooWalls: 2,
        healTimer: 0,
        healDuration: 2.4,
        skillCooldown: 0,
        skillMaxCooldown: 10,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        speedBoostTimer: 0,
        hitFlash: 0,
        muzzleFlash: 0,
        walkPhase: Math.random() * 6,
        dropping: true,
        altitude: 0.65 + Math.random() * 0.45,
        dropTargetX: bx,
        dropTargetY: by,
        parachuteColor: PARACHUTE_COLORS[i % PARACHUTE_COLORS.length],
        jacketColor: outfit.jacket,
        accentColor: outfit.accent,
        headwearColor: outfit.head,
        visorColor: outfit.visor,
        armorTrim: outfit.trim,
        skinTone: outfit.skin,
        hairColor: outfit.hair,
        backpackColor: outfit.pack,
        aiState: 'loot',
        aiPersonality: personalities[i % personalities.length],
        aiTimer: 0.6 + Math.random() * 1.2,
        aiTargetX: bx,
        aiTargetY: by,
        aiTargetEnemyId: null,
        aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
        aiBurstTimer: 0,
        aiGlooCooldown: 2,
        launchVx: 0,
        launchVy: 0,
        launchTimer: 0,
      };
      this.survivors.push(bot);
    }

    this.cameraX = player.x;
    this.cameraY = player.y;
    this.zoom = 0.72;
    this.gameState = 'PLAYING';
    this.lastTs = performance.now();
    this.pushHud();
  }

  public switchWeapon(slotIndex: number): void {
    if (!this.player || !this.player.alive) return;
    if (slotIndex < 0 || slotIndex >= this.player.weapons.length) return;
    if (this.player.activeSlot === slotIndex) return;
    this.player.activeSlot = slotIndex;
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    sound.click();
    this.pushHud();
  }

  public triggerReload(): void {
    if (!this.player || !this.player.alive || this.player.dropping) return;
    this.startReload(this.player);
  }

  public triggerGlooWall(): void {
    if (!this.player || !this.player.alive || this.player.dropping) return;
    this.deployGlooWall(this.player, 1);
  }

  public triggerMedkit(): void {
    if (!this.player || !this.player.alive || this.player.dropping) return;
    this.startMedkit(this.player);
  }

  public triggerSkill(): void {
    if (!this.player || !this.player.alive || this.player.dropping) return;
    const p = this.player;
    if (p.skillCooldown > 0) return;

    const hero = HEROES[p.heroId];
    p.skillCooldown = hero.skillCooldown;

    if (p.heroId === 'kira') {
      // Dash Surge
      const dirX = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? -1 : 0;
      const moveX =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.touchMoveX;
      const moveY =
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + dirX + this.touchMoveY;
      const ang =
        Math.hypot(moveX, moveY) > 0.1 ? Math.atan2(moveY, moveX) : p.angle;
      p.dashTimer = 0.24;
      p.dashVx = Math.cos(ang) * 760;
      p.dashVy = Math.sin(ang) * 760;
      p.shield = Math.min(p.maxShield, p.shield + 22);
      sound.dash();
      this.spawnBurst(p.x, p.y, '#06b6d4', 12, 180);
      this.addFloatingText(p.x, p.y - 26, 'DASH +22 SH', '#67e8f9', 1.0);
    } else if (p.heroId === 'rico') {
      // Vital Pulse
      const healed = Math.min(42, p.maxHp - p.hp);
      p.hp = Math.min(p.maxHp, p.hp + 42);
      p.speedBoostTimer = 4.2;
      sound.heal();
      this.spawnRing(p.x, p.y, '#10b981', 12, 68, 0.42);
      this.spawnBurst(p.x, p.y, '#34d399', 14, 150);
      this.addFloatingText(p.x, p.y - 28, healed > 0 ? `+${Math.round(healed)} HP` : 'SPEED UP!', '#34d399', 1.15);
    } else {
      // Zara — Gloo Fortress (twin energy shield walls)
      this.deployGlooWall(p, 2, true);
      sound.glooWall();
      this.addFloatingText(p.x, p.y - 28, 'FORTRESS!', '#facc15', 1.1);
    }
    this.pushHud();
  }

  public triggerInteract(): void {
    if (!this.player || !this.player.alive || this.player.dropping) return;
    const p = this.player;

    // Force-swap nearby weapon
    let bestIdx = -1;
    let bestDist = 56;
    for (let i = 0; i < this.world.loot.length; i++) {
      const l = this.world.loot[i];
      if (l.kind !== 'weapon' || !l.weaponId) continue;
      const d = Math.hypot(l.x - p.x, l.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const item = this.world.loot[bestIdx];
      this.world.loot.splice(bestIdx, 1);
      if (p.weapons.length < 4) {
        p.weapons.push(makeWeaponSlot(item.weaponId!, item.rarity || 'common'));
        p.activeSlot = p.weapons.length - 1;
      } else {
        const replaced = p.weapons[p.activeSlot];
        // Drop replaced weapon
        this.world.loot.push({
          id: this.nextEntityId++,
          kind: 'weapon',
          x: p.x + Math.cos(p.angle + Math.PI) * 26,
          y: p.y + Math.sin(p.angle + Math.PI) * 26,
          weaponId: replaced.id,
          rarity: replaced.rarity,
          amount: 1,
          bobPhase: Math.random() * 6,
        });
        p.weapons[p.activeSlot] = makeWeaponSlot(item.weaponId!, item.rarity || 'common');
      }
      sound.pickup();
      this.addFloatingText(p.x, p.y - 28, WEAPONS[item.weaponId!].name, '#fde047', 1.05);
      this.pushHud();
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private createInitialZone(mode: GameMode): SafeZone {
    const cx = this.world.islandCenterX;
    const cy = this.world.islandCenterY;
    const offsetAngle = Math.random() * Math.PI * 2;
    const offsetDist = 140 + Math.random() * 200;
    const targetCx = cx + Math.cos(offsetAngle) * offsetDist;
    const targetCy = cy + Math.sin(offsetAngle) * offsetDist;
    const startRadius = 1480;
    const targetRadius = mode === 'blitz' ? 680 : 880;
    return {
      phase: 1,
      cx,
      cy,
      radius: startRadius,
      targetCx,
      targetCy,
      targetRadius,
      startCx: cx,
      startCy: cy,
      startRadius,
      state: 'waiting',
      timer: mode === 'blitz' ? 12 : 20,
      duration: mode === 'blitz' ? 12 : 20,
      damagePerSec: 3.5,
    };
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    for (let i = 0; i < 65; i++) {
      const isSakura = Math.random() < 0.42;
      this.ambientMotes.push({
        x: Math.random() * WORLD_SIZE,
        y: Math.random() * WORLD_SIZE,
        vx: 14 + Math.random() * 18,
        vy: 10 + Math.random() * 14,
        size: isSakura ? 3.5 : 4.2,
        color: isSakura ? '#fbcfe8' : Math.random() > 0.5 ? '#bbf7d0' : '#fef08a',
        phase: Math.random() * Math.PI * 2,
        kind: isSakura ? 'petal' : 'leaf',
      });
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('contextmenu', this.handleContextMenu);
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.gameState === 'PLAYING') {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        this.togglePause();
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      } else if (e.code === 'KeyQ') {
        this.triggerGlooWall();
      } else if (e.code === 'KeyH') {
        this.triggerMedkit();
      } else if (e.code === 'KeyE' || e.code === 'Space') {
        this.triggerSkill();
      } else if (e.code === 'KeyF') {
        this.triggerInteract();
      } else if (e.code === 'Digit1') {
        this.switchWeapon(0);
      } else if (e.code === 'Digit2') {
        this.switchWeapon(1);
      } else if (e.code === 'Digit3') {
        this.switchWeapon(2);
      } else if (e.code === 'Digit4') {
        this.switchWeapon(3);
      } else if (e.code === 'KeyM') {
        this.toggleMute();
      }
    } else if (this.gameState === 'PAUSED' && (e.code === 'KeyP' || e.code === 'Escape')) {
      this.togglePause();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    this.mouseScreenX = e.clientX;
    this.mouseScreenY = e.clientY;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.gameState !== 'PLAYING') return;
    // Ignore clicks on UI buttons
    if ((e.target as HTMLElement)?.closest('button')) return;
    sound.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
    } else if (e.button === 2) {
      this.triggerGlooWall();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.gameState !== 'PLAYING' || !this.player || !this.player.alive) return;
    const len = this.player.weapons.length;
    if (len <= 1) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = (this.player.activeSlot + dir + len) % len;
    this.switchWeapon(next);
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.gameState === 'PLAYING') {
      e.preventDefault();
    }
  };

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.gameState === 'PLAYING') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.update(dt);
      }
    } else if (this.gameState === 'TITLE_MENU' || this.gameState === 'DROP_SELECT') {
      // Gentle scenic camera drift over the live island underneath menus
      this.cameraX = this.world.islandCenterX + Math.cos(this.time * 0.14) * 260;
      this.cameraY = this.world.islandCenterY + Math.sin(this.time * 0.11) * 180;
      this.zoom = 0.85;
      this.updateAmbientMotes(dt);
    }

    this.renderFrame();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.07) {
      this.hudTimer = 0;
      if (this.gameState === 'PLAYING') {
        this.pushHud();
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.survivalTime += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer -= dt;
      if (this.zoneBannerTimer <= 0) this.zoneWarningBanner = null;
    }

    // Update mouse world position
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.mouseWorldX = this.cameraX + (this.mouseScreenX - vw / 2) / this.zoom;
    this.mouseWorldY = this.cameraY + (this.mouseScreenY - vh / 2) / this.zoom;

    // Safe Zone progression
    this.updateSafeZone(dt);

    // Airdrop flyover events
    this.updateAirdrops(dt);

    // Update all survivors
    for (const s of this.survivors) {
      if (!s.alive) continue;
      this.updateSurvivor(s, dt);
    }

    // Resolve survivor-to-survivor soft separation
    for (let i = 0; i < this.survivors.length; i++) {
      const a = this.survivors[i];
      if (!a.alive || a.dropping) continue;
      for (let j = i + 1; j < this.survivors.length; j++) {
        const b = this.survivors[j];
        if (!b.alive || b.dropping) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (d > 0.01 && d < minD) {
          const push = (minD - d) * 0.5;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }

    // Update Gloo Walls lifetime
    for (let i = this.glooWalls.length - 1; i >= 0; i--) {
      const w = this.glooWalls[i];
      w.life -= dt;
      if (w.hp <= 0 || w.life <= 0) {
        this.spawnBurst(w.x, w.y, '#67e8f9', 10, 140);
        this.glooWalls.splice(i, 1);
      }
    }

    // Update Jump Pads
    this.updateJumpPads(dt);

    // Update Golden Sun Shrines (Adventure objective)
    this.updateShrines(dt);

    // Update Projectiles
    this.updateProjectiles(dt);

    // Update Particles & Floating text
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateAmbientMotes(dt);

    // Smooth camera tracking with slight look-ahead
    if (this.player && this.player.alive) {
      const targetZoom = this.player.dropping
        ? 0.72 + (1 - this.player.altitude) * 0.28
        : this.player.weapons[this.player.activeSlot]?.id === 'sniper'
        ? 0.88
        : 1.0;
      this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 4);

      const leadX = this.player.dropping
        ? 0
        : clamp((this.mouseWorldX - this.player.x) * 0.14, -75, 75);
      const leadY = this.player.dropping
        ? 0
        : clamp((this.mouseWorldY - this.player.y) * 0.14, -55, 55);
      const desiredX = this.player.x + leadX;
      const desiredY = this.player.y + leadY;
      this.cameraX += (desiredX - this.cameraX) * Math.min(1, dt * 8.5);
      this.cameraY += (desiredY - this.cameraY) * Math.min(1, dt * 8.5);
    }

    // Check Victory / Game Over
    const alive = this.survivors.filter((s) => s.alive);
    if (this.player && !this.player.alive) {
      this.finishMatch(false);
    } else if (this.player && this.player.alive && alive.length === 1) {
      this.finishMatch(true);
    }
  }

  private updateSafeZone(dt: number): void {
    const z = this.safeZone;
    z.timer -= dt;

    if (z.state === 'waiting') {
      if (z.timer <= 0) {
        z.state = 'shrinking';
        z.startCx = z.cx;
        z.startCy = z.cy;
        z.startRadius = z.radius;
        z.duration = this.mode === 'blitz' ? 16 : 24;
        z.timer = z.duration;
        this.showBanner(`Zone ${z.phase} shrinking`);
        sound.zoneAlert();
      }
    } else {
      const t = clamp(1 - z.timer / z.duration, 0, 1);
      z.cx = z.startCx + (z.targetCx - z.startCx) * t;
      z.cy = z.startCy + (z.targetCy - z.startCy) * t;
      z.radius = z.startRadius + (z.targetRadius - z.startRadius) * t;

      if (z.timer <= 0) {
        z.phase += 1;
        z.state = 'waiting';
        z.duration = this.mode === 'blitz' ? 10 : 14;
        z.timer = z.duration;
        z.damagePerSec = Math.min(18, 3 + z.phase * 2.4);

        const nextR = z.radius <= 90 ? 0 : Math.max(60, z.radius * 0.56);
        const shiftMax = Math.max(0, (z.radius - nextR) * 0.45);
        const shiftAng = Math.random() * Math.PI * 2;
        z.targetCx = z.cx + Math.cos(shiftAng) * shiftMax;
        z.targetCy = z.cy + Math.sin(shiftAng) * shiftMax;
        z.targetRadius = nextR;
      }
    }

    // Apply storm damage outside zone
    for (const s of this.survivors) {
      if (!s.alive || s.dropping) continue;
      const dist = Math.hypot(s.x - z.cx, s.y - z.cy);
      if (dist > z.radius) {
        const dmg = z.damagePerSec * dt;
        s.hp -= dmg;
        if (s.isPlayer) {
          this.damageFlash = Math.min(0.6, this.damageFlash + dt * 1.4);
        }
        if (s.hp <= 0) {
          this.eliminateSurvivor(s, null, 'Storm Zone');
        }
      }
    }
  }

  private updateAirdrops(dt: number): void {
    this.nextAirdropTimer -= dt;
    if (this.nextAirdropTimer <= 0 && this.airdrops.length < 2) {
      this.nextAirdropTimer = this.mode === 'blitz' ? 26 : 38;
      const ang = Math.random() * Math.PI * 2;
      const d = Math.random() * Math.max(80, this.safeZone.targetRadius * 0.65);
      const tx = this.safeZone.targetCx + Math.cos(ang) * d;
      const ty = this.safeZone.targetCy + Math.sin(ang) * d;

      const planeAngle = Math.random() * Math.PI * 2;
      this.plane = {
        x: tx - Math.cos(planeAngle) * 1400,
        y: ty - Math.sin(planeAngle) * 1400,
        angle: planeAngle,
        speed: 440,
        dropAtX: tx,
        dropAtY: ty,
        dropped: false,
      };
      this.showBanner('Supply drop incoming');
      sound.airdrop();
    }

    if (this.plane) {
      this.plane.x += Math.cos(this.plane.angle) * this.plane.speed * dt;
      this.plane.y += Math.sin(this.plane.angle) * this.plane.speed * dt;
      if (!this.plane.dropped && Math.hypot(this.plane.x - this.plane.dropAtX, this.plane.y - this.plane.dropAtY) < 42) {
        this.plane.dropped = true;
        this.airdrops.push({
          id: this.nextEntityId++,
          x: this.plane.dropAtX,
          y: this.plane.dropAtY,
          altitude: 220,
          landed: false,
          opened: false,
          openProgress: 0,
          flarePhase: Math.random() * 6,
        });
      }
      if (Math.hypot(this.plane.x - this.world.islandCenterX, this.plane.y - this.world.islandCenterY) > 2200) {
        this.plane = null;
      }
    }

    for (const drop of this.airdrops) {
      if (!drop.landed) {
        drop.altitude -= 65 * dt;
        if (drop.altitude <= 0) {
          drop.altitude = 0;
          drop.landed = true;
          this.spawnRing(drop.x, drop.y, '#f43f5e', 10, 82, 0.5);
        }
      } else if (!drop.opened) {
        // Flare smoke particle
        if (Math.random() < 0.25) {
          this.particles.push({
            x: drop.x + (Math.random() - 0.5) * 12,
            y: drop.y - 12,
            vx: (Math.random() - 0.5) * 18,
            vy: -36 - Math.random() * 24,
            size: 7,
            endSize: 18,
            life: 0.9,
            maxLife: 0.9,
            color: '#fb7185',
            alpha: 0.45,
          });
        }
        // Check if any survivor opens the airdrop
        for (const s of this.survivors) {
          if (!s.alive || s.dropping) continue;
          if (Math.hypot(s.x - drop.x, s.y - drop.y) < 52) {
            drop.opened = true;
            this.spawnAirdropRewards(drop.x, drop.y);
            if (s.isPlayer) {
              this.coinsThisMatch += 50;
              sound.shrineUnlock();
              this.addFloatingText(drop.x, drop.y - 32, 'SUPPLY DROP!', '#facc15', 1.25);
            }
            break;
          }
        }
      }
    }
  }

  private spawnAirdropRewards(x: number, y: number): void {
    const legendaryWeapons: WeaponId[] = ['sniper', 'ar', 'shotgun', 'smg'];
    const wId = legendaryWeapons[Math.floor(Math.random() * legendaryWeapons.length)];
    this.world.loot.push(
      { id: this.nextEntityId++, kind: 'weapon', x: x - 34, y: y + 18, weaponId: wId, rarity: 'legendary', amount: 1, bobPhase: 0, fromAirdrop: true },
      { id: this.nextEntityId++, kind: 'vest', x: x + 34, y: y + 18, amount: 75, bobPhase: 1, fromAirdrop: true },
      { id: this.nextEntityId++, kind: 'medkit', x: x - 20, y: y - 34, amount: 2, bobPhase: 2, fromAirdrop: true },
      { id: this.nextEntityId++, kind: 'gloo', x: x + 20, y: y - 34, amount: 3, bobPhase: 3, fromAirdrop: true }
    );
    this.spawnBurst(x, y, '#facc15', 22, 220);
  }

  private updateJumpPads(dt: number): void {
    for (const pad of this.world.jumpPads) {
      for (const idStr of Object.keys(pad.cooldownByEntity)) {
        const id = Number(idStr);
        pad.cooldownByEntity[id] -= dt;
        if (pad.cooldownByEntity[id] <= 0) delete pad.cooldownByEntity[id];
      }
      for (const s of this.survivors) {
        if (!s.alive || s.dropping || pad.cooldownByEntity[s.id]) continue;
        if (Math.hypot(s.x - pad.x, s.y - pad.y) < pad.radius + s.radius * 0.5) {
          pad.cooldownByEntity[s.id] = 1.6;
          s.launchVx = Math.cos(pad.angle) * pad.power;
          s.launchVy = Math.sin(pad.angle) * pad.power;
          s.launchTimer = 0.42;
          this.spawnRing(pad.x, pad.y, '#67e8f9', 12, 66, 0.35);
          if (s.isPlayer) sound.jumpPad();
        }
      }
    }
  }

  private updateShrines(dt: number): void {
    for (const sh of this.world.shrines) {
      if (sh.claimed) continue;
      let capturer: Survivor | null = null;
      for (const s of this.survivors) {
        if (!s.alive || s.dropping) continue;
        if (Math.hypot(s.x - sh.x, s.y - sh.y) < sh.radius + 36) {
          capturer = s;
          break;
        }
      }
      if (capturer) {
        sh.progress = Math.min(1, sh.progress + dt / 2.8);
        if (sh.progress >= 1) {
          sh.claimed = true;
          sh.claimedBy = capturer.name;
          capturer.hp = Math.min(capturer.maxHp, capturer.hp + 35);
          capturer.shield = Math.min(capturer.maxShield, capturer.shield + 50);
          capturer.glooWalls += 2;
          capturer.medkits += 1;

          const weaponPool: WeaponId[] = ['ar', 'smg', 'shotgun', 'sniper'];
          const wId = weaponPool[Math.floor(Math.random() * weaponPool.length)];
          this.world.loot.push(
            { id: this.nextEntityId++, kind: 'weapon', x: sh.x - 42, y: sh.y + 38, weaponId: wId, rarity: 'epic', amount: 1, bobPhase: 0, fromAirdrop: true },
            { id: this.nextEntityId++, kind: 'coin', x: sh.x + 42, y: sh.y + 38, amount: 40, bobPhase: 1 },
            { id: this.nextEntityId++, kind: 'ammo', x: sh.x, y: sh.y + 52, amount: 40, bobPhase: 2 }
          );

          this.spawnRing(sh.x, sh.y, '#facc15', 16, 125, 0.55);
          this.spawnBurst(sh.x, sh.y, '#fde047', 24, 240);

          if (capturer.isPlayer) {
            this.shrinesClaimedByPlayer += 1;
            this.coinsThisMatch += 65;
            sound.shrineUnlock();
            this.showBanner(`${sh.name} unlocked`);
            this.addFloatingText(sh.x, sh.y - 34, 'SHRINE UNLOCKED!', '#fde047', 1.3);
          } else {
            this.showBanner(`${capturer.name} claimed ${sh.name}`);
          }
        }
      } else {
        sh.progress = Math.max(0, sh.progress - dt * 0.4);
      }
    }
  }

  private updateSurvivor(s: Survivor, dt: number): void {
    s.hitFlash = Math.max(0, s.hitFlash - dt);
    s.muzzleFlash = Math.max(0, s.muzzleFlash - dt);
    s.fireCooldown = Math.max(0, s.fireCooldown - dt);
    s.skillCooldown = Math.max(0, s.skillCooldown - dt);
    s.speedBoostTimer = Math.max(0, s.speedBoostTimer - dt);

    // Sky-drop parachute descent
    if (s.dropping) {
      s.altitude -= dt * (s.isPlayer ? 0.36 : 0.34);
      let steerX = 0;
      let steerY = 0;
      if (s.isPlayer) {
        steerX =
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
          this.touchMoveX;
        steerY =
          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
          (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) +
          this.touchMoveY;
      } else {
        const dx = s.dropTargetX - s.x;
        const dy = s.dropTargetY - s.y;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          steerX = dx / d;
          steerY = dy / d;
        }
      }
      const len = Math.hypot(steerX, steerY);
      if (len > 0.05) {
        s.x += (steerX / Math.max(1, len)) * 220 * dt;
        s.y += (steerY / Math.max(1, len)) * 220 * dt;
      }
      if (s.altitude <= 0) {
        s.altitude = 0;
        s.dropping = false;
        this.spawnRing(s.x, s.y, '#fef08a', 8, 44, 0.35);
        // Nudge out of any obstacle roof on landing
        this.resolveWorldCollision(s);
      }
      return;
    }

    // Active reload timer
    if (s.reloading) {
      s.reloadTimer -= dt;
      if (s.reloadTimer <= 0) {
        this.finishReload(s);
      }
    }

    // Active medkit channel
    if (s.healTimer > 0) {
      s.healTimer -= dt;
      if (s.healTimer <= 0 && s.medkits > 0) {
        s.medkits -= 1;
        const gain = Math.min(55, s.maxHp - s.hp);
        s.hp = Math.min(s.maxHp, s.hp + 55);
        if (s.isPlayer) {
          sound.heal();
          this.addFloatingText(s.x, s.y - 26, `+${Math.round(gain)} HP`, '#34d399', 1.15);
        }
        this.spawnBurst(s.x, s.y, '#34d399', 12, 110);
      }
    }

    const baseSpeed = s.isPlayer ? HEROES[s.heroId].moveSpeed : 185;
    const speedMult =
      (s.healTimer > 0 ? 0.55 : 1) *
      (s.speedBoostTimer > 0 ? 1.28 : 1);

    let moveX = 0;
    let moveY = 0;
    let wantFire = false;

    if (s.isPlayer) {
      moveX =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
        this.touchMoveX;
      moveY =
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) +
        this.touchMoveY;

      if (Math.hypot(this.touchAimX, this.touchAimY) > 0.15) {
        s.angle = Math.atan2(this.touchAimY, this.touchAimX);
      } else {
        s.angle = Math.atan2(this.mouseWorldY - s.y, this.mouseWorldX - s.x);
      }
      wantFire = this.mouseDown || this.touchFiring;
    } else {
      const ai = this.computeAI(s, dt);
      moveX = ai.mx;
      moveY = ai.my;
      wantFire = ai.fire;
    }

    // Apply dash / jump pad launch overrides
    if (s.dashTimer > 0) {
      s.dashTimer -= dt;
      s.x += s.dashVx * dt;
      s.y += s.dashVy * dt;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: s.x,
          y: s.y,
          vx: 0,
          vy: 0,
          size: 12,
          endSize: 2,
          life: 0.25,
          maxLife: 0.25,
          color: '#67e8f9',
          alpha: 0.45,
        });
      }
    } else if (s.launchTimer > 0) {
      s.launchTimer -= dt;
      s.x += s.launchVx * dt;
      s.y += s.launchVy * dt;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: s.x,
          y: s.y,
          vx: 0,
          vy: 0,
          size: 10,
          endSize: 2,
          life: 0.3,
          maxLife: 0.3,
          color: '#fef08a',
          alpha: 0.55,
        });
      }
    } else {
      const len = Math.hypot(moveX, moveY);
      if (len > 0.05) {
        const normX = moveX / Math.max(1, len);
        const normY = moveY / Math.max(1, len);
        const activeWeapon = WEAPONS[s.weapons[s.activeSlot]?.id || 'ar'];
        const movePenalty = wantFire ? activeWeapon.movePenalty : 1;
        s.vx = normX * baseSpeed * speedMult * movePenalty;
        s.vy = normY * baseSpeed * speedMult * movePenalty;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.walkPhase += dt * 11;

        // Subtle sprint dust / water ripple
        if (Math.random() < 0.14) {
          const inWater = this.world.waterPools.some(
            (w) => Math.hypot((s.x - w.x) / w.rx, (s.y - w.y) / w.ry) < 0.95
          );
          this.particles.push({
            x: s.x + (Math.random() - 0.5) * 10,
            y: s.y + 8,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            size: inWater ? 6 : 4,
            endSize: inWater ? 18 : 1,
            life: inWater ? 0.45 : 0.28,
            maxLife: inWater ? 0.45 : 0.28,
            color: inWater ? '#e0f2fe' : '#fef3c7',
            alpha: inWater ? 0.55 : 0.35,
            ring: inWater,
          });
        }
      } else {
        s.vx = 0;
        s.vy = 0;
      }
    }

    // Clamp to outer beach island bounds & obstacles
    this.resolveWorldCollision(s);

    // Firing
    if (wantFire && s.fireCooldown <= 0 && !s.reloading && s.healTimer <= 0) {
      this.fireWeapon(s);
    }

    // Smart auto-pickup
    this.checkLootPickup(s);
  }

  private computeAI(bot: Survivor, dt: number): { mx: number; my: number; fire: boolean } {
    bot.aiTimer = (bot.aiTimer || 0) - dt;
    bot.aiGlooCooldown = Math.max(0, (bot.aiGlooCooldown || 0) - dt);

    // Check safe zone urgency
    const distZone = Math.hypot(bot.x - this.safeZone.targetCx, bot.y - this.safeZone.targetCy);
    const outsideTarget = distZone > Math.max(40, this.safeZone.targetRadius * 0.9);

    // Find closest visible enemy
    let closestEnemy: Survivor | null = null;
    let closestDist = 540;
    for (const other of this.survivors) {
      if (!other.alive || other.dropping || other.id === bot.id) continue;
      const d = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (d < closestDist && this.hasLineOfSight(bot.x, bot.y, other.x, other.y)) {
        closestDist = d;
        closestEnemy = other;
      }
    }

    // Smart medkit usage when safe or wounded
    if (bot.hp < 52 && bot.medkits > 0 && bot.healTimer <= 0 && (!closestEnemy || closestDist > 260)) {
      this.startMedkit(bot);
    }

    // Smart gloo wall defense when hurt in a gunfight
    if (closestEnemy && bot.hp < 60 && bot.glooWalls > 0 && (bot.aiGlooCooldown || 0) <= 0) {
      bot.angle = Math.atan2(closestEnemy.y - bot.y, closestEnemy.x - bot.x);
      this.deployGlooWall(bot, 1);
      bot.aiGlooCooldown = 5.5 + Math.random() * 3;
    }

    // Reload if empty
    const slot = bot.weapons[bot.activeSlot];
    if (slot && slot.magAmmo <= 0 && !bot.reloading) {
      this.startReload(bot);
    }

    // Combat state
    if (closestEnemy) {
      const targetAngle = Math.atan2(closestEnemy.y - bot.y, closestEnemy.x - bot.x);
      bot.angle = targetAngle + (Math.random() - 0.5) * 0.14;

      if (bot.aiTimer <= 0) {
        bot.aiStrafeDir = Math.random() > 0.5 ? 1 : -1;
        bot.aiTimer = 0.75 + Math.random() * 0.9;
      }

      const strafeAng = targetAngle + (Math.PI / 2) * (bot.aiStrafeDir || 1);
      let mx = Math.cos(strafeAng) * 0.8;
      let my = Math.sin(strafeAng) * 0.8;

      const idealDist = bot.aiPersonality === 'rusher' ? 140 : bot.aiPersonality === 'sniper' ? 350 : 230;
      if (closestDist > idealDist + 50) {
        mx += Math.cos(targetAngle) * 0.65;
        my += Math.sin(targetAngle) * 0.65;
      } else if (closestDist < idealDist - 50) {
        mx -= Math.cos(targetAngle) * 0.5;
        my -= Math.sin(targetAngle) * 0.5;
      }

      // Bias toward zone if far out
      if (outsideTarget) {
        const za = Math.atan2(this.safeZone.targetCy - bot.y, this.safeZone.targetCx - bot.x);
        mx += Math.cos(za) * 0.7;
        my += Math.sin(za) * 0.7;
      }

      const fireChance = closestDist < 480;
      return { mx, my, fire: fireChance };
    }

    // Move inside safe zone or seek shrines/loot
    if (outsideTarget) {
      const ang = Math.atan2(this.safeZone.targetCy - bot.y, this.safeZone.targetCx - bot.x);
      bot.angle = ang;
      return { mx: Math.cos(ang), my: Math.sin(ang), fire: false };
    }

    if (bot.aiTimer <= 0 || !bot.aiTargetX || !bot.aiTargetY || Math.hypot(bot.x - bot.aiTargetX, bot.y - bot.aiTargetY) < 42) {
      // Pick a nearby unclaimed shrine, loot, or safe roam point
      const unclaimedShrine = this.world.shrines.find(
        (sh) => !sh.claimed && Math.hypot(sh.x - bot.x, sh.y - bot.y) < 420
      );
      if (unclaimedShrine && Math.random() < 0.45) {
        bot.aiTargetX = unclaimedShrine.x;
        bot.aiTargetY = unclaimedShrine.y;
      } else {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * Math.max(100, this.safeZone.targetRadius * 0.8);
        bot.aiTargetX = this.safeZone.targetCx + Math.cos(ang) * r;
        bot.aiTargetY = this.safeZone.targetCy + Math.sin(ang) * r;
      }
      bot.aiTimer = 2.4 + Math.random() * 2.5;
    }

    const ang = Math.atan2((bot.aiTargetY || bot.y) - bot.y, (bot.aiTargetX || bot.x) - bot.x);
    bot.angle = ang;
    return { mx: Math.cos(ang) * 0.86, my: Math.sin(ang) * 0.86, fire: false };
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const px = x1 + ((x2 - x1) * i) / steps;
      const py = y1 + ((y2 - y1) * i) / steps;
      for (const obs of this.world.obstacles) {
        if (!obs.blocksBullets) continue;
        if (obs.radius > 0) {
          if (Math.hypot(px - obs.x, py - obs.y) < obs.radius) return false;
        } else if (obs.w && obs.h) {
          if (pointHitsRect(px, py, obs.x, obs.y, obs.w, obs.h)) return false;
        }
      }
    }
    return true;
  }

  private resolveWorldCollision(s: Survivor): void {
    // Keep within outer ocean boundary around the colorful beach
    const dx = s.x - this.world.islandCenterX;
    const dy = s.y - this.world.islandCenterY;
    const distCenter = Math.hypot(dx, dy);
    const maxIslandDist = 1420;
    if (distCenter > maxIslandDist) {
      s.x = this.world.islandCenterX + (dx / distCenter) * maxIslandDist;
      s.y = this.world.islandCenterY + (dy / distCenter) * maxIslandDist;
    }

    // Obstacles
    for (const obs of this.world.obstacles) {
      if (obs.radius > 0) {
        const ox = s.x - obs.x;
        const oy = s.y - obs.y;
        const d = Math.hypot(ox, oy);
        const minD = s.radius + obs.radius;
        if (d > 0.001 && d < minD) {
          s.x = obs.x + (ox / d) * minD;
          s.y = obs.y + (oy / d) * minD;
        }
      } else if (obs.w && obs.h) {
        const res = circleRectResolve(s.x, s.y, s.radius, obs.x, obs.y, obs.w, obs.h);
        if (res.hit) {
          s.x = res.x;
          s.y = res.y;
        }
      }
    }

    // Gloo walls collision
    for (const wall of this.glooWalls) {
      const cos = Math.cos(-wall.angle);
      const sin = Math.sin(-wall.angle);
      const lx = (s.x - wall.x) * cos - (s.y - wall.y) * sin;
      const ly = (s.x - wall.x) * sin + (s.y - wall.y) * cos;
      const res = circleRectResolve(lx, ly, s.radius, 0, 0, 20, wall.width);
      if (res.hit) {
        const wc = Math.cos(wall.angle);
        const ws = Math.sin(wall.angle);
        s.x = wall.x + res.x * wc - res.y * ws;
        s.y = wall.y + res.x * ws + res.y * wc;
      }
    }
  }

  private fireWeapon(s: Survivor): void {
    const slot = s.weapons[s.activeSlot];
    if (!slot) return;
    const def = WEAPONS[slot.id];

    if (slot.magAmmo <= 0) {
      this.startReload(s);
      return;
    }

    slot.magAmmo -= 1;
    // Slight slower fire rate for bots so fights feel heroic & fair
    s.fireCooldown = s.isPlayer ? 1 / def.fireRate : (1 / def.fireRate) * 1.45;
    s.muzzleFlash = 0.065;
    s.healTimer = 0; // firing cancels medkit

    const muzzleDist = def.length * 1.28 + 10;
    const mx = s.x + Math.cos(s.angle) * muzzleDist;
    const my = s.y + Math.sin(s.angle) * muzzleDist;
    const rarityMult = RARITY_MULT[slot.rarity];

    for (let i = 0; i < def.pellets; i++) {
      const spread = (Math.random() - 0.5) * def.spread * (s.isPlayer ? 1 : 1.45);
      const ang = s.angle + spread;
      const life = def.range / def.bulletSpeed;
      this.projectiles.push({
        id: this.nextEntityId++,
        ownerId: s.id,
        ownerName: s.name,
        weaponId: slot.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(ang) * def.bulletSpeed,
        vy: Math.sin(ang) * def.bulletSpeed,
        damage: def.damage * rarityMult * (s.isPlayer ? 1 : 0.62),
        life,
        maxLife: life,
        color: def.tracerColor,
        critChance: def.critChance,
        isSniper: slot.id === 'sniper',
      });
    }

    // Eject brass shell casing particle
    const ejectAng = s.angle + Math.PI * 0.65 + (Math.random() - 0.5) * 0.4;
    this.particles.push({
      x: s.x + Math.cos(s.angle) * 10,
      y: s.y + Math.sin(s.angle) * 10,
      vx: Math.cos(ejectAng) * (65 + Math.random() * 45),
      vy: Math.sin(ejectAng) * (65 + Math.random() * 45),
      size: 3,
      endSize: 2,
      life: 0.42,
      maxLife: 0.42,
      color: '#fde047',
      alpha: 0.9,
    });

    if (s.isPlayer) {
      this.shakeMag = Math.max(this.shakeMag, def.recoilKick);
      sound.shoot(slot.id, 1);
    } else if (this.player) {
      const d = Math.hypot(s.x - this.player.x, s.y - this.player.y);
      if (d < 850) {
        sound.shoot(slot.id, (1 - d / 850) * 0.45);
      }
    }

    if (slot.magAmmo <= 0) {
      this.startReload(s);
    }
  }

  private startReload(s: Survivor): void {
    const slot = s.weapons[s.activeSlot];
    if (!slot || s.reloading) return;
    const def = WEAPONS[slot.id];
    if (slot.magAmmo >= def.magSize || slot.reserveAmmo <= 0) return;
    s.reloading = true;
    s.reloadDuration = def.reloadTime;
    s.reloadTimer = def.reloadTime;
    if (s.isPlayer) sound.reload();
  }

  private finishReload(s: Survivor): void {
    s.reloading = false;
    s.reloadTimer = 0;
    const slot = s.weapons[s.activeSlot];
    if (!slot) return;
    const def = WEAPONS[slot.id];
    const needed = def.magSize - slot.magAmmo;
    const load = Math.min(needed, slot.reserveAmmo);
    slot.magAmmo += load;
    slot.reserveAmmo -= load;
  }

  private startMedkit(s: Survivor): void {
    if (s.medkits <= 0 || s.hp >= s.maxHp || s.healTimer > 0) return;
    s.healTimer = s.healDuration;
    if (s.isPlayer) {
      sound.click();
      this.addFloatingText(s.x, s.y - 26, 'HEALING...', '#6ee7b7', 0.95);
    }
  }

  private deployGlooWall(s: Survivor, count = 1, free = false): void {
    if (!free && s.glooWalls <= 0) return;
    if (!free) s.glooWalls -= 1;

    const offsets = count === 2 ? [-0.45, 0.45] : [0];
    for (const off of offsets) {
      const ang = s.angle + off;
      const dist = 56;
      this.glooWalls.push({
        id: this.nextEntityId++,
        ownerId: s.id,
        x: s.x + Math.cos(ang) * dist,
        y: s.y + Math.sin(ang) * dist,
        angle: ang,
        width: 82,
        hp: 210,
        maxHp: 210,
        life: 16,
        color: s.isPlayer ? '#06b6d4' : '#38bdf8',
        createdAt: this.time,
      });
    }
    this.spawnBurst(s.x + Math.cos(s.angle) * 52, s.y + Math.sin(s.angle) * 52, '#67e8f9', 12, 130);
    if (s.isPlayer) sound.glooWall();
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let removed = false;

      // Hit Gloo Walls
      for (const wall of this.glooWalls) {
        const cos = Math.cos(-wall.angle);
        const sin = Math.sin(-wall.angle);
        const lx = (p.x - wall.x) * cos - (p.y - wall.y) * sin;
        const ly = (p.x - wall.x) * sin + (p.y - wall.y) * cos;
        if (Math.abs(lx) <= 13 && Math.abs(ly) <= wall.width / 2) {
          wall.hp -= p.damage;
          this.spawnBurst(p.x, p.y, '#67e8f9', 4, 120);
          removed = true;
          break;
        }
      }
      if (removed) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit Obstacles & destructible crates
      for (let oi = this.world.obstacles.length - 1; oi >= 0; oi--) {
        const obs = this.world.obstacles[oi];
        if (!obs.blocksBullets) continue;
        let hit = false;
        if (obs.radius > 0) {
          hit = Math.hypot(p.x - obs.x, p.y - obs.y) <= obs.radius;
        } else if (obs.w && obs.h) {
          hit = pointHitsRect(p.x, p.y, obs.x, obs.y, obs.w, obs.h);
        }
        if (hit) {
          this.spawnBurst(p.x, p.y, '#fde68a', 4, 110);
          if (obs.kind === 'crate' && obs.hp !== undefined) {
            obs.hp -= p.damage;
            if (obs.hp <= 0) {
              this.spawnCrateDrop(obs);
              this.world.obstacles.splice(oi, 1);
            }
          }
          removed = true;
          break;
        }
      }
      if (removed) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Hit Survivors
      for (const s of this.survivors) {
        if (!s.alive || s.dropping || s.id === p.ownerId) continue;
        if (Math.hypot(p.x - s.x, p.y - s.y) <= s.radius + 4) {
          const isCrit = Math.random() < p.critChance;
          const totalDmg = Math.round(p.damage * (isCrit ? 1.55 : 1));
          this.applyDamage(s, totalDmg, p, isCrit);
          removed = true;
          break;
        }
      }
      if (removed) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnCrateDrop(obs: Obstacle): void {
    this.spawnBurst(obs.x, obs.y, '#f59e0b', 14, 170);
    const roll = Math.random();
    if (roll < 0.35) {
      this.world.loot.push({ id: this.nextEntityId++, kind: 'ammo', x: obs.x, y: obs.y, amount: 30, bobPhase: 0 });
    } else if (roll < 0.65) {
      this.world.loot.push({ id: this.nextEntityId++, kind: 'gloo', x: obs.x, y: obs.y, amount: 2, bobPhase: 0 });
    } else {
      this.world.loot.push({ id: this.nextEntityId++, kind: 'medkit', x: obs.x, y: obs.y, amount: 1, bobPhase: 0 });
    }
  }

  private applyDamage(
    target: Survivor,
    dmg: number,
    proj: Projectile,
    isCrit: boolean
  ): void {
    let remaining = dmg;
    let absorbed = 0;
    if (target.shield > 0) {
      absorbed = Math.min(target.shield, Math.round(remaining * 0.6));
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    target.hp -= remaining;
    target.hitFlash = 0.1;

    const owner = this.survivors.find((s) => s.id === proj.ownerId) || null;
    if (owner) {
      owner.damageDealt += dmg;
    }

    this.spawnBurst(proj.x, proj.y, absorbed > 0 ? '#38bdf8' : isCrit ? '#facc15' : '#fb7185', 5, 130);

    if (owner && owner.isPlayer) {
      this.hitMarkerTimer = 0.18;
      this.hitMarkerCrit = isCrit;
      sound.hit(isCrit);
      this.addFloatingText(
        target.x + (Math.random() - 0.5) * 14,
        target.y - 22,
        isCrit ? `${dmg}!` : `${dmg}`,
        isCrit ? '#facc15' : absorbed > 0 ? '#7dd3fc' : '#ffffff',
        isCrit ? 1.3 : 1.0
      );
    }

    if (target.isPlayer) {
      this.damageFlash = Math.min(0.75, this.damageFlash + 0.35);
      this.shakeMag = Math.max(this.shakeMag, 4.5);
    }

    if (target.hp <= 0) {
      this.eliminateSurvivor(target, owner, WEAPONS[proj.weaponId].name);
    }
  }

  private eliminateSurvivor(
    victim: Survivor,
    killer: Survivor | null,
    weaponLabel: string
  ): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.hp = 0;

    // Record player placement right when eliminated
    if (victim.isPlayer) {
      this.placement = this.survivors.filter((s) => s.alive).length + 1;
    }

    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      if (killer.isPlayer) {
        this.hitstopTimer = 0.045;
        this.shakeMag = Math.max(this.shakeMag, 8.5);
        this.coinsThisMatch += 30;
        sound.eliminate();
        this.addFloatingText(victim.x, victim.y - 36, 'ELIMINATED!', '#facc15', 1.35);
      }
    }

    // Celebratory elimination burst + loot drop bag
    this.spawnRing(victim.x, victim.y, '#fb7185', 12, 68, 0.45);
    this.spawnBurst(victim.x, victim.y, victim.jacketColor, 18, 220);

    const bestW = victim.weapons[0];
    if (bestW) {
      this.world.loot.push({
        id: this.nextEntityId++,
        kind: 'weapon',
        x: victim.x - 16,
        y: victim.y,
        weaponId: bestW.id,
        rarity: bestW.rarity,
        amount: 1,
        bobPhase: 0,
      });
    }
    this.world.loot.push(
      { id: this.nextEntityId++, kind: 'ammo', x: victim.x + 18, y: victim.y + 8, amount: 30, bobPhase: 1 },
      { id: this.nextEntityId++, kind: 'medkit', x: victim.x, y: victim.y - 18, amount: 1, bobPhase: 2 },
      { id: this.nextEntityId++, kind: 'gloo', x: victim.x + 10, y: victim.y - 14, amount: 2, bobPhase: 3 }
    );

    this.killFeed.unshift({
      id: this.nextEntityId++,
      killer: killer ? killer.name : 'Zone',
      victim: victim.name,
      weapon: weaponLabel,
      isPlayerInvolved: Boolean(victim.isPlayer || killer?.isPlayer),
      timestamp: this.time,
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
    this.pushHud();
  }

  private checkLootPickup(s: Survivor): void {
    for (let i = this.world.loot.length - 1; i >= 0; i--) {
      const item = this.world.loot[i];
      if (Math.hypot(item.x - s.x, item.y - s.y) > s.radius + 18) continue;

      let picked = false;
      if (item.kind === 'ammo') {
        for (const w of s.weapons) {
          w.reserveAmmo += Math.round(item.amount * (w.id === 'sniper' ? 0.35 : w.id === 'shotgun' ? 0.45 : 1));
        }
        picked = true;
        if (s.isPlayer) this.addFloatingText(s.x, s.y - 24, `+${item.amount} AMMO`, '#fde047', 0.9);
      } else if (item.kind === 'medkit') {
        s.medkits += item.amount;
        picked = true;
        if (s.isPlayer) this.addFloatingText(s.x, s.y - 24, `+${item.amount} MEDKIT`, '#34d399', 0.95);
      } else if (item.kind === 'gloo') {
        s.glooWalls += item.amount;
        picked = true;
        if (s.isPlayer) this.addFloatingText(s.x, s.y - 24, `+${item.amount} GLOO`, '#67e8f9', 0.95);
      } else if (item.kind === 'vest') {
        if (s.shield < s.maxShield) {
          s.shield = Math.min(s.maxShield, s.shield + item.amount);
          picked = true;
          if (s.isPlayer) this.addFloatingText(s.x, s.y - 24, `+${item.amount} SHIELD`, '#60a5fa', 0.95);
        }
      } else if (item.kind === 'coin') {
        picked = true;
        if (s.isPlayer) {
          this.coinsThisMatch += item.amount;
          this.addFloatingText(s.x, s.y - 24, `+${item.amount} COINS`, '#facc15', 1.0);
        }
      } else if (item.kind === 'weapon' && item.weaponId) {
        const rarity = item.rarity || 'common';
        // Auto-equip empty slot or strictly upgrade same weapon
        const existingIdx = s.weapons.findIndex((w) => w.id === item.weaponId);
        if (existingIdx >= 0) {
          if (RARITY_ORDER[rarity] > RARITY_ORDER[s.weapons[existingIdx].rarity]) {
            s.weapons[existingIdx] = makeWeaponSlot(item.weaponId, rarity);
            picked = true;
            if (s.isPlayer) this.addFloatingText(s.x, s.y - 26, `UPGRADED ${WEAPONS[item.weaponId].name}`, '#facc15', 1.05);
          }
        } else if (s.weapons.length < (s.isPlayer ? 4 : 2)) {
          s.weapons.push(makeWeaponSlot(item.weaponId, rarity));
          picked = true;
          if (s.isPlayer) this.addFloatingText(s.x, s.y - 26, WEAPONS[item.weaponId].name, '#fde047', 1.0);
        }
      }

      if (picked) {
        this.world.loot.splice(i, 1);
        if (s.isPlayer) sound.pickup();
      }
    }
  }

  private finishMatch(won: boolean): void {
    if (this.matchProgressSaved) return;
    this.matchProgressSaved = true;
    this.gameState = won ? 'VICTORY' : 'GAME_OVER';
    this.mouseDown = false;
    this.touchFiring = false;
    if (won) {
      this.placement = 1;
      this.coinsThisMatch += 120;
      sound.victory();
      if (this.player) {
        this.spawnBurst(this.player.x, this.player.y, '#facc15', 36, 260);
        this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 24, 210);
      }
    } else {
      sound.defeat();
    }

    const p = this.player;
    const kills = p ? p.kills : 0;
    const score =
      kills * 150 +
      this.shrinesClaimedByPlayer * 250 +
      (won ? 600 : Math.max(0, 16 - this.placement) * 25) +
      Math.round(this.survivalTime * 2);

    saveMatchProgress({
      won,
      kills,
      placement: this.placement,
      shrines: this.shrinesClaimedByPlayer,
      coinsEarned: this.coinsThisMatch,
      score,
    });
    this.pushHud();
  }

  private showBanner(text: string): void {
    this.zoneWarningBanner = text;
    this.zoneBannerTimer = 3.2;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 3.5 + Math.random() * 4,
        endSize: 0.6,
        life: 0.28 + Math.random() * 0.24,
        maxLife: 0.52,
        color,
        alpha: 0.95,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, start: number, end: number, life: number): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: start,
      endSize: end,
      life,
      maxLife: life,
      color,
      alpha: 0.9,
      ring: true,
    });
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -54,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= 0.92;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateAmbientMotes(dt: number): void {
    for (const m of this.ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > WORLD_SIZE) m.x -= WORLD_SIZE;
      if (m.y > WORLD_SIZE) m.y -= WORLD_SIZE;
    }
  }

  private getNearbyPrompt(): string | null {
    if (!this.player || !this.player.alive || this.player.dropping) return null;
    const p = this.player;

    for (const sh of this.world.shrines) {
      if (!sh.claimed && Math.hypot(sh.x - p.x, sh.y - p.y) < sh.radius + 54) {
        return `Hold inside ${sh.name} · ${Math.round(sh.progress * 100)}%`;
      }
    }

    for (const l of this.world.loot) {
      if (l.kind === 'weapon' && l.weaponId && Math.hypot(l.x - p.x, l.y - p.y) < 52) {
        return `Press F to equip ${WEAPONS[l.weaponId].name} (${l.rarity})`;
      }
    }

    return null;
  }

  private getActiveLandmark(): string {
    if (!this.player) return 'Metro City';
    let best = this.world.landmarks[0];
    let bestD = Infinity;
    for (const lm of this.world.landmarks) {
      const d = Math.hypot(this.player.x - lm.x, this.player.y - lm.y);
      if (d < bestD) {
        bestD = d;
        best = lm;
      }
    }
    return bestD < 460 ? best.name : 'City Streets';
  }

  private renderFrame(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
    const shakeY = (Math.random() - 0.5) * this.shakeMag * 2;

    this.renderer.render(this.ctx, w, h, {
      world: this.world,
      survivors: this.survivors,
      player: this.player,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      ambientMotes: this.ambientMotes,
      glooWalls: this.glooWalls,
      airdrops: this.airdrops,
      plane: this.plane,
      safeZone: this.safeZone,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      zoom: this.zoom,
      shakeX,
      shakeY,
      time: this.time,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerCrit: this.hitMarkerCrit,
      damageFlash: this.damageFlash,
    });

    if (this.minimapCanvas) {
      const mctx = this.minimapCanvas.getContext('2d');
      if (mctx) {
        this.renderer.renderMinimap(
          mctx,
          this.minimapCanvas.width,
          this.world,
          this.player,
          this.safeZone,
          this.airdrops,
          this.survivors
        );
      }
    }
  }

  private pushHud(): void {
    const p = this.player;
    const aliveCount = this.survivors.filter((s) => s.alive).length;
    const activeSlot = p?.weapons[p.activeSlot];
    const outsideZone = p
      ? Math.hypot(p.x - this.safeZone.cx, p.y - this.safeZone.cy) > this.safeZone.radius
      : false;

    this.onHudUpdate({
      gameState: this.gameState,
      mode: this.mode,
      heroId: this.heroId,
      hp: p ? Math.max(0, Math.round(p.hp)) : HEROES[this.heroId].maxHp,
      maxHp: p ? p.maxHp : HEROES[this.heroId].maxHp,
      shield: p ? Math.max(0, Math.round(p.shield)) : 0,
      maxShield: p ? p.maxShield : 100,
      aliveCount,
      totalCount: this.survivors.length || (this.mode === 'blitz' ? 12 : 16),
      kills: p ? p.kills : 0,
      damageDealt: p ? Math.round(p.damageDealt) : 0,
      shrinesClaimed: this.shrinesClaimedByPlayer,
      totalShrines: this.world.shrines.length,
      coinsThisMatch: this.coinsThisMatch,
      placement: this.placement,
      survivalTime: this.survivalTime,
      weapons: p ? p.weapons.map((w) => ({ ...w })) : [],
      activeSlot: p ? p.activeSlot : 0,
      reloading: Boolean(p?.reloading),
      reloadProgress: p && p.reloading ? 1 - p.reloadTimer / p.reloadDuration : 0,
      medkits: p ? p.medkits : 0,
      glooWalls: p ? p.glooWalls : 0,
      healing: Boolean(p && p.healTimer > 0),
      healProgress: p && p.healTimer > 0 ? 1 - p.healTimer / p.healDuration : 0,
      skillCooldown: p ? Math.max(0, p.skillCooldown) : 0,
      skillMaxCooldown: HEROES[this.heroId].skillCooldown,
      skillName: HEROES[this.heroId].skillName,
      zonePhase: this.safeZone.phase,
      zoneState: this.safeZone.state,
      zoneTimer: Math.max(0, Math.ceil(this.safeZone.timer)),
      outsideZone,
      dropping: Boolean(p?.dropping),
      altitude: p ? p.altitude : 0,
      killFeed: [...this.killFeed],
      nearbyPrompt: this.getNearbyPrompt(),
      muted: sound.isMuted(),
      zoneWarningBanner: this.zoneWarningBanner,
      activeWeaponName: activeSlot ? WEAPONS[activeSlot.id].name : 'Solar AR',
      activeWeaponRarity: activeSlot ? activeSlot.rarity : 'common',
      activeLandmark: this.getActiveLandmark(),
      hitMarkerTimer: this.hitMarkerTimer,
    });
  }
}
