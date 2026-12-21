import React, { useEffect, useRef, useState } from 'react';
import { BOSS_CONFIGS } from '../game/bosses';
import { MAX_PLAYER_NAME_LENGTH, normalizePlayerName } from '../game/leaderboard';
import { audio } from '../game/audio';
import { StartTarget } from '../game/types';

interface NameEntryOverlayProps {
  initialName: string;
  target: StartTarget;
  isOnTitle: boolean;
  isNewGame: boolean;
  canCancel: boolean;
  suspended?: boolean;
  leaderboardCount: number;
  onConfirm: (name: string, target: StartTarget) => void;
  onSaveToMenu: (name: string) => void;
  onOpenLeaderboard: () => void;
  onCancel: () => void;
}

export const NameEntryOverlay: React.FC<NameEntryOverlayProps> = ({
  initialName,
  target,
  isOnTitle,
  isNewGame,
  canCancel,
  suspended = false,
  leaderboardCount,
  onConfirm,
  onSaveToMenu,
  onOpenLeaderboard,
  onCancel,
}) => {
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setValue(initialName);
    setError('');
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
    return () => window.clearTimeout(id);
  }, [initialName, target]);

  useEffect(() => {
    if (suspended) return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(id);
  }, [suspended]);

  useEffect(() => {
    if (!canCancel || suspended) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audio.playCancel();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canCancel, suspended, onCancel]);

  if (suspended) return null;

  const validate = (): string | null => {
    const cleaned = normalizePlayerName(value);
    if (!cleaned) {
      setError('ESCRIBE UN NOMBRE PARA CONTINUAR.');
      audio.unlock('validación de nombre', () => audio.playError());
      inputRef.current?.focus();
      return null;
    }
    setError('');
    return cleaned;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = validate();
    if (!cleaned) return;
    audio.unlock('botón Iniciar Juego', () => audio.playConfirm());
    onConfirm(cleaned, target);
  };

  const handleGoMenu = () => {
    const cleaned = validate();
    if (!cleaned) return;
    audio.unlock('botón Ir al Menú', () => audio.playConfirm());
    onSaveToMenu(cleaned);
  };

  const badgeText =
    target.kind === 'boss'
      ? `LIBRE: ${BOSS_CONFIGS[target.bossId].shortName}`
      : target.kind === 'rename'
        ? 'CAMBIAR NOMBRE'
        : isNewGame
          ? 'NUEVA PARTIDA'
          : 'CAMPEONATO (3 PELEAS)';

  const primaryLabel =
    target.kind === 'boss'
      ? '¡PELEAR!'
      : target.kind === 'rename'
        ? 'GUARDAR'
        : 'INICIAR JUEGO';

  const hintText =
    target.kind === 'boss'
      ? 'MODO LIBRE: NO SE GUARDA EN LA CLASIFICACIÓN.'
      : target.kind === 'rename'
        ? 'SE ACTUALIZARÁ TU NOMBRE EN LA PARTIDA ACTUAL.'
        : 'TU RÉCORD SE GUARDARÁ AL GANAR LOS 3 COMBATES.';

  const trimmedLen = normalizePlayerName(value).length;

  return (
    <div
      className={`absolute inset-0 z-20 flex justify-center overflow-y-auto p-2.5 sm:p-4 ${
        isOnTitle
          ? 'items-center bg-black/75 sm:items-end sm:bg-transparent sm:bg-gradient-to-b sm:from-black/10 sm:via-black/30 sm:to-black/85 sm:pb-5'
          : 'items-center bg-black/80'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="name-entry-heading"
    >
      <div className="w-full max-w-[540px] rounded-xl border-2 border-amber-400/90 bg-[#0b1024]/95 px-3.5 py-3 sm:px-5 sm:py-4 shadow-[0_0_0_2px_#05070e,0_12px_36px_rgba(0,0,0,0.9)]">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <h2
            id="name-entry-heading"
            className="text-[10px] sm:text-xs tracking-wider text-yellow-300"
          >
            {target.kind === 'rename' ? 'NOMBRE DEL JUGADOR' : 'INGRESA TU NOMBRE'}
          </h2>
          <span className="rounded border border-emerald-500/50 bg-emerald-950/70 px-2 py-0.5 text-[7px] text-emerald-300">
            {badgeText}
          </span>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="text"
                value={value}
                maxLength={MAX_PLAYER_NAME_LENGTH}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="TU NOMBRE..."
                aria-label="Nombre del jugador"
                aria-invalid={Boolean(error)}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  if (nextVal.length > value.length) {
                    audio.unlock('escritura de nombre', () => audio.playTyping());
                  }
                  setValue(nextVal);
                  if (error) setError('');
                }}
                className="w-full rounded-lg border-2 border-zinc-500 bg-[#05070e] py-2 pl-3 pr-8 text-[10px] sm:text-[11px] text-white placeholder:text-zinc-600 outline-none focus:border-emerald-400 focus:shadow-[0_0_0_2px_rgba(52,211,153,0.25)]"
              />
              {value.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setValue('');
                    setError('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Borrar nombre"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1 py-0.5 text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            <button
              type="submit"
              data-nosfx="true"
              className="snes-btn shrink-0 rounded-lg border-2 border-lime-200 bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2 text-[9px] sm:text-[10px] tracking-wider text-white hover:from-emerald-400 cursor-pointer"
            >
              {primaryLabel}
            </button>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-[7px] leading-relaxed">
            {error ? (
              <span className="text-rose-400" role="alert">
                {error}
              </span>
            ) : (
              <span className="text-cyan-200/80">{hintText}</span>
            )}
            <span className="shrink-0 text-zinc-500">
              {trimmedLen}/{MAX_PLAYER_NAME_LENGTH}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-2.5">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="snes-btn rounded border border-amber-400/60 bg-amber-950/60 px-2.5 py-1.5 text-[7px] sm:text-[8px] text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              ★ CLASIFICACIÓN ({leaderboardCount})
            </button>

            <div className="flex items-center gap-1.5">
              {target.kind === 'championship' && isOnTitle && (
                <button
                  type="button"
                  onClick={handleGoMenu}
                  className="snes-btn rounded border border-zinc-600 bg-zinc-800 px-2.5 py-1.5 text-[7px] sm:text-[8px] text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                >
                  IR AL MENÚ
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="snes-btn rounded border border-zinc-600 bg-zinc-800 px-2.5 py-1.5 text-[7px] sm:text-[8px] text-zinc-300 hover:bg-zinc-700 cursor-pointer"
                >
                  CANCELAR
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
