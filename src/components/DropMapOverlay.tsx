import { useEffect, useRef } from 'react';
import { ArrowLeft, Compass, Plane } from 'lucide-react';
import { GameRenderer } from '../game/renderer';
import { Landmark, SafeZone, WORLD_SIZE, WorldData } from '../game/types';

interface DropMapOverlayProps {
  world: WorldData;
  landmarks: Landmark[];
  onSelectDrop: (x: number, y: number) => void;
  onCancel: () => void;
}

const dummyZone: SafeZone = {
  phase: 1,
  cx: WORLD_SIZE / 2,
  cy: WORLD_SIZE / 2,
  radius: 1500,
  targetCx: WORLD_SIZE / 2,
  targetCy: WORLD_SIZE / 2,
  targetRadius: 1500,
  startCx: WORLD_SIZE / 2,
  startCy: WORLD_SIZE / 2,
  startRadius: 1500,
  state: 'waiting',
  timer: 20,
  duration: 20,
  damagePerSec: 0,
};

export function DropMapOverlay({
  world,
  landmarks,
  onSelectDrop,
  onCancel,
}: DropMapOverlayProps) {
  const mapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = mapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const r = new GameRenderer();
    r.renderMinimap(ctx, canvas.width, world, null, dummyZone, [], []);
  }, [world]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    onSelectDrop(rx * WORLD_SIZE, ry * WORLD_SIZE);
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#082f49]/72 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-4xl flex-col gap-6 rounded-3xl bg-slate-950/88 p-6 text-white shadow-2xl md:flex-row md:p-8 animate-pop-in">
        {/* Left: Interactive island drop map */}
        <div className="flex-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-3xl font-extrabold text-amber-300">
              Choose Landing Zone
            </h2>
            <span className="text-xs text-sky-200">Click anywhere on the map</span>
          </div>

          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border-2 border-sky-400/50 bg-[#0c4a6e]">
            <canvas
              ref={mapRef}
              width={640}
              height={640}
              onClick={handleCanvasClick}
              className="h-full w-full cursor-crosshair"
            />
            {landmarks.map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => onSelectDrop(lm.x, lm.y)}
                style={{
                  left: `${(lm.x / WORLD_SIZE) * 100}%`,
                  top: `${(lm.y / WORLD_SIZE) * 100}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-slate-950/82 px-2.5 py-1 text-center text-xs font-bold text-white shadow-lg transition hover:scale-110 hover:bg-amber-400 hover:text-slate-950 whitespace-nowrap"
              >
                {lm.name}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Named adventure landmark buttons */}
        <div className="flex w-full flex-col justify-between gap-4 md:w-64">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-sky-200">
              <Compass className="h-4 w-4 text-amber-300" />
              <span>City Districts</span>
            </div>
            <div className="flex flex-col gap-2">
              {landmarks.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  onClick={() => onSelectDrop(lm.x, lm.y)}
                  className="flex flex-col rounded-xl bg-white/10 px-4 py-2.5 text-left transition hover:bg-amber-400 hover:text-slate-950 group"
                >
                  <span className="font-display text-lg font-bold leading-tight">
                    {lm.name}
                  </span>
                  <span className="text-[11px] text-sky-100/80 group-hover:text-slate-900">
                    {lm.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onSelectDrop(world.islandCenterX, world.islandCenterY)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap"
            >
              <Plane className="h-4 w-4" />
              Drop Metro Plaza
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-sky-100 transition hover:bg-white/20 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
