import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { HudSnapshot, PlayerProgress } from '../game/types';

interface GameModalProps {
  hud: HudSnapshot;
  progress: PlayerProgress;
  onResume: () => void;
  onRestart: () => void;
  onBackHome: () => void;
}

export function GameModal({
  hud,
  progress,
  onResume,
  onRestart,
  onBackHome,
}: GameModalProps) {
  const isPaused = hud.gameState === 'PAUSED';
  const isVictory = hud.gameState === 'VICTORY';

  const mins = Math.floor(hud.survivalTime / 60);
  const secs = Math.floor(hud.survivalTime % 60);
  const timeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-slate-950/92 p-7 text-center text-white shadow-2xl animate-pop-in">
        {isPaused ? (
          <>
            <h2 className="font-display text-4xl font-extrabold text-amber-300">
              Paused
            </h2>
            <p className="mt-2 text-sm text-sky-100/80">
              Take a breather, then jump right back into Sunfire Island.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume Match
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/12 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Match
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-sky-200 transition hover:text-white"
              >
                <Home className="h-3.5 w-3.5" />
                Back to Menu
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
              <Trophy className="h-8 w-8" />
            </div>

            <div className="text-xs font-semibold text-sky-200 tabular-nums">
              {isVictory ? 'Rank #1 · Last Explorer Standing' : `Rank #${hud.placement} of ${hud.totalCount}`}
            </div>
            <h2
              className={`mt-1 font-display text-5xl font-extrabold ${
                isVictory ? 'text-amber-300' : 'text-white'
              }`}
            >
              {isVictory ? 'BOOYAH!' : 'Eliminated'}
            </h2>

            {/* Clean tabular stat grid */}
            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-white/8 p-4 text-left tabular-nums">
              <div>
                <div className="text-[11px] text-sky-200">Eliminations</div>
                <div className="font-display text-2xl font-bold text-white">
                  {hud.kills}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-sky-200">Damage Dealt</div>
                <div className="font-display text-2xl font-bold text-white">
                  {hud.damageDealt}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-sky-200">Shrines Unlocked</div>
                <div className="font-display text-2xl font-bold text-amber-300">
                  {hud.shrinesClaimed}/{hud.totalShrines}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-sky-200">Time Survived</div>
                <div className="font-display text-2xl font-bold text-white">
                  {timeFormatted}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-3 text-xs text-amber-200 tabular-nums">
              <span>+{hud.coinsThisMatch} Coins earned</span>
              <span aria-hidden="true">·</span>
              <span>Total Wins {progress.wins}</span>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/12 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Home className="h-4 w-4" />
                Back to Island Menu
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
