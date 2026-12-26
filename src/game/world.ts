import {
  Bridge,
  JumpPad,
  Landmark,
  LootItem,
  Obstacle,
  Rarity,
  SunShrine,
  WaterPool,
  WeaponId,
  WORLD_SIZE,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pointInPolygon(
  px: number,
  py: number,
  pts: Array<{ x: number; y: number }>
): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function generateWorld(seed = Date.now()): import('./types').WorldData {
  const rng = mulberry32(seed);
  const cx = WORLD_SIZE / 2;
  const cy = WORLD_SIZE / 2;

  // Modern coastal peninsula concrete seawall & sandy harbor edge
  const beachPoints: Array<{ x: number; y: number }> = [];
  const islandPoints: Array<{ x: number; y: number }> = [];
  const numPts = 48;
  for (let i = 0; i < numPts; i++) {
    const a = (i / numPts) * Math.PI * 2;
    const cornerBoost = Math.pow(Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), -0.22);
    const outerR = Math.min(1440, 1260 * cornerBoost + Math.sin(a * 4) * 38);
    const innerR = outerR - 64;
    beachPoints.push({
      x: cx + Math.cos(a) * outerR,
      y: cy + Math.sin(a) * outerR,
    });
    islandPoints.push({
      x: cx + Math.cos(a) * innerR,
      y: cy + Math.sin(a) * innerR,
    });
  }

  // 5 Iconic sunlit real-city landmarks
  const landmarks: Landmark[] = [
    {
      id: 'plaza',
      name: 'Metro Plaza',
      subtitle: 'Central square & fountain',
      x: cx,
      y: cy,
      color: '#0ea5e9',
    },
    {
      id: 'skyline',
      name: 'Skyline District',
      subtitle: 'Glass towers & helipads',
      x: cx - 560,
      y: cy - 520,
      color: '#3b82f6',
    },
    {
      id: 'park',
      name: 'Sakura Park',
      subtitle: 'Blossoms & urban pond',
      x: cx + 580,
      y: cy - 500,
      color: '#ec4899',
    },
    {
      id: 'harbor',
      name: 'Harbor Bayfront',
      subtitle: 'Coastal marina & cargo',
      x: cx - 560,
      y: cy + 540,
      color: '#06b6d4',
    },
    {
      id: 'boulevard',
      name: 'Civic Boulevard',
      subtitle: 'High-rises & transit hub',
      x: cx + 560,
      y: cy + 520,
      color: '#f59e0b',
    },
  ];

  // Sparkling urban bayfront canals / park ponds
  const waterPools: WaterPool[] = [
    { x: cx - 560, y: cy + 680, rx: 240, ry: 115, angle: 0 },
    { x: cx + 580, y: cy - 500, rx: 145, ry: 95, angle: 0.15 },
    { x: cx - 980, y: cy + 20, rx: 110, ry: 210, angle: 0 },
  ];

  // Modern concrete suspension-style bridges
  const bridges: Bridge[] = [
    { x: cx - 560, y: cy + 680, w: 320, h: 72, angle: 0 },
    { x: cx + 580, y: cy - 500, w: 230, h: 56, angle: 0.15 },
    { x: cx - 980, y: cy + 20, w: 260, h: 72, angle: 0 },
  ];

  // Real city avenue grid (stored in decorPaths for clean rendering & minimap!)
  const decorPaths: Array<Array<{ x: number; y: number }>> = [
    // Main West–East Grand Avenue
    [{ x: cx - 1280, y: cy }, { x: cx + 1280, y: cy }],
    // North Avenue
    [{ x: cx - 1220, y: cy - 520 }, { x: cx + 1220, y: cy - 520 }],
    // South Harbor Drive
    [{ x: cx - 1220, y: cy + 520 }, { x: cx + 1220, y: cy + 520 }],
    // Central North–South Boulevard
    [{ x: cx, y: cy - 1260 }, { x: cx, y: cy + 1260 }],
    // West Tower Avenue
    [{ x: cx - 560, y: cy - 1200 }, { x: cx - 560, y: cy + 1200 }],
    // East Park Avenue
    [{ x: cx + 560, y: cy - 1200 }, { x: cx + 560, y: cy + 1200 }],
  ];

  const obstacles: Obstacle[] = [];
  let obsId = 1;

  const isOnRoad = (x: number, y: number, pad = 74): boolean => {
    const horiz = [cy - 520, cy, cy + 520];
    const vert = [cx - 560, cx, cx + 560];
    for (const ry of horiz) {
      if (Math.abs(y - ry) < pad) return true;
    }
    for (const rx of vert) {
      if (Math.abs(x - rx) < pad) return true;
    }
    return false;
  };

  const isTooCloseToExisting = (x: number, y: number, minDist: number): boolean => {
    for (const o of obstacles) {
      const r = o.radius > 0 ? o.radius : Math.max(o.w || 40, o.h || 40) * 0.56;
      if (Math.hypot(x - o.x, y - o.y) < r + minDist) return true;
    }
    return false;
  };

  // --- 1. Central Metro Plaza Fountain & Street Cafes ---
  obstacles.push({
    id: obsId++,
    kind: 'fountain',
    x: cx,
    y: cy,
    radius: 58,
    color: '#0ea5e9',
    accent: '#e2e8f0',
    blocksBullets: true,
  });

  const plazaKiosks = [
    { dx: -165, dy: -165, c: '#0284c7' },
    { dx: 165, dy: -165, c: '#f97316' },
    { dx: -165, dy: 165, c: '#10b981' },
    { dx: 165, dy: 165, c: '#e11d48' },
  ];
  for (const k of plazaKiosks) {
    obstacles.push({
      id: obsId++,
      kind: 'kiosk',
      x: cx + k.dx,
      y: cy + k.dy,
      radius: 0,
      w: 68,
      h: 44,
      color: k.c,
      accent: '#f8fafc',
      blocksBullets: true,
    });
  }

  // --- 2. City Block Skyscrapers & Contemporary Glass Towers ---
  const blockCenters = [
    { x: cx - 280, y: cy - 260 },
    { x: cx + 280, y: cy - 260 },
    { x: cx - 280, y: cy + 260 },
    { x: cx + 280, y: cy + 260 },
    // NW Skyline District (tall dramatic towers)
    { x: cx - 840, y: cy - 260 },
    { x: cx - 840, y: cy - 780 },
    { x: cx - 280, y: cy - 780 },
    // SE Civic Boulevard (colorful modern residences)
    { x: cx + 840, y: cy + 260 },
    { x: cx + 840, y: cy + 780 },
    { x: cx + 280, y: cy + 780 },
    // SW Harbor blocks
    { x: cx - 840, y: cy + 260 },
    { x: cx - 280, y: cy + 780 },
    // NE Park flanking high-rises
    { x: cx + 280, y: cy - 780 },
    { x: cx + 840, y: cy - 260 },
  ];

  const towerPalette = [
    { roof: '#cbd5e1', trim: '#0284c7' }, // Sky glass tower
    { roof: '#94a3b8', trim: '#0f172a' }, // Sleek graphite tower
    { roof: '#e2e8f0', trim: '#f97316' }, // Terracotta-accent apartment
    { roof: '#bae6fd', trim: '#0369a1' }, // Azure office HQ
    { roof: '#fde68a', trim: '#d97706' }, // Warm limestone hotel
    { roof: '#a7f3d0', trim: '#059669' }, // Eco-glass residence
    { roof: '#fecdd3', trim: '#e11d48' }, // Coral condo tower
  ];

  blockCenters.forEach((bc, idx) => {
    const pal = towerPalette[idx % towerPalette.length];
    const isTwin = idx < 4;
    if (isTwin) {
      // Leave wide sunlit courtyards around Metro Plaza
      obstacles.push({
        id: obsId++,
        kind: 'tower',
        x: bc.x + (bc.x < cx ? -48 : 48),
        y: bc.y + (bc.y < cy ? -38 : 38),
        radius: 0,
        w: 142,
        h: 112,
        color: pal.roof,
        accent: pal.trim,
        blocksBullets: true,
        angle: idx % 2, // flags helipad rendering on alternating towers
      });
    } else {
      obstacles.push({
        id: obsId++,
        kind: 'tower',
        x: bc.x,
        y: bc.y,
        radius: 0,
        w: 158 + (idx % 2) * 28,
        h: 128 + (idx % 3) * 14,
        color: pal.roof,
        accent: pal.trim,
        blocksBullets: true,
        angle: idx % 3 === 0 ? 1 : 0,
      });
    }
  });

  // --- 3. Realistic Parked City Cars & Transit Buses along avenues ---
  const carColors = ['#f8fafc', '#ef4444', '#2563eb', '#facc15', '#10b981', '#f97316', '#475569'];
  const carSpots: Array<{ x: number; y: number; horizontal: boolean; isBus?: boolean }> = [
    // East–West central avenue
    { x: cx - 360, y: cy - 36, horizontal: true },
    { x: cx + 360, y: cy + 36, horizontal: true },
    { x: cx - 760, y: cy + 36, horizontal: true, isBus: true },
    { x: cx + 760, y: cy - 36, horizontal: true },
    // North avenue
    { x: cx - 260, y: cy - 552, horizontal: true },
    { x: cx + 260, y: cy - 488, horizontal: true },
    { x: cx - 800, y: cy - 552, horizontal: true },
    // South harbor drive
    { x: cx - 240, y: cy + 488, horizontal: true },
    { x: cx + 310, y: cy + 552, horizontal: true, isBus: true },
    { x: cx + 790, y: cy + 488, horizontal: true },
    // North–South avenues
    { x: cx - 36, y: cy - 330, horizontal: false },
    { x: cx + 36, y: cy + 330, horizontal: false },
    { x: cx - 592, y: cy - 260, horizontal: false },
    { x: cx - 528, y: cy + 280, horizontal: false },
    { x: cx + 528, y: cy - 270, horizontal: false },
    { x: cx + 592, y: cy + 260, horizontal: false, isBus: true },
    { x: cx - 36, y: cy + 780, horizontal: false },
    { x: cx + 36, y: cy - 780, horizontal: false },
  ];

  carSpots.forEach((spot, i) => {
    if (spot.isBus) {
      obstacles.push({
        id: obsId++,
        kind: 'bus',
        x: spot.x,
        y: spot.y,
        radius: 0,
        w: spot.horizontal ? 114 : 46,
        h: spot.horizontal ? 46 : 114,
        color: i % 2 === 0 ? '#0284c7' : '#f59e0b',
        accent: '#f8fafc',
        blocksBullets: true,
        angle: spot.horizontal ? 0 : Math.PI / 2,
      });
    } else {
      obstacles.push({
        id: obsId++,
        kind: 'car',
        x: spot.x,
        y: spot.y,
        radius: 0,
        w: spot.horizontal ? 68 : 36,
        h: spot.horizontal ? 36 : 68,
        color: carColors[i % carColors.length],
        accent: '#0f172a',
        blocksBullets: true,
        angle: spot.horizontal ? 0 : Math.PI / 2,
      });
    }
  });

  // --- 4. Harbor Bayfront Industrial Shipping Containers ---
  const containerDefs = [
    { x: cx - 720, y: cy + 400, c: '#ea580c', horiz: true },
    { x: cx - 420, y: cy + 400, c: '#0284c7', horiz: true },
    { x: cx - 730, y: cy + 625, c: '#10b981', horiz: true },
    { x: cx - 395, y: cy + 625, c: '#e11d48', horiz: true },
  ];
  for (const cd of containerDefs) {
    obstacles.push({
      id: obsId++,
      kind: 'container',
      x: cd.x,
      y: cd.y,
      radius: 0,
      w: cd.horiz ? 88 : 38,
      h: cd.horiz ? 38 : 88,
      color: cd.c,
      accent: '#f8fafc',
      blocksBullets: true,
    });
  }

  // --- 5. 4 Interactive City Energy Relay Beacons (Adventure Objectives) ---
  const shrines: SunShrine[] = [
    { id: 1, name: 'Skyline Relay', x: cx - 560, y: cy - 520, radius: 42, progress: 0, claimed: false, glowPhase: 0 },
    { id: 2, name: 'Sakura Relay', x: cx + 580, y: cy - 330, radius: 42, progress: 0, claimed: false, glowPhase: 1.4 },
    { id: 3, name: 'Harbor Relay', x: cx - 560, y: cy + 520, radius: 42, progress: 0, claimed: false, glowPhase: 2.8 },
    { id: 4, name: 'Civic Relay', x: cx + 560, y: cy + 520, radius: 42, progress: 0, claimed: false, glowPhase: 4.1 },
  ];

  // --- 6. 8 Street Jump Pads for fast rooftop-to-avenue combat traversal ---
  const jumpPads: JumpPad[] = [
    { id: 1, x: cx - 220, y: cy, radius: 28, angle: Math.PI, power: 720, cooldownByEntity: {} },
    { id: 2, x: cx + 220, y: cy, radius: 28, angle: 0, power: 720, cooldownByEntity: {} },
    { id: 3, x: cx, y: cy - 220, radius: 28, angle: -Math.PI / 2, power: 720, cooldownByEntity: {} },
    { id: 4, x: cx, y: cy + 220, radius: 28, angle: Math.PI / 2, power: 720, cooldownByEntity: {} },
    { id: 5, x: cx - 720, y: cy - 520, radius: 28, angle: 0, power: 740, cooldownByEntity: {} },
    { id: 6, x: cx + 740, y: cy - 520, radius: 28, angle: Math.PI, power: 740, cooldownByEntity: {} },
    { id: 7, x: cx - 700, y: cy + 520, radius: 28, angle: 0, power: 740, cooldownByEntity: {} },
    { id: 8, x: cx + 700, y: cy + 520, radius: 28, angle: Math.PI, power: 740, cooldownByEntity: {} },
  ];

  // Destructible supply crates tucked near plaza corners & alleys
  for (let i = 0; i < 28; i++) {
    const lm = landmarks[i % landmarks.length];
    const a = rng() * Math.PI * 2;
    const d = 110 + rng() * 210;
    const x = lm.x + Math.cos(a) * d;
    const y = lm.y + Math.sin(a) * d;
    if (
      !isOnRoad(x, y, 58) &&
      !isTooCloseToExisting(x, y, 42) &&
      !shrines.some((s) => Math.hypot(x - s.x, y - s.y) < 88) &&
      !jumpPads.some((p) => Math.hypot(x - p.x, y - p.y) < 70)
    ) {
      obstacles.push({
        id: obsId++,
        kind: 'crate',
        x,
        y,
        radius: 0,
        w: 38,
        h: 38,
        color: rng() > 0.5 ? '#f97316' : '#0284c7',
        accent: '#f8fafc',
        blocksBullets: true,
        hp: 100,
        maxHp: 100,
      });
    }
  }

  // City boulevard palm trees & Sakura Park cherry blossoms
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rng() * 0.18;
    const dist = 165 + rng() * 195;
    const x = cx + 580 + Math.cos(a) * dist;
    const y = cy - 500 + Math.sin(a) * dist;
    if (!isOnRoad(x, y, 66) && !isTooCloseToExisting(x, y, 48)) {
      obstacles.push({
        id: obsId++,
        kind: 'sakura_tree',
        x,
        y,
        radius: 17,
        canopyRadius: 42 + rng() * 12,
        color: rng() > 0.35 ? '#f472b6' : '#fb7185',
        accent: '#fce7f3',
        blocksBullets: true,
        swayOffset: rng() * Math.PI * 2,
      });
    }
  }

  // Palm trees lining the coastal waterfront promenade
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const dist = 1090 + rng() * 90;
    const x = cx + Math.cos(a) * dist;
    const y = cy + Math.sin(a) * dist;
    if (
      pointInPolygon(x, y, islandPoints) &&
      !isOnRoad(x, y, 76) &&
      !isTooCloseToExisting(x, y, 56)
    ) {
      obstacles.push({
        id: obsId++,
        kind: 'palm',
        x,
        y,
        radius: 15,
        canopyRadius: 46 + rng() * 10,
        color: '#22c55e',
        accent: '#86efac',
        blocksBullets: true,
        swayOffset: rng() * Math.PI * 2,
      });
    }
  }

  // Park flowers inside Sakura Park & Metro Plaza planters
  const decorFlowers: Array<{ x: number; y: number; color: string; r: number }> = [];
  const flowerColors = ['#f472b6', '#fbcfe8', '#fde047', '#38bdf8', '#fb923c', '#ffffff'];
  for (let i = 0; i < 160; i++) {
    const isPark = i < 120;
    const baseX = isPark ? cx + 580 : cx;
    const baseY = isPark ? cy - 500 : cy;
    const a = rng() * Math.PI * 2;
    const d = isPark ? 90 + rng() * 340 : 120 + rng() * 120;
    const x = baseX + Math.cos(a) * d;
    const y = baseY + Math.sin(a) * d;
    if (!isOnRoad(x, y, 60)) {
      decorFlowers.push({
        x,
        y,
        color: flowerColors[Math.floor(rng() * flowerColors.length)],
        r: 2.5 + rng() * 3.2,
      });
    }
  }

  // Generous high-energy loot along city avenues & landmarks
  const loot: LootItem[] = [];
  let lootId = 1;
  const weaponPool: WeaponId[] = ['ar', 'smg', 'shotgun', 'sniper'];
  const pickRarity = (boost = false): Rarity => {
    const r = rng();
    if (boost) {
      if (r < 0.25) return 'legendary';
      if (r < 0.65) return 'epic';
      return 'rare';
    }
    if (r < 0.1) return 'legendary';
    if (r < 0.3) return 'epic';
    if (r < 0.62) return 'rare';
    return 'common';
  };

  for (const lm of landmarks) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rng() * 0.35;
      const d = 95 + rng() * 185;
      const x = lm.x + Math.cos(a) * d;
      const y = lm.y + Math.sin(a) * d;
      if (!pointInPolygon(x, y, beachPoints) || isTooCloseToExisting(x, y, 24)) continue;
      if (i % 3 === 0) {
        loot.push({
          id: lootId++,
          kind: 'weapon',
          x,
          y,
          weaponId: weaponPool[Math.floor(rng() * weaponPool.length)],
          rarity: pickRarity(lm.id === 'skyline'),
          amount: 1,
          bobPhase: rng() * Math.PI * 2,
        });
      } else if (i % 3 === 1) {
        const sub = rng();
        loot.push({
          id: lootId++,
          kind: sub < 0.35 ? 'medkit' : sub < 0.7 ? 'gloo' : 'vest',
          x,
          y,
          amount: sub < 0.35 ? 1 : sub < 0.7 ? 2 : 45,
          bobPhase: rng() * Math.PI * 2,
        });
      } else {
        loot.push({
          id: lootId++,
          kind: 'ammo',
          x,
          y,
          amount: 32,
          bobPhase: rng() * Math.PI * 2,
        });
      }
    }
  }

  for (let i = 0; i < 50; i++) {
    const a = rng() * Math.PI * 2;
    const d = 160 + Math.sqrt(rng()) * 940;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    if (!pointInPolygon(x, y, islandPoints) || isTooCloseToExisting(x, y, 26)) continue;
    const roll = rng();
    if (roll < 0.3) {
      loot.push({
        id: lootId++,
        kind: 'weapon',
        x,
        y,
        weaponId: weaponPool[Math.floor(rng() * weaponPool.length)],
        rarity: pickRarity(false),
        amount: 1,
        bobPhase: rng() * Math.PI * 2,
      });
    } else if (roll < 0.5) {
      loot.push({ id: lootId++, kind: 'ammo', x, y, amount: 28, bobPhase: rng() * Math.PI * 2 });
    } else if (roll < 0.68) {
      loot.push({ id: lootId++, kind: 'gloo', x, y, amount: 2, bobPhase: rng() * Math.PI * 2 });
    } else if (roll < 0.84) {
      loot.push({ id: lootId++, kind: 'medkit', x, y, amount: 1, bobPhase: rng() * Math.PI * 2 });
    } else {
      loot.push({ id: lootId++, kind: 'vest', x, y, amount: 40, bobPhase: rng() * Math.PI * 2 });
    }
  }

  return {
    size: WORLD_SIZE,
    islandCenterX: cx,
    islandCenterY: cy,
    islandPoints,
    beachPoints,
    waterPools,
    bridges,
    landmarks,
    obstacles,
    shrines,
    jumpPads,
    loot,
    decorFlowers,
    decorPaths,
  };
}
