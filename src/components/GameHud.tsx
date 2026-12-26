import { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Heart,
  Pause,
  RotateCw,
  Shield,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HudSnapshot, RARITY_COLOR, WEAPONS } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onBindMinimap: (canvas: HTMLCanvasElement | null) => void;
  onPause: () => void;
  onToggleMute: () => void;
  onSwitchWeapon: (slot: number) => void;
  onReload: () => void;
  onGlooWall: () => void;
  onMedkit: () => void;
  onSkill: () => void;
  onTouchMove: (dx: number, dy: number) => void;
  onTouchAim: (dx: number, dy: number, firing: boolean) => void;
}

export function GameHud({
  hud,
  onBindMinimap,
  onPause,
  onToggleMute,
  onSwitchWeapon,
  onReload,
  onGlooWall,
  onMedkit,
  onSkill,
  onTouchMove,
  onTouchAim,
}: GameHudProps) {
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  useEffect(() => {
    onBindMinimap(miniRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100));
  const skillReady = hud.skillCooldown <= 0.05;

  // Touch joystick handlers
  const moveOrigin = useRef<{ x: number; y: number } | null>(null);
  const aimOrigin = useRef<{ x: number; y: number } | null>(null);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Live Minimap + concise unboxed match stats */}
        <div className="flex items-start gap-3">
          <div className="overflow-hidden rounded-2xl border-2 border-white/75 bg-[#0c4a6e]/90 shadow-lg shadow-slate-950/35">
            <canvas ref={miniRef} width={152} height={152} className="block h-[108px] w-[108px] sm:h-[132px] sm:w-[132px]" />
            <div className="flex items-center justify-between bg-slate-950/80 px-2.5 py-1 text-[10px] font-semibold text-sky-100 tabular-nums">
              <span className="truncate">{hud.activeLandmark}</span>
              <span className={hud.zoneState === 'shrinking' ? 'text-sky-300' : 'text-amber-200'}>
                Z{hud.zonePhase} · {hud.zoneTimer}s
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 rounded-xl bg-slate-950/72 px-3.5 py-2.5 text-white shadow-lg backdrop-blur-md tabular-nums">
            <div className="flex items-center gap-3 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-white">
                <Users className="h-4 w-4 text-sky-300" />
                {hud.aliveCount}
              </span>
              <span className="text-white/30">·</span>
              <span className="flex items-center gap-1.5 text-amber-300">
                <Crosshair className="h-4 w-4" />
                {hud.kills}
              </span>
              <span className="text-white/30">·</span>
              <span className="flex items-center gap-1.5 text-yellow-300">
                <Sun className="h-4 w-4" />
                {hud.shrinesClaimed}/{hud.totalShrines}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-sky-100/85">
              <span>{hud.outsideZone ? 'Outside Safe Zone!' : hud.dropping ? `Altitude ${Math.round(hud.altitude * 100)}%` : 'Safe Zone Active'}</span>
            </div>
          </div>
        </div>

        {/* Top-Right: Kill feed + Audio/Pause controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/70 text-white backdrop-blur-md transition hover:bg-slate-900"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/70 text-white backdrop-blur-md transition hover:bg-slate-900"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Compact Kill Feed */}
          <div className="hidden flex-col items-end gap-1 sm:flex">
            {hud.killFeed.map((k) => (
              <div
                key={k.id}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium backdrop-blur-md animate-pop-in ${
                  k.isPlayerInvolved
                    ? 'bg-amber-400/90 text-slate-950 font-semibold'
                    : 'bg-slate-950/65 text-sky-50'
                }`}
              >
                <span>{k.killer}</span>
                <span className="mx-1.5 opacity-60">eliminated</span>
                <span>{k.victim}</span>
                <span className="ml-1.5 opacity-70">· {k.weapon}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Center Dynamic Alerts & Contextual Prompts */}
      <div className="flex flex-col items-center gap-2">
        {hud.zoneWarningBanner && (
          <div className="rounded-xl bg-sky-950/88 px-4 py-1.5 font-display text-lg font-bold tracking-wide text-amber-300 shadow-lg backdrop-blur-md animate-pop-in">
            {hud.zoneWarningBanner}
          </div>
        )}
        {hud.dropping && (
          <div className="rounded-xl bg-slate-950/75 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            Steer your parachute with WASD / Arrows
          </div>
        )}
        {hud.nearbyPrompt && (
          <div className="rounded-xl bg-slate-950/85 px-4 py-1.5 text-xs font-semibold text-amber-300 shadow-lg backdrop-blur-md">
            {hud.nearbyPrompt}
          </div>
        )}
        {(hud.reloading || hud.healing) && (
          <div className="w-44 overflow-hidden rounded-lg bg-slate-950/80 p-1 backdrop-blur-md">
            <div className="mb-0.5 flex justify-between px-1 text-[10px] font-semibold text-white">
              <span>{hud.healing ? 'Healing' : 'Reloading'}</span>
              <span className="tabular-nums">
                {Math.round((hud.healing ? hud.healProgress : hud.reloadProgress) * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded bg-white/15">
              <div
                className={`h-full transition-all duration-75 ${hud.healing ? 'bg-emerald-400' : 'bg-amber-300'}`}
                style={{ width: `${(hud.healing ? hud.healProgress : hud.reloadProgress) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Row: Health + Shield + Weapon Dock + Action Controls */}
      <div className="flex flex-col items-center gap-2">
        <div className="pointer-events-auto flex w-full max-w-2xl flex-wrap items-end justify-center gap-2.5">
          {/* Health & Shield bars */}
          <div className="flex w-52 flex-col gap-1.5 rounded-2xl bg-slate-950/78 px-3.5 py-2.5 text-white shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
              <span className="flex items-center gap-1 text-sky-300">
                <Shield className="h-3.5 w-3.5" />
                Shield
              </span>
              <span>
                {hud.shield}/{hud.maxShield}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-sky-400 transition-all duration-100"
                style={{ width: `${shPct}%` }}
              />
            </div>

            <div className="mt-0.5 flex items-center justify-between text-[11px] font-semibold tabular-nums">
              <span className="flex items-center gap-1 text-emerald-300">
                <Heart className="h-3.5 w-3.5" />
                Health
              </span>
              <span>
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  hpPct > 45 ? 'bg-emerald-400' : hpPct > 22 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* Active weapon slots */}
          <div className="flex items-center gap-1.5 rounded-2xl bg-slate-950/78 p-1.5 shadow-xl backdrop-blur-md">
            {hud.weapons.map((w, idx) => {
              const def = WEAPONS[w.id];
              const active = idx === hud.activeSlot;
              return (
                <button
                  key={`${w.id}-${idx}`}
                  type="button"
                  onClick={() => onSwitchWeapon(idx)}
                  className={`flex min-w-[66px] flex-col rounded-xl px-2.5 py-2 text-left transition tabular-nums ${
                    active
                      ? 'bg-white text-slate-950 shadow-md'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-semibold opacity-70">
                    <span>{idx + 1}</span>
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: RARITY_COLOR[w.rarity] }}
                    />
                  </div>
                  <div className="font-display text-base font-extrabold leading-tight">
                    {def.shortName}
                  </div>
                  <div className="text-[10px] font-semibold">
                    {w.magAmmo}/{w.reserveAmmo}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tactical Action Buttons */}
          <div className="flex items-center gap-1.5 rounded-2xl bg-slate-950/78 p-1.5 shadow-xl backdrop-blur-md">
            <button
              type="button"
              onClick={onSkill}
              disabled={!skillReady}
              className={`flex h-14 min-w-[60px] flex-col items-center justify-center rounded-xl px-2 text-xs font-bold transition tabular-nums ${
                skillReady
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-white/10 text-white/55'
              }`}
            >
              {hud.heroId === 'kira' ? (
                <Zap className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span className="mt-0.5 text-[10px]">
                {skillReady ? 'E · Skill' : `${Math.ceil(hud.skillCooldown)}s`}
              </span>
            </button>

            <button
              type="button"
              onClick={onGlooWall}
              disabled={hud.glooWalls <= 0}
              className={`flex h-14 min-w-[54px] flex-col items-center justify-center rounded-xl px-2 text-xs font-bold transition tabular-nums ${
                hud.glooWalls > 0
                  ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                  : 'bg-white/10 text-white/40'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span className="mt-0.5 text-[10px]">Q · {hud.glooWalls}</span>
            </button>

            <button
              type="button"
              onClick={onMedkit}
              disabled={hud.medkits <= 0 || hud.hp >= hud.maxHp}
              className={`flex h-14 min-w-[54px] flex-col items-center justify-center rounded-xl px-2 text-xs font-bold transition tabular-nums ${
                hud.medkits > 0 && hud.hp < hud.maxHp
                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  : 'bg-white/10 text-white/40'
              }`}
            >
              <Heart className="h-4 w-4" />
              <span className="mt-0.5 text-[10px]">H · {hud.medkits}</span>
            </button>

            <button
              type="button"
              onClick={onReload}
              aria-label="Reload"
              className="flex h-14 min-w-[46px] flex-col items-center justify-center rounded-xl bg-white/12 px-2 text-white transition hover:bg-white/25"
            >
              <RotateCw className="h-4 w-4" />
              <span className="mt-0.5 text-[10px]">R</span>
            </button>
          </div>
        </div>
      </div>

      {/* Touch Dual Virtual Sticks (visible only on touch devices) */}
      {isTouch && (
        <>
          <div
            className="pointer-events-auto fixed bottom-28 left-5 flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/40 bg-slate-950/30"
            onTouchStart={(e) => {
              const t = e.touches[0];
              moveOrigin.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchMove={(e) => {
              if (!moveOrigin.current) return;
              const t = e.touches[0];
              const dx = (t.clientX - moveOrigin.current.x) / 42;
              const dy = (t.clientY - moveOrigin.current.y) / 42;
              onTouchMove(dx, dy);
            }}
            onTouchEnd={() => {
              moveOrigin.current = null;
              onTouchMove(0, 0);
            }}
          >
            <span className="text-[11px] font-bold text-white/80">MOVE</span>
          </div>

          <div
            className="pointer-events-auto fixed bottom-28 right-5 flex h-28 w-28 items-center justify-center rounded-full border-2 border-amber-300/70 bg-amber-500/25"
            onTouchStart={(e) => {
              const t = e.touches[0];
              aimOrigin.current = { x: t.clientX, y: t.clientY };
              onTouchAim(0, 0, true);
            }}
            onTouchMove={(e) => {
              if (!aimOrigin.current) return;
              const t = e.touches[0];
              const dx = (t.clientX - aimOrigin.current.x) / 36;
              const dy = (t.clientY - aimOrigin.current.y) / 36;
              onTouchAim(dx, dy, true);
            }}
            onTouchEnd={() => {
              aimOrigin.current = null;
              onTouchAim(0, 0, false);
            }}
          >
            <span className="text-[11px] font-bold text-amber-100">FIRE</span>
          </div>
        </>
      )}
    </div>
  );
}
