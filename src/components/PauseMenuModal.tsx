import React from 'react';
import { BOSS_CONFIGS } from '../game/bosses';
import { BossId, ScreenMode } from '../game/types';

interface PauseMenuModalProps {
  screen: ScreenMode;
  freePlayMode: boolean;
  bossId: BossId;
  round: number;
  playerName: string;
  onResume: () => void;
  onRestartChampionship: () => void;
  onExitGame: () => void;
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  screen,
  freePlayMode,
  bossId,
  round,
  playerName,
  onResume,
  onRestartChampionship,
  onExitGame,
}) => {
  const modeLabel =
    screen === 'title'
      ? 'MENÚ PRINCIPAL'
      : freePlayMode
        ? `MODO LIBRE · ${BOSS_CONFIGS[bossId].shortName}`
        : `CAMPEONATO · ${BOSS_CONFIGS[bossId].order}/3 (${BOSS_CONFIGS[bossId].shortName})`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-menu-title"
      onClick={onResume}
    >
      <div
        className="w-full max-w-[400px] rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#0f1630] to-[#070a16] p-5 text-center shadow-[0_0_0_3px_#05070e,0_20px_60px_rgba(0,0,0,0.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 text-[7px] tracking-widest text-cyan-300/90">
          {modeLabel}
          {screen === 'fight' ? ` · ROUND ${round}` : ''}
        </div>

        <h2
          id="pause-menu-title"
          className="text-base sm:text-lg tracking-wider text-yellow-300 drop-shadow-[2px_2px_0_#7f1d1d]"
        >
          PAUSA
        </h2>

        {playerName && (
          <p className="mt-1.5 text-[8px] text-emerald-300">
            JUGADOR: {playerName}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-nosfx="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="snes-btn w-full rounded-lg border-2 border-zinc-400 bg-gradient-to-b from-zinc-700 to-zinc-800 px-4 py-2.5 text-[9px] sm:text-[10px] tracking-wider text-white hover:from-zinc-600 cursor-pointer"
          >
            CONTINUAR
          </button>

          <button
            type="button"
            data-nosfx="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestartChampionship();
            }}
            className="snes-btn w-full rounded-lg border-2 border-lime-200 bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2.5 text-[9px] sm:text-[10px] tracking-wider text-white hover:from-emerald-400 cursor-pointer"
          >
            REINICIAR CAMPEONATO
          </button>

          <button
            type="button"
            data-nosfx="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onExitGame();
            }}
            className="snes-btn w-full rounded-lg border-2 border-rose-300 bg-gradient-to-b from-rose-600 to-red-800 px-4 py-2.5 text-[9px] sm:text-[10px] tracking-wider text-white hover:from-rose-500 cursor-pointer"
          >
            SALIR DEL JUEGO
          </button>
        </div>

        <p className="mt-4 text-[7px] text-zinc-400">
          PULSA <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">ESC</kbd> PARA CONTINUAR
        </p>
      </div>
    </div>
  );
};
