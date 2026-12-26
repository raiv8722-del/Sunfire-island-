import {
  Airdrop,
  AmbientMote,
  FloatingText,
  GlooWall,
  LootItem,
  Obstacle,
  Particle,
  PlaneFlyover,
  Projectile,
  RARITY_COLOR,
  SafeZone,
  Survivor,
  WEAPONS,
  WORLD_SIZE,
  WorldData,
} from './types';

export interface RenderState {
  world: WorldData;
  survivors: Survivor[];
  player: Survivor | null;
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  ambientMotes: AmbientMote[];
  glooWalls: GlooWall[];
  airdrops: Airdrop[];
  plane: PlaneFlyover | null;
  safeZone: SafeZone;
  cameraX: number;
  cameraY: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
  time: number;
  mouseWorldX: number;
  mouseWorldY: number;
  hitMarkerTimer: number;
  hitMarkerCrit: boolean;
  damageFlash: number;
}

const TERRAIN_TEX_SIZE = 1600;
const TERRAIN_SCALE = TERRAIN_TEX_SIZE / WORLD_SIZE;

function tracePoly(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  scale = 1
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * scale, pts[i].y * scale);
  }
  ctx.closePath();
}

export class GameRenderer {
  private terrainCanvas: HTMLCanvasElement | null = null;
  private cachedWorldRef: WorldData | null = null;

  public ensureTerrainCache(world: WorldData): void {
    if (this.cachedWorldRef === world && this.terrainCanvas) return;
    this.cachedWorldRef = world;

    const canvas = document.createElement('canvas');
    canvas.width = TERRAIN_TEX_SIZE;
    canvas.height = TERRAIN_TEX_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = TERRAIN_SCALE;
    const cx = world.islandCenterX;
    const cy = world.islandCenterY;

    // 1. Sparkling coastal harbor ocean
    const oceanGrad = ctx.createRadialGradient(
      cx * s,
      cy * s,
      200 * s,
      cx * s,
      cy * s,
      1800 * s
    );
    oceanGrad.addColorStop(0, '#0ea5e9');
    oceanGrad.addColorStop(0.55, '#0284c7');
    oceanGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, TERRAIN_TEX_SIZE, TERRAIN_TEX_SIZE);

    // 2. Concrete coastal seawall & sandy marina promenade
    ctx.save();
    tracePoly(ctx, world.beachPoints, s);
    ctx.lineWidth = 42 * s;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = '#94a3b8';
    ctx.stroke();
    ctx.restore();

    // 3. Modern City Ground Base (clean sunlit urban concrete & district tints)
    ctx.save();
    tracePoly(ctx, world.islandPoints, s);
    ctx.clip();

    // Clean warm-light urban concrete base
    ctx.fillStyle = '#d6dde6';
    ctx.fillRect(0, 0, TERRAIN_TEX_SIZE, TERRAIN_TEX_SIZE);

    // Subtle concrete slab grid
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
    ctx.lineWidth = 1;
    const slab = 80 * s;
    for (let x = 0; x < TERRAIN_TEX_SIZE; x += slab) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, TERRAIN_TEX_SIZE); ctx.stroke();
    }
    for (let y = 0; y < TERRAIN_TEX_SIZE; y += slab) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(TERRAIN_TEX_SIZE, y); ctx.stroke();
    }

    // Lush Sakura Park green lawn quadrant (NE)
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.roundRect((cx + 90) * s, (cy - 980) * s, 960 * s, 900 * s, 28 * s);
    ctx.fill();
    const parkGrad = ctx.createRadialGradient(
      (cx + 580) * s, (cy - 500) * s, 40 * s,
      (cx + 580) * s, (cy - 500) * s, 420 * s
    );
    parkGrad.addColorStop(0, 'rgba(251, 207, 232, 0.55)');
    parkGrad.addColorStop(1, 'rgba(74, 222, 128, 0.25)');
    ctx.fillStyle = parkGrad;
    ctx.fill();

    // Harbor Bayfront asphalt cargo apron (SW)
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect((cx - 1020) * s, (cy + 300) * s, 940 * s, 620 * s);

    // Waterfront boardwalk promenade edge
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 28 * s;
    tracePoly(ctx, world.islandPoints, s);
    ctx.stroke();

    // --- Real Multi-Lane Asphalt City Avenue Grid ---
    const horizRoads = [cy - 520, cy, cy + 520];
    const vertRoads = [cx - 560, cx, cx + 560];
    const roadW = 136 * s;

    // Raised concrete sidewalks
    ctx.fillStyle = '#e5e7eb';
    for (const ry of horizRoads) {
      ctx.fillRect(0, (ry - 88) * s, TERRAIN_TEX_SIZE, 176 * s);
    }
    for (const rx of vertRoads) {
      ctx.fillRect((rx - 88) * s, 0, 176 * s, TERRAIN_TEX_SIZE);
    }

    // Curb borders
    ctx.fillStyle = '#94a3b8';
    for (const ry of horizRoads) {
      ctx.fillRect(0, (ry - 70) * s, TERRAIN_TEX_SIZE, 140 * s);
    }
    for (const rx of vertRoads) {
      ctx.fillRect((rx - 70) * s, 0, 140 * s, TERRAIN_TEX_SIZE);
    }

    // Deep sunlit asphalt surface
    ctx.fillStyle = '#334155';
    for (const ry of horizRoads) {
      ctx.fillRect(0, ry * s - roadW / 2, TERRAIN_TEX_SIZE, roadW);
    }
    for (const rx of vertRoads) {
      ctx.fillRect(rx * s - roadW / 2, 0, roadW, TERRAIN_TEX_SIZE);
    }

    // Yellow double centerlines along avenues
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6 * s;
    for (const ry of horizRoads) {
      ctx.beginPath();
      ctx.moveTo(0, (ry - 3.5) * s); ctx.lineTo(TERRAIN_TEX_SIZE, (ry - 3.5) * s);
      ctx.moveTo(0, (ry + 3.5) * s); ctx.lineTo(TERRAIN_TEX_SIZE, (ry + 3.5) * s);
      ctx.stroke();
    }
    for (const rx of vertRoads) {
      ctx.beginPath();
      ctx.moveTo((rx - 3.5) * s, 0); ctx.lineTo((rx - 3.5) * s, TERRAIN_TEX_SIZE);
      ctx.moveTo((rx + 3.5) * s, 0); ctx.lineTo((rx + 3.5) * s, TERRAIN_TEX_SIZE);
      ctx.stroke();
    }

    // Dashed white lane dividers
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 2.2 * s;
    ctx.setLineDash([18 * s, 20 * s]);
    for (const ry of horizRoads) {
      ctx.beginPath();
      ctx.moveTo(0, (ry - 36) * s); ctx.lineTo(TERRAIN_TEX_SIZE, (ry - 36) * s);
      ctx.moveTo(0, (ry + 36) * s); ctx.lineTo(TERRAIN_TEX_SIZE, (ry + 36) * s);
      ctx.stroke();
    }
    for (const rx of vertRoads) {
      ctx.beginPath();
      ctx.moveTo((rx - 36) * s, 0); ctx.lineTo((rx - 36) * s, TERRAIN_TEX_SIZE);
      ctx.moveTo((rx + 36) * s, 0); ctx.lineTo((rx + 36) * s, TERRAIN_TEX_SIZE);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp zebra crosswalks at every city intersection
    for (const ry of horizRoads) {
      for (const rx of vertRoads) {
        // Clear box inside intersection
        ctx.fillStyle = '#334155';
        ctx.fillRect((rx - 68) * s, (ry - 68) * s, 136 * s, 136 * s);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        for (let i = -54; i <= 54; i += 18) {
          // Top & bottom crosswalk bars
          ctx.fillRect((rx + i - 5) * s, (ry - 96) * s, 10 * s, 26 * s);
          ctx.fillRect((rx + i - 5) * s, (ry + 70) * s, 10 * s, 26 * s);
          // Left & right crosswalk bars
          ctx.fillRect((rx - 96) * s, (ry + i - 5) * s, 26 * s, 10 * s);
          ctx.fillRect((rx + 70) * s, (ry + i - 5) * s, 26 * s, 10 * s);
        }
      }
    }

    // Central Metro Plaza tiled civic square over center intersection
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.arc(cx * s, cy * s, 165 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(cx * s, cy * s, 122 * s, 0, Math.PI * 2);
    ctx.fill();

    // Sparkling city canals & park pond
    for (const pool of world.waterPools) {
      ctx.save();
      ctx.translate(pool.x * s, pool.y * s);
      ctx.rotate(pool.angle);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(0, 0, (pool.rx + 12) * s, (pool.ry + 12) * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.ellipse(0, 0, pool.rx * s, pool.ry * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.ellipse(0, 0, pool.rx * 0.68 * s, pool.ry * 0.68 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Park flower beds
    for (const f of world.decorFlowers) {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x * s, f.y * s, f.r * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // end city clip

    // Seawall rim line
    ctx.save();
    tracePoly(ctx, world.islandPoints, s);
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.stroke();
    ctx.restore();

    // Modern concrete cable-stayed harbor bridges
    for (const b of world.bridges) {
      ctx.save();
      ctx.translate(b.x * s, b.y * s);
      ctx.rotate(b.angle);
      const bw = b.w * s;
      const bh = b.h * s;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.fillRect(-bw / 2 + 5, -bh / 2 + 6, bw, bh);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-bw / 2, -bh / 2, bw, 6);
      ctx.fillRect(-bw / 2, bh / 2 - 6, bw, 6);
      // Dashed lane line on bridge
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-bw / 2 + 8, 0);
      ctx.lineTo(bw / 2 - 8, 0);
      ctx.stroke();
      ctx.restore();
    }

    this.terrainCanvas = canvas;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: RenderState
  ): void {
    this.ensureTerrainCache(state.world);
    const { cameraX, cameraY, zoom, shakeX, shakeY, time } = state;

    ctx.save();
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, width, height);

    ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-cameraX, -cameraY);

    // 1. Cached real coastal city terrain
    if (this.terrainCanvas) {
      ctx.drawImage(this.terrainCanvas, 0, 0, WORLD_SIZE, WORLD_SIZE);
    }

    // 2. Animated water shimmer
    this.drawWaterRipples(ctx, state);

    // 3. Jump Pads
    this.drawJumpPads(ctx, state);

    // 4. Energy Relay Beacons (Shrines)
    this.drawShrines(ctx, state);

    // 5. Loot items on ground
    this.drawLoot(ctx, state.world.loot, state, time);

    // 6. Ground-level obstacles (towers, cars, buses, containers, kiosks, fountain, crates)
    for (const obs of state.world.obstacles) {
      if (!this.isVisible(obs.x, obs.y, 200, cameraX, cameraY, width / zoom, height / zoom)) continue;
      if (obs.kind !== 'palm' && obs.kind !== 'jungle_tree' && obs.kind !== 'sakura_tree' && obs.kind !== 'mango_tree') {
        this.drawObstacle(ctx, obs, time);
      }
    }

    // 7. Curved luminous Gloo Walls
    for (const wall of state.glooWalls) {
      this.drawGlooWall(ctx, wall, time);
    }

    // 8. Safe-zone path guide line
    if (state.player && state.player.alive) {
      const distNext = Math.hypot(
        state.player.x - state.safeZone.targetCx,
        state.player.y - state.safeZone.targetCy
      );
      if (distNext > state.safeZone.targetRadius) {
        ctx.save();
        ctx.setLineDash([12, 10]);
        ctx.lineDashOffset = -time * 48;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        const dirAngle = Math.atan2(
          state.safeZone.targetCy - state.player.y,
          state.safeZone.targetCx - state.player.x
        );
        const endDist = Math.min(distNext - state.safeZone.targetRadius, 260);
        ctx.lineTo(
          state.player.x + Math.cos(dirAngle) * endDist,
          state.player.y + Math.sin(dirAngle) * endDist
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. Sniper rail laser sight
    if (state.player && state.player.alive && !state.player.dropping) {
      const w = state.player.weapons[state.player.activeSlot];
      if (w && w.id === 'sniper') {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        ctx.lineTo(
          state.player.x + Math.cos(state.player.angle) * 560,
          state.player.y + Math.sin(state.player.angle) * 560
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // 10. Grounded BIG Modern Artificial Survivors
    const aliveSurvivors = state.survivors
      .filter((s) => s.alive && !s.dropping)
      .sort((a, b) => a.y - b.y);
    for (const s of aliveSurvivors) {
      if (!this.isVisible(s.x, s.y, 130, cameraX, cameraY, width / zoom, height / zoom)) continue;
      this.drawSurvivor(ctx, s, time);
    }

    // 11. Projectiles & tracers
    for (const p of state.projectiles) {
      this.drawProjectile(ctx, p);
    }

    // 12. Boulevard palm & park sakura canopies
    for (const obs of state.world.obstacles) {
      if (!this.isVisible(obs.x, obs.y, 150, cameraX, cameraY, width / zoom, height / zoom)) continue;
      if (obs.kind === 'palm' || obs.kind === 'jungle_tree' || obs.kind === 'sakura_tree' || obs.kind === 'mango_tree') {
        this.drawObstacle(ctx, obs, time);
      }
    }

    // 13. Airdrops & flare smoke
    for (const drop of state.airdrops) {
      this.drawAirdrop(ctx, drop, time);
    }

    // 14. Sky-dropping modern exo-suit parachuters
    const droppers = state.survivors.filter((s) => s.alive && s.dropping);
    for (const d of droppers) {
      this.drawSurvivor(ctx, d, time);
    }

    // 15. Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha * (pt.life / pt.maxLife));
      const r = pt.endSize + (pt.size - pt.endSize) * (pt.life / pt.maxLife);
      if (pt.ring) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.5, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 16. Ambient drifting sakura petals & city sun dust
    for (const m of state.ambientMotes) {
      if (!this.isVisible(m.x, m.y, 40, cameraX, cameraY, width / zoom, height / zoom)) continue;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.phase + time * 1.4);
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, m.size * 1.4, m.size * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 17. Overhead airdrop plane
    if (state.plane) {
      this.drawPlane(ctx, state.plane);
    }

    // 18. Safe Zone storm wall
    this.drawSafeZone(ctx, state.safeZone, time);

    // 19. Floating damage/heal/loot text
    for (const ft of state.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.8);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `800 ${Math.round(19 * ft.scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Damage vignette
    if (state.damageFlash > 0.01) {
      const grad = ctx.createRadialGradient(
        width / 2, height / 2, Math.min(width, height) * 0.25,
        width / 2, height / 2, Math.max(width, height) * 0.65
      );
      grad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      grad.addColorStop(1, `rgba(239, 68, 68, ${state.damageFlash * 0.5})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // Crisp tactical crosshair
    if (state.player && state.player.alive && !state.player.dropping) {
      const sx = width / 2 + (state.mouseWorldX - cameraX) * zoom;
      const sy = height / 2 + (state.mouseWorldY - cameraY) * zoom;
      this.drawCrosshair(ctx, sx, sy, state.hitMarkerTimer, state.hitMarkerCrit);
    }
  }

  private isVisible(
    x: number,
    y: number,
    pad: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ): boolean {
    return (
      x + pad >= camX - viewW / 2 &&
      x - pad <= camX + viewW / 2 &&
      y + pad >= camY - viewH / 2 &&
      y - pad <= camY + viewH / 2
    );
  }

  private drawWaterRipples(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const t = state.time;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.sin(t * 0.5 + i) * 0.04;
      const r = 1480 + Math.sin(t * 1.4 + i * 1.7) * 24;
      const wx = state.world.islandCenterX + Math.cos(a) * r;
      const wy = state.world.islandCenterY + Math.sin(a) * r;
      ctx.beginPath();
      ctx.arc(wx, wy, 24, a - 0.5, a + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawJumpPads(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const t = state.time;
    for (const pad of state.world.jumpPads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      const pulse = 1 + Math.sin(t * 5 + pad.id) * 0.08;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, pad.radius * 1.25 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, pad.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(0, 0, pad.radius - 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(pad.angle);
      const slide = ((t * 24) % 14) - 7;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6 + slide * 0.5, -10);
      ctx.lineTo(6 + slide * 0.5, 0);
      ctx.lineTo(-6 + slide * 0.5, 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawShrines(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const t = state.time;
    for (const s of state.world.shrines) {
      ctx.save();
      ctx.translate(s.x, s.y);
      const pulse = 0.85 + Math.sin(t * 3 + s.glowPhase) * 0.15;

      const haloGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, s.claimed ? 64 : 88 * pulse);
      if (s.claimed) {
        haloGrad.addColorStop(0, 'rgba(148, 163, 184, 0.35)');
        haloGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      } else {
        haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
        haloGrad.addColorStop(0.55, 'rgba(250, 204, 21, 0.32)');
        haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, s.claimed ? 64 : 88 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Modern hexagonal cyber relay pad
      ctx.fillStyle = s.claimed ? '#475569' : '#0f172a';
      ctx.strokeStyle = s.claimed ? '#94a3b8' : '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * s.radius;
        const py = Math.sin(a) * s.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rotating energy core ring
      ctx.save();
      if (!s.claimed) ctx.rotate(t * 1.3 + s.glowPhase);
      ctx.strokeStyle = s.claimed ? '#94a3b8' : '#facc15';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = s.claimed ? '#64748b' : '#22d3ee';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      if (!s.claimed && s.progress > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius + 9, -Math.PI / 2, -Math.PI / 2 + s.progress * Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawLoot(
    ctx: CanvasRenderingContext2D,
    lootList: LootItem[],
    state: RenderState,
    time: number
  ): void {
    const viewW = (ctx.canvas.clientWidth || 1280) / state.zoom;
    const viewH = (ctx.canvas.clientHeight || 720) / state.zoom;

    for (const item of lootList) {
      if (!this.isVisible(item.x, item.y, 48, state.cameraX, state.cameraY, viewW, viewH)) continue;
      const bob = Math.sin(time * 3.6 + item.bobPhase) * 2.5;
      ctx.save();
      ctx.translate(item.x, item.y + bob);

      const glowColor =
        item.kind === 'weapon' && item.rarity
          ? RARITY_COLOR[item.rarity]
          : item.kind === 'medkit'
          ? '#10b981'
          : item.kind === 'gloo'
          ? '#06b6d4'
          : item.kind === 'vest'
          ? '#3b82f6'
          : '#f59e0b';

      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, item.fromAirdrop ? 26 : 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      if (item.kind === 'medkit') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3, -7, 6, 14);
        ctx.fillRect(-7, -3, 14, 6);
      } else if (item.kind === 'gloo') {
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.arc(0, 2, 8, Math.PI, 0);
        ctx.lineTo(8, 6);
        ctx.lineTo(-8, 6);
        ctx.closePath();
        ctx.fill();
      } else if (item.kind === 'vest') {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(7, -4); ctx.lineTo(6, 5);
        ctx.lineTo(0, 9); ctx.lineTo(-6, 5); ctx.lineTo(-7, -4);
        ctx.closePath();
        ctx.fill();
      } else if (item.kind === 'ammo') {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-6, -5, 3, 10);
        ctx.fillRect(-1.5, -6, 3, 11);
        ctx.fillRect(3, -5, 3, 10);
      } else if (item.kind === 'coin') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'weapon' && item.weaponId) {
        const wDef = WEAPONS[item.weaponId];
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-9, -2.5, 18, 5);
        ctx.fillStyle = wDef.bodyColor;
        ctx.fillRect(-4, -3.5, 9, 7);
        ctx.font = '800 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(15,23,42,0.75)';
        ctx.lineWidth = 3;
        ctx.strokeText(wDef.shortName, 0, 25);
        ctx.fillText(wDef.shortName, 0, 25);
      }
      ctx.restore();
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, time: number): void {
    ctx.save();
    ctx.translate(obs.x, obs.y);

    if (obs.kind === 'tower') {
      const w = obs.w || 150;
      const h = obs.h || 120;
      // Dramatic sunlit skyscraper drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 18, -h / 2 + 22, w, h, 8);
      ctx.fill();

      // Facade parapet border
      ctx.fillStyle = obs.accent;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.stroke();

      // Rooftop deck
      ctx.fillStyle = obs.color;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 4);
      ctx.fill();

      // Glass skylight grid
      ctx.fillStyle = 'rgba(14, 165, 233, 0.26)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-w / 2 + 16, -h / 2 + 16, w * 0.34, h - 32);
      ctx.strokeRect(-w / 2 + 16, -h / 2 + 16, w * 0.34, h - 32);

      // Helipad H on selected towers
      if (obs.angle === 1) {
        const hx = w * 0.2;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, 0, Math.min(w, h) * 0.26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 22px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', hx, 1);
      } else {
        // Rooftop HVAC units
        ctx.fillStyle = '#64748b';
        ctx.fillRect(w * 0.08, -h * 0.26, 28, 22);
        ctx.fillRect(w * 0.08, h * 0.08, 28, 22);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(w * 0.08 + 14, -h * 0.26 + 11, 7, 0, Math.PI * 2);
        ctx.arc(w * 0.08 + 14, h * 0.08 + 11, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (obs.kind === 'car') {
      const horiz = (obs.w || 68) >= (obs.h || 36);
      const len = horiz ? obs.w || 68 : obs.h || 68;
      const wid = horiz ? obs.h || 36 : obs.w || 36;
      if (!horiz) ctx.rotate(Math.PI / 2);

      // Contact shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.roundRect(-len / 2 + 4, -wid / 2 + 5, len, wid, 9);
      ctx.fill();

      // Sleek car chassis
      ctx.fillStyle = obs.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-len / 2, -wid / 2, len, wid, 9);
      ctx.fill();
      ctx.stroke();

      // Tinted windshield & rear glass
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-len * 0.24, -wid * 0.38, len * 0.48, wid * 0.76, 5);
      ctx.fill();

      // Roof panel highlight
      ctx.fillStyle = obs.color;
      ctx.beginPath();
      ctx.roundRect(-len * 0.14, -wid * 0.34, len * 0.26, wid * 0.68, 3);
      ctx.fill();

      // Headlights & taillights
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(len / 2 - 4, -wid * 0.34, 4, 6);
      ctx.fillRect(len / 2 - 4, wid * 0.34 - 6, 4, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-len / 2, -wid * 0.34, 3.5, 6);
      ctx.fillRect(-len / 2, wid * 0.34 - 6, 3.5, 6);
    } else if (obs.kind === 'bus') {
      const horiz = (obs.w || 114) >= (obs.h || 46);
      const len = horiz ? obs.w || 114 : obs.h || 114;
      const wid = horiz ? obs.h || 46 : obs.w || 46;
      if (!horiz) ctx.rotate(Math.PI / 2);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.roundRect(-len / 2 + 5, -wid / 2 + 6, len, wid, 8);
      ctx.fill();

      ctx.fillStyle = obs.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-len / 2, -wid / 2, len, wid, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = obs.accent;
      ctx.fillRect(-len / 2 + 8, -wid / 2 + 6, len - 16, wid - 12);

      // Rooftop AC pods
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-len * 0.28, -wid * 0.22, 24, 20);
      ctx.fillRect(len * 0.08, -wid * 0.22, 24, 20);
      // Windshield
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(len / 2 - 8, -wid * 0.38, 6, wid * 0.76);
    } else if (obs.kind === 'container') {
      const w = obs.w || 88;
      const h = obs.h || 38;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(-w / 2 + 5, -h / 2 + 6, w, h);

      ctx.fillStyle = obs.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);

      // Corrugated steel ribs
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let x = -w / 2 + 8; x < w / 2 - 4; x += 10) {
        ctx.fillRect(x, -h / 2 + 3, 4, h - 6);
      }
    } else if (obs.kind === 'kiosk') {
      const w = obs.w || 68;
      const h = obs.h || 44;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 5, -h / 2 + 6, w, h, 8);
      ctx.fill();

      ctx.fillStyle = obs.accent;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = obs.color;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h * 0.45, 4);
      ctx.fill();
    } else if (obs.kind === 'fountain') {
      const r = obs.radius;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(6, 7, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(0, 0, r - 10, 0, Math.PI * 2);
      ctx.fill();

      const p = (time * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - p) * 0.8})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + p * (r - 24), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(0, 0, 8 + Math.sin(time * 7) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.kind === 'crate') {
      const w = obs.w || 38;
      const h = obs.h || 38;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
      ctx.fillStyle = obs.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
      if (obs.hp !== undefined && obs.maxHp && obs.hp < obs.maxHp) {
        const pct = Math.max(0, obs.hp / obs.maxHp);
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.fillRect(-16, -h / 2 - 9, 32, 4);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-16, -h / 2 - 9, 32 * pct, 4);
      }
    } else if (obs.kind === 'palm') {
      const cr = obs.canopyRadius || 48;
      const sway = Math.sin(time * 1.8 + (obs.swayOffset || 0)) * 0.08;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.arc(12, 14, cr * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(sway);
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.rotate((i / 7) * Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(cr * 0.55, -14, cr, 0);
        ctx.quadraticCurveTo(cr * 0.55, 14, 0, 0);
        ctx.fill();
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(cr * 0.85, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(-4, -3, 6, 0, Math.PI * 2);
      ctx.arc(4, -2, 6, 0, Math.PI * 2);
      ctx.arc(0, 4, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (
      obs.kind === 'jungle_tree' ||
      obs.kind === 'sakura_tree' ||
      obs.kind === 'mango_tree'
    ) {
      const cr = obs.canopyRadius || 44;
      const sway = Math.sin(time * 1.4 + (obs.swayOffset || 0)) * 2.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.arc(10, 12, cr * 0.88, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(sway, 0);
      const puffs = [
        { x: -cr * 0.34, y: -cr * 0.22, r: cr * 0.58 },
        { x: cr * 0.34, y: -cr * 0.18, r: cr * 0.55 },
        { x: -cr * 0.2, y: cr * 0.3, r: cr * 0.55 },
        { x: cr * 0.28, y: cr * 0.28, r: cr * 0.52 },
        { x: 0, y: 0, r: cr * 0.66 },
      ];
      ctx.fillStyle = obs.color;
      for (const p of puffs) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = obs.accent;
      ctx.beginPath();
      ctx.arc(-cr * 0.18, -cr * 0.2, cr * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawGlooWall(ctx: CanvasRenderingContext2D, wall: GlooWall, time: number): void {
    const pct = Math.max(0, wall.hp / wall.maxHp);
    ctx.save();
    ctx.translate(wall.x, wall.y);
    ctx.rotate(wall.angle);

    ctx.fillStyle = 'rgba(8, 145, 178, 0.3)';
    ctx.beginPath();
    ctx.roundRect(-12, -wall.width / 2 + 4, 24, wall.width, 10);
    ctx.fill();

    const pulse = 0.88 + Math.sin(time * 8 + wall.id) * 0.12;
    ctx.fillStyle = wall.color;
    ctx.globalAlpha = 0.78 * pulse;
    ctx.beginPath();
    ctx.roundRect(-10, -wall.width / 2, 20, wall.width, 9);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = pct > 0.45 ? '#e0f2fe' : '#fde047';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-3, -wall.width / 2 + 8, 6, wall.width - 16);
    ctx.restore();
  }

  private drawAirdrop(ctx: CanvasRenderingContext2D, drop: Airdrop, time: number): void {
    ctx.save();
    ctx.translate(drop.x, drop.y);

    const shadowScale = Math.max(0.4, 1 - drop.altitude * 0.002);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 26 * shadowScale, 18 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!drop.opened) {
      const fPulse = 0.55 + Math.sin(time * 5 + drop.flarePhase) * 0.3;
      ctx.fillStyle = `rgba(244, 63, 94, ${fPulse * 0.32})`;
      ctx.beginPath();
      ctx.arc(0, 0, 44 + Math.sin(time * 4) * 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(0, -drop.altitude);
    ctx.fillStyle = drop.opened ? '#475569' : '#e11d48';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-24, -24, 48, 48, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = drop.opened ? '#94a3b8' : '#facc15';
    ctx.fillRect(-24, -5, 48, 10);
    ctx.fillRect(-5, -24, 10, 48);

    if (!drop.landed) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-18, -18); ctx.lineTo(-42, -74);
      ctx.moveTo(18, -18); ctx.lineTo(42, -74);
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -72, 44, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlane(ctx: CanvasRenderingContext2D, plane: PlaneFlyover): void {
    ctx.save();
    ctx.translate(plane.x, plane.y);
    ctx.rotate(plane.angle);

    ctx.save();
    ctx.translate(45, 70);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.moveTo(64, 0); ctx.lineTo(-46, -12); ctx.lineTo(-46, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-10, -74, 24, 148);
    ctx.restore();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-50, -14, 112, 28, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-14, -84, 30, 168, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-48, -32, 16, 64, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(38, 0, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // BIG, MODERN, ARTIFICIAL / CYBER EXO-ARMOR CHARACTERS
  private drawSurvivor(ctx: CanvasRenderingContext2D, s: Survivor, time: number): void {
    const exoScale = 1.48; // Bold imposing modern presence on city avenues
    const scale = s.dropping ? exoScale + s.altitude * 0.6 : exoScale;
    const visor = s.visorColor || '#22d3ee';
    const trim = s.armorTrim || s.accentColor;

    ctx.save();
    ctx.translate(s.x, s.y);

    // Sky-drop shadow stays grounded
    if (s.dropping) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(12, 38 - s.altitude * 20), 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(0, -s.altitude * 120);
    }

    ctx.scale(scale, scale);

    // Healing aura ring
    if (s.healTimer > 0) {
      const p = 1 - s.healTimer / s.healDuration;
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
    }

    // Subtle crisp cyber-ring under player
    if (s.isPlayer && !s.dropping) {
      ctx.strokeStyle = visor;
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Grounded contact shadow
    if (!s.dropping) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(2.5, 4, 15, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.rotate(s.angle);

    const swing = Math.sin(s.walkPhase) * 2.5;
    const moving = Math.hypot(s.vx, s.vy) > 20 || s.dashTimer > 0 || s.launchTimer > 0;

    // 1. Twin-Thruster Mechanical Exo Jetpack
    ctx.fillStyle = s.backpackColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-18, -10.5, 10, 21, 3);
    ctx.fill();
    ctx.stroke();

    // Glowing plasma thruster vents
    const flare = s.dashTimer > 0 ? 10 : moving ? 4 + Math.sin(time * 28) * 1.5 : 2;
    ctx.fillStyle = visor;
    ctx.beginPath();
    ctx.ellipse(-18 - flare * 0.4, -6, flare * 0.65, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(-18 - flare * 0.4, 6, flare * 0.65, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Broad Sculpted Composite Shoulder Pauldrons
    ctx.fillStyle = s.hitFlash > 0 ? '#ffffff' : s.jacketColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.9;
    // Left pauldron
    ctx.beginPath();
    ctx.roundRect(-7, -18.5, 15, 10, 4);
    ctx.fill();
    ctx.stroke();
    // Right pauldron
    ctx.beginPath();
    ctx.roundRect(-7, 8.5, 15, 10, 4);
    ctx.fill();
    ctx.stroke();

    // Glowing armor trim strips on pauldrons
    ctx.fillStyle = trim;
    ctx.fillRect(-3.5, -17, 8, 2.6);
    ctx.fillRect(-3.5, 14.4, 8, 2.6);

    // 3. Armored Torso Chassis
    ctx.fillStyle = s.hitFlash > 0 ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 24, 6);
    ctx.fill();
    ctx.stroke();

    // Metallic chest plate
    ctx.fillStyle = s.hitFlash > 0 ? '#ffffff' : s.jacketColor;
    ctx.beginPath();
    ctx.roundRect(-6, -9.5, 13, 19, 4);
    ctx.fill();

    // Glowing central cyber energy node
    ctx.fillStyle = visor;
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // 4. Futuristic High-Tech Rail Weapon
    const activeSlot = s.weapons[s.activeSlot];
    const wDef = WEAPONS[activeSlot ? activeSlot.id : 'ar'];
    const recoilOffset = s.muzzleFlash > 0 ? -3 : 0;

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(4 + recoilOffset, 3.5, wDef.length * 0.88, 6.4, 2);
    ctx.fill();
    // Glowing energy barrel rail
    ctx.fillStyle = visor;
    ctx.fillRect(8 + recoilOffset, 5.2, wDef.length * 0.65, 2.2);
    ctx.fillStyle = wDef.bodyColor;
    ctx.fillRect(7 + recoilOffset, 3.8, 9, 5.8);

    // 5. Articulated Robotic Forearm Gauntlets
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    // Left arm gauntlet
    ctx.beginPath();
    ctx.roundRect(6 + swing * 0.35, -14.5, 8.5, 5.6, 2.5);
    ctx.fill();
    ctx.stroke();
    // Right trigger gauntlet
    ctx.beginPath();
    ctx.roundRect(9 + recoilOffset, 4.5, 7, 5.8, 2.5);
    ctx.fill();
    ctx.stroke();

    // Muzzle flash burst
    if (s.muzzleFlash > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(6 + wDef.length * 0.88 + recoilOffset, 6.5, 7.5 + Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6 + wDef.length * 0.88 + recoilOffset, 6.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Sculpted Modern Artificial Helmet & Glowing Curved Visor
    ctx.fillStyle = s.headwearColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(1, 0, 9.5, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cheek/jaw armor vents
    ctx.fillStyle = trim;
    ctx.fillRect(-3, -9.8, 4.5, 2.4);
    ctx.fillRect(-3, 7.4, 4.5, 2.4);

    // Signature luminous curved visor glass
    ctx.fillStyle = visor;
    ctx.shadowColor = visor;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.ellipse(5.8, 0, 3.8, 6.6, 0, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Specular visor glint
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(6.5, -2.2, 1.3, 2.4, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Billowing high-tech parachute canopy during sky-drop
    if (s.dropping) {
      const sway = Math.sin(time * 4 + s.id) * 3.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -4); ctx.lineTo(-24 + sway, -34);
      ctx.moveTo(10, -4); ctx.lineTo(24 + sway, -34);
      ctx.stroke();

      ctx.fillStyle = s.parachuteColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sway, -35, 28, 12, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = visor;
      ctx.beginPath();
      ctx.ellipse(sway, -35, 9, 11.5, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Overhead mini HP + Shield bar on damaged enemies
    if (!s.isPlayer && !s.dropping && (s.hp < s.maxHp || s.shield > 0)) {
      ctx.save();
      ctx.scale(1 / exoScale, 1 / exoScale);
      const bw = 42;
      const pct = Math.max(0, s.hp / s.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-bw / 2 - 1, -44, bw + 2, 7);
      ctx.fillStyle = pct > 0.45 ? '#fb7185' : '#ef4444';
      ctx.fillRect(-bw / 2, -43, bw * pct, 5);
      if (s.shield > 0) {
        const sp = Math.min(1, s.shield / s.maxShield);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-bw / 2, -47, bw * sp, 3);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile): void {
    ctx.save();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.isSniper ? 4.6 : 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.prevX, p.prevY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.isSniper ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSafeZone(ctx: CanvasRenderingContext2D, z: SafeZone, time: number): void {
    ctx.save();
    ctx.setLineDash([16, 12]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.beginPath();
    ctx.arc(z.targetCx, z.targetCy, Math.max(0, z.targetRadius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
    ctx.beginPath();
    ctx.rect(-1500, -1500, WORLD_SIZE + 3000, WORLD_SIZE + 3000);
    ctx.arc(z.cx, z.cy, Math.max(1, z.radius), 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    const pulse = 0.82 + Math.sin(time * 5) * 0.18;
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(z.cx, z.cy, Math.max(1, z.radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(z.cx, z.cy, Math.max(1, z.radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawCrosshair(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hitMarker: number,
    crit: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = 'rgba(15,23,42,0.8)';
    ctx.shadowBlur = 4;

    const gap = 6;
    const len = 8;
    ctx.beginPath();
    ctx.moveTo(-gap - len, 0); ctx.lineTo(-gap, 0);
    ctx.moveTo(gap, 0); ctx.lineTo(gap + len, 0);
    ctx.moveTo(0, -gap - len); ctx.lineTo(0, -gap);
    ctx.moveTo(0, gap); ctx.lineTo(0, gap + len);
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();

    if (hitMarker > 0) {
      ctx.strokeStyle = crit ? '#facc15' : '#ffffff';
      ctx.lineWidth = crit ? 3 : 2.2;
      ctx.globalAlpha = Math.min(1, hitMarker * 6);
      ctx.beginPath();
      ctx.moveTo(-12, -12); ctx.lineTo(-5, -5);
      ctx.moveTo(12, -12); ctx.lineTo(5, -5);
      ctx.moveTo(-12, 12); ctx.lineTo(-5, 5);
      ctx.moveTo(12, 12); ctx.lineTo(5, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderMinimap(
    ctx: CanvasRenderingContext2D,
    size: number,
    world: WorldData,
    player: Survivor | null,
    safeZone: SafeZone,
    airdrops: Airdrop[],
    survivors: Survivor[]
  ): void {
    this.ensureTerrainCache(world);
    ctx.save();
    ctx.clearRect(0, 0, size, size);

    if (this.terrainCanvas) {
      ctx.drawImage(this.terrainCanvas, 0, 0, size, size);
    }

    const s = size / WORLD_SIZE;

    ctx.fillStyle = 'rgba(14, 116, 144, 0.38)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(safeZone.cx * s, safeZone.cy * s, Math.max(1, safeZone.radius * s), 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(safeZone.cx * s, safeZone.cy * s, Math.max(1, safeZone.radius * s), 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(safeZone.targetCx * s, safeZone.targetCy * s, Math.max(1, safeZone.targetRadius * s), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const sh of world.shrines) {
      if (sh.claimed) continue;
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sh.x * s, sh.y * s, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    for (const d of airdrops) {
      if (d.opened) continue;
      ctx.fillStyle = '#f43f5e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.fillRect(d.x * s - 3.5, d.y * s - 3.5, 7, 7);
      ctx.strokeRect(d.x * s - 3.5, d.y * s - 3.5, 7, 7);
    }

    for (const sv of survivors) {
      if (!sv.alive || sv.isPlayer || sv.muzzleFlash <= 0) continue;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sv.x * s, sv.y * s, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (player && player.alive) {
      ctx.save();
      ctx.translate(player.x * s, player.y * s);
      ctx.rotate(player.angle);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
