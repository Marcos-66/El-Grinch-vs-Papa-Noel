import React from 'react';
import { VirtualButton } from '../game/types';

interface NesControllerProps {
  onButtonChange: (btn: VirtualButton, pressed: boolean) => void;
  stars: number;
  superCharge: number;
  superMax: number;
}

export const NesController: React.FC<NesControllerProps> = ({
  onButtonChange,
  stars,
  superCharge,
  superMax,
}) => {
  const superReady = superCharge >= superMax;
  const superPct = Math.min(100, Math.floor((superCharge / Math.max(1, superMax)) * 100));
  const bindHold = (btn: VirtualButton) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onButtonChange(btn, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onButtonChange(btn, false);
    },
    onPointerCancel: () => onButtonChange(btn, false),
  });

  return (
    <div data-nosfx="true" className="mx-auto mt-3 flex w-full max-w-[740px] select-none items-center justify-between gap-3 rounded-2xl border-2 border-zinc-600 bg-gradient-to-b from-zinc-800 to-zinc-900 px-5 py-3 shadow-2xl">
      {/* 16-Bit SNES Cross D-Pad */}
      <div className="grid grid-cols-3 grid-rows-3 gap-1 w-28 h-28 shrink-0">
        <div />
        <button
          type="button"
          {...bindHold('up')}
          className="snes-btn flex items-center justify-center rounded-t bg-zinc-700 border border-zinc-500 text-[10px] text-zinc-100 hover:bg-zinc-600 active:bg-emerald-600"
          aria-label="Arriba (Cabeza)"
        >
          ▲
        </button>
        <div />

        <button
          type="button"
          {...bindHold('left')}
          className="snes-btn flex items-center justify-center rounded-l bg-zinc-700 border border-zinc-500 text-[10px] text-zinc-100 hover:bg-zinc-600 active:bg-emerald-600"
          aria-label="Esquivar Izquierda"
        >
          ◀
        </button>
        <div className="rounded bg-zinc-900 border border-zinc-700 flex items-center justify-center text-[7px] text-zinc-500">
          16B
        </div>
        <button
          type="button"
          {...bindHold('right')}
          className="snes-btn flex items-center justify-center rounded-r bg-zinc-700 border border-zinc-500 text-[10px] text-zinc-100 hover:bg-zinc-600 active:bg-emerald-600"
          aria-label="Esquivar Derecha"
        >
          ▶
        </button>

        <div />
        <button
          type="button"
          {...bindHold('down')}
          className="snes-btn flex items-center justify-center rounded-b bg-zinc-700 border border-zinc-500 text-[10px] text-zinc-100 hover:bg-zinc-600 active:bg-emerald-600"
          aria-label="Cubrirse"
        >
          ▼
        </button>
        <div />
      </div>

      {/* Center START, Star & Super Fury (R) Buttons */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          {...bindHold('superPunch')}
          className={`snes-btn rounded-xl border-2 px-3 py-1.5 text-[8px] tracking-wider ${
            superReady
              ? 'border-lime-200 bg-gradient-to-b from-lime-400 via-emerald-400 to-amber-400 text-black animate-pulse'
              : 'border-zinc-600 bg-zinc-800 text-zinc-400'
          }`}
          aria-label="Golpe Furia (R)"
        >
          {superReady ? 'R ¡FURIA!' : `R FURIA ${superPct}%`}
        </button>

        <button
          type="button"
          {...bindHold('star')}
          className={`snes-btn rounded-xl border-2 px-3 py-1.5 text-[8px] tracking-wider ${
            stars > 0
              ? 'border-yellow-200 bg-gradient-to-b from-yellow-400 to-amber-500 text-black animate-pulse'
              : 'border-zinc-600 bg-zinc-800 text-zinc-400'
          }`}
        >
          ★ ESTRELLA ({stars})
        </button>

        <button
          type="button"
          {...bindHold('start')}
          className="snes-btn rounded-full border border-zinc-500 bg-zinc-700 px-3 py-1 text-[8px] text-zinc-100 hover:bg-zinc-600"
        >
          START / ENTER
        </button>
      </div>

      {/* SNES 16-Bit Style Colored Punch Buttons */}
      <div className="flex items-center gap-3 shrink-0 rounded-full border border-zinc-700 bg-zinc-950/50 px-3 py-2">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            {...bindHold('punchLeft')}
            className="snes-btn h-14 w-14 rounded-full border-2 border-indigo-300 bg-gradient-to-b from-indigo-500 to-indigo-700 text-xs font-bold text-white hover:from-indigo-400 active:bg-indigo-300"
            aria-label="Golpe Izquierdo"
          >
            Z
          </button>
          <span className="text-[7px] text-indigo-300">IZQ</span>
        </div>

        <div className="flex flex-col items-center gap-1 -mt-4">
          <button
            type="button"
            {...bindHold('punchRight')}
            className="snes-btn h-14 w-14 rounded-full border-2 border-rose-300 bg-gradient-to-b from-rose-500 to-red-700 text-xs font-bold text-white hover:from-rose-400 active:bg-rose-300"
            aria-label="Golpe Derecho"
          >
            X
          </button>
          <span className="text-[7px] text-rose-300">DER</span>
        </div>
      </div>
    </div>
  );
};
