/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { DropMapOverlay } from './components/DropMapOverlay';
import { GameHud } from './components/GameHud';
import { GameModal } from './components/GameModal';
import { TitleScreen } from './components/TitleScreen';
import { SunfireEngine } from './game/engine';
import { loadProgress } from './game/storage';
import { HudSnapshot, PlayerProgress } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SunfireEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SunfireEngine(canvas, (snapshot) => {
      setHud(snapshot);
      if (snapshot.gameState === 'VICTORY' || snapshot.gameState === 'GAME_OVER') {
        setProgress(loadProgress());
      }
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const bindMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleSelectDrop = useCallback((x: number, y: number) => {
    engineRef.current?.startMatch(x, y);
  }, []);

  const handleQuickPlay = useCallback(() => {
    engineRef.current?.startMatch();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.openDropSelect();
  }, []);

  const gameState = hud?.gameState ?? 'TITLE_MENU';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0c4a6e]">
      {/* Persistent full-viewport live game canvas */}
      <canvas
        ref={canvasRef}
        className={`block h-full w-full ${gameState === 'PLAYING' ? 'cursor-none' : 'cursor-default'}`}
      />

      {/* Full-bleed Title Menu */}
      {hud && gameState === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-30">
          <TitleScreen
            heroId={hud.heroId}
            mode={hud.mode}
            muted={hud.muted}
            progress={progress}
            onSelectHero={(id) => engineRef.current?.setHero(id)}
            onSelectMode={(mode) => engineRef.current?.setMode(mode)}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onPlay={handleQuickPlay}
            onChooseDrop={() => engineRef.current?.openDropSelect()}
          />
        </div>
      )}

      {/* Interactive Sky-Drop Map Selection */}
      {hud && gameState === 'DROP_SELECT' && engineRef.current && (
        <DropMapOverlay
          world={engineRef.current.getWorld()}
          landmarks={engineRef.current.getLandmarks()}
          onSelectDrop={handleSelectDrop}
          onCancel={() => engineRef.current?.backToTitle()}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <GameHud
          hud={hud}
          onBindMinimap={bindMinimap}
          onPause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onSwitchWeapon={(slot) => engineRef.current?.switchWeapon(slot)}
          onReload={() => engineRef.current?.triggerReload()}
          onGlooWall={() => engineRef.current?.triggerGlooWall()}
          onMedkit={() => engineRef.current?.triggerMedkit()}
          onSkill={() => engineRef.current?.triggerSkill()}
          onTouchMove={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)}
          onTouchAim={(dx, dy, firing) => engineRef.current?.setTouchAim(dx, dy, firing)}
        />
      )}

      {/* Pause / Victory / Eliminated Modal */}
      {hud && (gameState === 'PAUSED' || gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
        <GameModal
          hud={hud}
          progress={progress}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={handleRestart}
          onBackHome={() => engineRef.current?.backToTitle()}
        />
      )}
    </div>
  );
}
