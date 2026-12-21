import React, { useEffect, useMemo, useState } from 'react';
import {
  formatFightTime,
  formatScore,
  sortLeaderboard,
} from '../game/leaderboard';
import { BoutRecord, LeaderboardEntry, LeaderboardSort } from '../game/types';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  highlightId?: string | null;
  sortBy: LeaderboardSort;
  maxHeightClass?: string;
}

const BoutCell: React.FC<{ bout: BoutRecord; isFinal?: boolean }> = ({
  bout,
  isFinal = false,
}) => (
  <div className="flex flex-col items-end gap-1 leading-tight">
    <span
      className={
        isFinal
          ? 'text-[9px] sm:text-[10px] text-yellow-300'
          : 'text-[8px] sm:text-[9px] text-amber-200'
      }
    >
      {formatScore(bout.score)} <span className="text-[6px] sm:text-[7px] opacity-80">PTS</span>
    </span>
    <span
      className={
        isFinal
          ? 'text-[8px] sm:text-[9px] text-emerald-300'
          : 'text-[7px] sm:text-[8px] text-cyan-300'
      }
    >
      {formatFightTime(bout.timeSec)}
    </span>
  </div>
);

function getRankBadgeClass(rank: number): string {
  if (rank === 1) return 'border-yellow-300 bg-yellow-500/20 text-yellow-300';
  if (rank === 2) return 'border-zinc-300 bg-zinc-400/20 text-zinc-200';
  if (rank === 3) return 'border-amber-600 bg-amber-700/25 text-amber-400';
  return 'border-zinc-700 bg-zinc-900 text-zinc-400';
}

export const LeaderboardSortToggle: React.FC<{
  sortBy: LeaderboardSort;
  onSortChange: (sort: LeaderboardSort) => void;
}> = ({ sortBy, onSortChange }) => (
  <div className="flex items-center gap-1" role="group" aria-label="Ordenar clasificación">
    <span className="mr-1 hidden text-[7px] text-zinc-400 sm:inline">ORDEN:</span>
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        onSortChange('score');
      }}
      className={`rounded border px-2 py-1 text-[7px] cursor-pointer ${
        sortBy === 'score'
          ? 'border-yellow-400/80 bg-yellow-500/20 text-yellow-300'
          : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
      }`}
    >
      PUNTOS
    </button>
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        onSortChange('time');
      }}
      className={`rounded border px-2 py-1 text-[7px] cursor-pointer ${
        sortBy === 'time'
          ? 'border-cyan-400/80 bg-cyan-500/20 text-cyan-300'
          : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
      }`}
    >
      TIEMPO
    </button>
  </div>
);

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  entries,
  highlightId,
  sortBy,
  maxHeightClass = 'max-h-[340px]',
}) => {
  const sorted = useMemo(() => sortLeaderboard(entries, sortBy), [entries, sortBy]);

  return (
    <div
      className={`w-full overflow-x-auto overflow-y-auto rounded-lg border border-zinc-700/80 bg-[#070a16] ${maxHeightClass}`}
    >
      <table className="w-full min-w-[660px] border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-zinc-900 text-[7px] sm:text-[8px] uppercase tracking-wider">
          <tr className="border-b-2 border-zinc-700">
            <th scope="col" className="w-10 px-2.5 py-2.5 text-center text-zinc-400">
              #
            </th>
            <th scope="col" className="px-3 py-2.5 text-emerald-300">
              NOMBRE
            </th>
            <th scope="col" className="px-3 py-2.5 text-right text-zinc-200">
              <div>1. ELFO</div>
              <div className="mt-0.5 text-[6px] font-normal text-zinc-400">
                PTS / TIEMPO
              </div>
            </th>
            <th scope="col" className="px-3 py-2.5 text-right text-zinc-200">
              <div>2. RENO</div>
              <div className="mt-0.5 text-[6px] font-normal text-zinc-400">
                PTS / TIEMPO
              </div>
            </th>
            <th scope="col" className="px-3 py-2.5 text-right text-zinc-200">
              <div>3. PAPÁ NOEL</div>
              <div className="mt-0.5 text-[6px] font-normal text-zinc-400">
                PTS / TIEMPO
              </div>
            </th>
            <th
              scope="col"
              className="border-l border-amber-500/40 bg-amber-950/30 px-3.5 py-2.5 text-right text-yellow-300"
            >
              <div>FINAL</div>
              <div className="mt-0.5 text-[6px] font-normal text-amber-200/80">
                PTS / TIEMPO
              </div>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/90">
          {sorted.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                className="px-4 py-7 text-center text-[8px] leading-relaxed text-zinc-400"
              >
                AÚN NO HAY REGISTROS. COMPLETA EL CAMPEONATO DE 3 COMBATES PARA
                GUARDAR TU NOMBRE, TIEMPOS Y PUNTUACIÓN.
              </td>
            </tr>
          ) : (
            sorted.map((entry, idx) => {
              const rank = idx + 1;
              const isHighlighted = Boolean(highlightId && entry.id === highlightId);
              return (
                <tr
                  key={entry.id}
                  className={
                    isHighlighted
                      ? 'bg-emerald-950/45 ring-1 ring-inset ring-emerald-400/60'
                      : idx % 2 === 0
                        ? 'bg-[#070a16]'
                        : 'bg-zinc-950/70'
                  }
                >
                  <td className="px-2.5 py-2.5 text-center">
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 text-[8px] ${getRankBadgeClass(
                        rank
                      )}`}
                    >
                      {rank}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[8px] sm:text-[9px] text-white break-all">
                        {entry.playerName}
                      </span>
                      {isHighlighted && (
                        <span className="rounded bg-emerald-400 px-1 py-0.5 text-[6px] text-black">
                          NUEVO
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <BoutCell bout={entry.bouts.elf} />
                  </td>
                  <td className="px-3 py-2.5">
                    <BoutCell bout={entry.bouts.reindeer} />
                  </td>
                  <td className="px-3 py-2.5">
                    <BoutCell bout={entry.bouts.santa} />
                  </td>
                  <td className="border-l border-amber-500/30 bg-amber-950/20 px-3.5 py-2.5">
                    <BoutCell
                      bout={{ score: entry.totalScore, timeSec: entry.totalTimeSec }}
                      isFinal
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

interface LeaderboardSectionProps {
  entries: LeaderboardEntry[];
  highlightId?: string | null;
}

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  entries,
  highlightId,
}) => {
  const [sortBy, setSortBy] = useState<LeaderboardSort>('score');

  return (
    <section
      aria-labelledby="leaderboard-section-title"
      className="mt-4 w-full max-w-[820px] rounded-xl border border-zinc-700/80 bg-gradient-to-b from-zinc-900/95 to-zinc-950 p-3.5 sm:p-4 shadow-xl"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="leaderboard-section-title"
            className="text-[10px] sm:text-[11px] tracking-wider text-yellow-300"
          >
            ★ TABLA DE CLASIFICACIÓN ({entries.length})
          </h2>
          <p className="mt-1 text-[7px] text-zinc-400">
            SE CONSERVA AL INICIAR UNA NUEVA PARTIDA O RECARGAR
          </p>
        </div>
        <LeaderboardSortToggle sortBy={sortBy} onSortChange={setSortBy} />
      </div>

      <LeaderboardTable
        entries={entries}
        highlightId={highlightId}
        sortBy={sortBy}
      />
    </section>
  );
};

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  highlightId?: string | null;
  closeLabel: string;
  onClose: () => void;
  onNewGame: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  highlightId,
  closeLabel,
  onClose,
  onNewGame,
}) => {
  const [sortBy, setSortBy] = useState<LeaderboardSort>('score');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const highlightedInfo = useMemo(() => {
    if (!highlightId) return null;
    const sorted = sortLeaderboard(entries, sortBy);
    const idx = sorted.findIndex((item) => item.id === highlightId);
    if (idx === -1) return null;
    return { entry: sorted[idx], rank: idx + 1 };
  }, [entries, highlightId, sortBy]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[860px] flex-col rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#0f1630] to-[#070a16] p-4 sm:p-5 shadow-[0_0_0_3px_#05070e,0_20px_60px_rgba(0,0,0,0.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              id="leaderboard-modal-title"
              className="text-xs sm:text-sm tracking-wider text-yellow-300"
            >
              ★ TABLA DE CLASIFICACIÓN ★
            </h2>
            <p className="mt-1 text-[7px] sm:text-[8px] text-cyan-200/80">
              CAMPEONATO NAVIDEÑO · SE GUARDA ENTRE PARTIDAS
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LeaderboardSortToggle sortBy={sortBy} onSortChange={setSortBy} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar clasificación"
              className="rounded border border-zinc-600 bg-zinc-900 px-2 py-1 text-[10px] text-zinc-300 hover:bg-zinc-800 hover:text-white cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        {highlightedInfo && (
          <div className="mb-3 rounded-lg border border-emerald-400/70 bg-emerald-950/60 px-3 py-2 text-center text-[8px] sm:text-[9px] text-emerald-200">
            ¡{highlightedInfo.entry.playerName} GUARDADO EN EL PUESTO #
            {highlightedInfo.rank}! ·{' '}
            <span className="text-yellow-300">
              {formatScore(highlightedInfo.entry.totalScore)} PTS
            </span>{' '}
            ·{' '}
            <span className="text-cyan-300">
              {formatFightTime(highlightedInfo.entry.totalTimeSec)}
            </span>
          </div>
        )}

        <LeaderboardTable
          entries={entries}
          highlightId={highlightId}
          sortBy={sortBy}
          maxHeightClass="max-h-[55vh]"
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
          <span className="text-[7px] text-zinc-400">
            TOTAL DE PARTIDAS: {entries.length}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="snes-btn rounded-lg border border-zinc-600 bg-zinc-800 px-3.5 py-2 text-[8px] sm:text-[9px] text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              {closeLabel}
            </button>
            <button
              type="button"
              onClick={onNewGame}
              className="snes-btn rounded-lg border-2 border-lime-200 bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2 text-[8px] sm:text-[9px] text-white hover:from-emerald-400 cursor-pointer"
            >
              NUEVA PARTIDA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
