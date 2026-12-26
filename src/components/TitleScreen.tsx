import { Play, Volume2, VolumeX } from 'lucide-react';
import { GameMode, HEROES, HeroId, PlayerProgress } from '../game/types';

const HERO_BACKDROP = '/src/assets/images/sunfire_real_city_backdrop_1798264223371.jpg';

interface TitleScreenProps {
  heroId: HeroId;
  mode: GameMode;
  muted: boolean;
  progress: PlayerProgress;
  onSelectHero: (id: HeroId) => void;
  onSelectMode: (mode: GameMode) => void;
  onToggleMute: () => void;
  onPlay: () => void;
  onChooseDrop: () => void;
}

export function TitleScreen({
  heroId,
  mode,
  muted,
  progress,
  onSelectHero,
  onSelectMode,
  onToggleMute,
  onPlay,
  onChooseDrop,
}: TitleScreenProps) {
  const heroList = Object.values(HEROES);
  const activeHero = HEROES[heroId];

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      {/* Full-bleed vibrant key art backdrop */}
      <img
        src={HERO_BACKDROP}
        alt="Sunfire coastal metropolis skyline with glass skyscrapers, bridges, avenues, and parachutes"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Measured sunlit-to-deep scrim for high contrast readability */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#082f49]/88 via-[#082f49]/58 to-[#082f49]/35" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#082f49]/85 via-transparent to-[#082f49]/30" />

      {/* Clean minimal top strip */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <div className="font-display text-2xl font-extrabold tracking-wide text-amber-300 whitespace-nowrap shrink-0">
          Sunfire Island
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15 text-white backdrop-blur-md transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-amber-300"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </header>

      {/* Main layout anchored cleanly across desktop viewport */}
      <main className="relative z-10 flex h-[calc(100vh-80px)] flex-col justify-between px-6 pb-8 sm:px-10 lg:flex-row lg:items-end lg:gap-12 lg:pb-12">
        {/* Left: Focal headline + Play CTA + controls summary */}
        <section className="max-w-xl animate-pop-in">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-sky-100/90">
            <span>Modern City Battle Royale</span>
            <span aria-hidden="true">·</span>
            <span>{mode === 'blitz' ? '12 Exo Fighters' : '16 Exo Fighters'}</span>
            <span aria-hidden="true">·</span>
            <span>4 Energy Relays</span>
          </div>

          <h1
            className="font-display text-5xl font-extrabold leading-[0.95] text-white sm:text-7xl"
            style={{ textWrap: 'balance' }}
          >
            Drop into the city, claim the skyline.
          </h1>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-sky-50/90 sm:text-base">
            Parachute onto Metro Plaza, Skyline District, or Harbor Bayfront in full exo-armor.
            Unlock energy relays, deploy holo gloo walls, and outlast every cyber fighter.
          </p>

          {/* Mode segmented toggle */}
          <div className="mt-6 flex items-center gap-1 rounded-xl bg-slate-950/45 p-1 w-fit backdrop-blur-md">
            <button
              type="button"
              onClick={() => onSelectMode('classic')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                mode === 'classic'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              Classic (16)
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('blitz')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                mode === 'blitz'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              Rapid Blitz (12)
            </button>
          </div>

          {/* Primary Play actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onChooseDrop}
              className="flex items-center gap-2.5 rounded-xl bg-amber-400 px-8 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-950/30 transition hover:-translate-y-0.5 hover:bg-amber-300 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current" />
              Choose Drop & Play
            </button>
            <button
              type="button"
              onClick={onPlay}
              className="rounded-xl bg-white/15 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0"
            >
              Quick Drop
            </button>
          </div>

          {/* Clean unboxed key hints */}
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sky-100/80">
            <span>WASD Move</span>
            <span aria-hidden="true">·</span>
            <span>Click Fire</span>
            <span aria-hidden="true">·</span>
            <span>Q / Right-Click Gloo Wall</span>
            <span aria-hidden="true">·</span>
            <span>E Skill</span>
            <span aria-hidden="true">·</span>
            <span>H Medkit</span>
          </div>

          {/* Unboxed persistent records line */}
          {progress.matches > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-amber-200 tabular-nums">
              <span>Wins {progress.wins}</span>
              <span aria-hidden="true">·</span>
              <span>Eliminations {progress.totalKills}</span>
              <span aria-hidden="true">·</span>
              <span>Shrines {progress.shrinesUnlocked}</span>
              <span aria-hidden="true">·</span>
              <span>Coins {progress.coins}</span>
            </div>
          )}
        </section>

        {/* Right: Larger Bold Modern Exo-Fighter Selection Panel */}
        <section className="w-full max-w-xl animate-pop-in">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Select Exo Fighter
            </h2>
            <span className="text-xs text-amber-200">
              {activeHero.skillName} · {activeHero.skillShort}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3.5">
            {heroList.map((hero) => {
              const selected = hero.id === heroId;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => onSelectHero(hero.id)}
                  className={`group relative overflow-hidden rounded-2xl text-left transition duration-200 focus-visible:outline-2 focus-visible:outline-cyan-300 ${
                    selected
                      ? 'ring-3 ring-cyan-300 -translate-y-1.5 shadow-2xl shadow-cyan-950/60'
                      : 'opacity-85 hover:opacity-100 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="aspect-[4/5] w-full overflow-hidden bg-slate-900">
                    <img
                      src={hero.portraitUrl}
                      alt={`${hero.name}, ${hero.role}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="bg-gradient-to-t from-slate-950 via-slate-950/92 to-slate-950/80 px-3 py-2.5">
                    <div className="font-display text-xl font-bold leading-none text-white">
                      {hero.name}
                    </div>
                    <div className="mt-1 truncate text-[11px] text-cyan-200">
                      {hero.role}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
