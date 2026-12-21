import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LeaderboardModal,
  LeaderboardSection,
} from './components/LeaderboardTable';
import { NameEntryOverlay } from './components/NameEntryOverlay';
import { NesController } from './components/NesController';
import { PauseMenuModal } from './components/PauseMenuModal';
import { audio, AudioStatus } from './game/audio';
import { NATIVE_H, NATIVE_W, PunchOutGameEngine } from './game/engine';
import {
  createLeaderboardEntry,
  insertLeaderboardEntry,
  loadLeaderboard,
  normalizePlayerName,
  saveLeaderboard,
} from './game/leaderboard';
import {
  BossId,
  HudSnapshot,
  InputState,
  LeaderboardEntry,
  StartTarget,
  VirtualButton,
} from './game/types';

const INITIAL_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  punchLeft: false,
  punchRight: false,
  star: false,
  superPunch: false,
  start: false,
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PunchOutGameEngine | null>(null);
  const keyboardInputRef = useRef<InputState>({ ...INITIAL_INPUT });
  const virtualInputRef = useRef<InputState>({ ...INITIAL_INPUT });

  const [hud, setHud] = useState<HudSnapshot>({
    screen: 'title',
    bossId: 'elf',
    bossIndex: 0,
    round: 1,
    clockSeconds: 180,
    playerHp: 100,
    playerMaxHp: 100,
    bossHp: 100,
    bossMaxHp: 100,
    hearts: 20,
    maxHearts: 20,
    stars: 0,
    superCharge: 0,
    superMax: 100,
    exhausted: false,
    score: 0,
    playerKnockdownsRound: 0,
    bossKnockdownsRound: 0,
    resultType: null,
    muted: false,
    playerName: '',
    freePlayMode: false,
  });

  // Player name & pre-game prompt state
  const [playerName, setPlayerName] = useState('');
  const [nameModalOpen, setNameModalOpen] = useState(true);
  const [pendingTarget, setPendingTarget] = useState<StartTarget>({
    kind: 'championship',
  });
  const [isNewGamePrompt, setIsNewGamePrompt] = useState(false);

  // Persistent leaderboard state (survives new games & page reloads)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard()
  );
  const [lastEntryId, setLastEntryId] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);

  const [crtEnabled, setCrtEnabled] = useState(true);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>(() => audio.getStatus());
  const [showPad, setShowPad] = useState(false);

  useEffect(() => {
    setAudioStatus(audio.getStatus());
    return audio.onStateChange((status) => {
      setAudioStatus(status);
    });
  }, []);

  const playerNameRef = useRef(playerName);
  const hudScreenRef = useRef(hud.screen);
  const nameModalOpenRef = useRef(nameModalOpen);
  const leaderboardOpenRef = useRef(leaderboardOpen);
  const pauseMenuOpenRef = useRef(pauseMenuOpen);
  const needsNameForNextRunRef = useRef(true);
  const overlayOpenRef = useRef(true);

  const clearInputs = useCallback(() => {
    keyboardInputRef.current = { ...INITIAL_INPUT };
    virtualInputRef.current = { ...INITIAL_INPUT };
  }, []);

  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  useEffect(() => {
    hudScreenRef.current = hud.screen;
  }, [hud.screen]);

  useEffect(() => {
    nameModalOpenRef.current = nameModalOpen;
  }, [nameModalOpen]);

  useEffect(() => {
    leaderboardOpenRef.current = leaderboardOpen;
  }, [leaderboardOpen]);

  useEffect(() => {
    pauseMenuOpenRef.current = pauseMenuOpen;
  }, [pauseMenuOpen]);

  // Global user-gesture audio unlock & UI click feedback.
  // AudioContext is only ever created/resumed after a real user interaction.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('button');
      if (button && !button.disabled && !button.closest('[data-nosfx]')) {
        audio.unlock('clic en botón', () => audio.playUiClick());
        return;
      }
      if (!button?.closest('[data-nosfx]')) {
        audio.unlock('clic en pantalla');
      }
    };
    const onFirstKey = () => {
      audio.unlock('primera tecla');
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onFirstKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onFirstKey, true);
    };
  }, []);

  useEffect(() => {
    const isOpen = nameModalOpen || leaderboardOpen || pauseMenuOpen;
    overlayOpenRef.current = isOpen;
    if (isOpen) {
      clearInputs();
    }
  }, [nameModalOpen, leaderboardOpen, pauseMenuOpen, clearInputs]);

  useEffect(() => {
    if (window.innerWidth < 820) {
      setShowPad(true);
    }
  }, []);

  useEffect(() => {
    const engine = new PunchOutGameEngine(
      (snapshot) => {
        setHud(snapshot);
      },
      {
        onCampaignComplete: (run) => {
          const created = createLeaderboardEntry(run);
          setLeaderboard((prev) => {
            const next = insertLeaderboardEntry(prev, created);
            if (next !== prev) {
              saveLeaderboard(next);
            }
            return next;
          });
          setLastEntryId(created.id);
          needsNameForNextRunRef.current = true;
        },
        onOpenLeaderboard: () => {
          overlayOpenRef.current = true;
          clearInputs();
          setLeaderboardOpen(true);
        },
        onTitleStart: (target) => {
          const currentName = playerNameRef.current;
          if (
            !currentName ||
            (needsNameForNextRunRef.current && target.kind === 'championship')
          ) {
            overlayOpenRef.current = true;
            clearInputs();
            setPendingTarget(target);
            setIsNewGamePrompt(Boolean(currentName));
            setNameModalOpen(true);
            return;
          }
          if (target.kind === 'championship') {
            setLastEntryId(null);
            engine.startChampionship();
          } else if (target.kind === 'boss') {
            engine.startQuickFight(target.bossId);
          }
        },
      }
    );
    engineRef.current = engine;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      const overlayOpen = overlayOpenRef.current;
      const kb = keyboardInputRef.current;
      const vt = virtualInputRef.current;
      const merged: InputState = overlayOpen
        ? INITIAL_INPUT
        : {
            left: kb.left || vt.left,
            right: kb.right || vt.right,
            up: kb.up || vt.up,
            down: kb.down || vt.down,
            punchLeft: kb.punchLeft || vt.punchLeft,
            punchRight: kb.punchRight || vt.punchRight,
            star: kb.star || vt.star,
            superPunch: kb.superPunch || vt.superPunch,
            start: kb.start || vt.start,
          };

      engine.update(dt, merged, overlayOpen);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          engine.render(ctx);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      audio.setMusic('none');
    };
  }, [clearInputs]);

  useEffect(() => {
    const mapCode = (code: string): VirtualButton | null => {
      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          return 'left';
        case 'ArrowRight':
        case 'KeyD':
          return 'right';
        case 'ArrowUp':
        case 'KeyW':
          return 'up';
        case 'ArrowDown':
        case 'KeyS':
          return 'down';
        case 'KeyZ':
        case 'KeyJ':
        case 'KeyQ':
          return 'punchLeft';
        case 'KeyX':
        case 'KeyK':
        case 'KeyE':
          return 'punchRight';
        case 'Space':
        case 'KeyC':
        case 'KeyL':
          return 'star';
        case 'KeyR':
          return 'superPunch';
        case 'Enter':
          return 'start';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) {
        if (pauseMenuOpenRef.current) {
          e.preventDefault();
          audio.unlock('tecla ESC');
          audio.playCancel();
          clearInputs();
          setPauseMenuOpen(false);
          return;
        }
        // Let NameEntryOverlay / LeaderboardModal handle their own Escape when open
        if (nameModalOpenRef.current || leaderboardOpenRef.current) {
          return;
        }
        if (hudScreenRef.current !== 'title' || Boolean(playerNameRef.current)) {
          e.preventDefault();
          audio.unlock('tecla ESC', () => audio.playOpenPanel());
          overlayOpenRef.current = true;
          clearInputs();
          setPauseMenuOpen(true);
          return;
        }
      }

      if (overlayOpenRef.current || isEditableElement(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const btn = mapCode(e.code);
      if (!btn) return;
      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
      }
      audio.unlock();
      keyboardInputRef.current[btn] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const btn = mapCode(e.code);
      if (!btn) return;
      keyboardInputRef.current[btn] = false;
    };

    const onBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [clearInputs]);

  const handleVirtualButton = useCallback((btn: VirtualButton, pressed: boolean) => {
    if (overlayOpenRef.current) {
      virtualInputRef.current[btn] = false;
      return;
    }
    if (pressed) audio.unlock();
    virtualInputRef.current[btn] = pressed;
  }, []);

  const handleCanvasClick = () => {
    if (overlayOpenRef.current) return;
    audio.unlock();
    if (hud.screen !== 'fight') {
      virtualInputRef.current.start = true;
      window.setTimeout(() => {
        virtualInputRef.current.start = false;
      }, 90);
    }
  };

  const applyPlayerName = useCallback((rawName: string): string => {
    const cleaned = normalizePlayerName(rawName);
    playerNameRef.current = cleaned;
    setPlayerName(cleaned);
    engineRef.current?.setPlayerName(cleaned);
    return cleaned;
  }, []);

  const handleConfirmName = useCallback(
    (name: string, target: StartTarget) => {
      audio.unlock();
      const cleaned = applyPlayerName(name);
      if (!cleaned) return;
      needsNameForNextRunRef.current = false;
      clearInputs();
      setNameModalOpen(false);
      setLeaderboardOpen(false);

      if (target.kind === 'championship') {
        setLastEntryId(null);
        engineRef.current?.startChampionship();
      } else if (target.kind === 'boss') {
        engineRef.current?.startQuickFight(target.bossId);
      }
    },
    [applyPlayerName, clearInputs]
  );

  const handleSaveNameToMenu = useCallback(
    (name: string) => {
      audio.unlock();
      const cleaned = applyPlayerName(name);
      if (!cleaned) return;
      needsNameForNextRunRef.current = false;
      clearInputs();
      setNameModalOpen(false);
      engineRef.current?.returnToTitle();
    },
    [applyPlayerName, clearInputs]
  );

  const handleCancelNameModal = useCallback(() => {
    if (!playerNameRef.current) return;
    clearInputs();
    setNameModalOpen(false);
  }, [clearInputs]);

  const openPauseMenu = useCallback(() => {
    audio.unlock('botón Pausa', () => audio.playOpenPanel());
    overlayOpenRef.current = true;
    clearInputs();
    setPauseMenuOpen(true);
  }, [clearInputs]);

  const handleResumePause = useCallback(() => {
    audio.playCancel();
    clearInputs();
    setPauseMenuOpen(false);
  }, [clearInputs]);

  const handleRestartChampionship = useCallback(() => {
    audio.unlock('reiniciar campeonato', () => audio.playConfirm());
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(false);
    if (!playerNameRef.current) {
      setPendingTarget({ kind: 'championship' });
      setIsNewGamePrompt(true);
      setNameModalOpen(true);
      return;
    }
    setNameModalOpen(false);
    needsNameForNextRunRef.current = false;
    setLastEntryId(null);
    engineRef.current?.startChampionship();
  }, [clearInputs]);

  const handleExitGame = useCallback(() => {
    audio.unlock('salir del juego', () => audio.playCancel());
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(false);
    setNameModalOpen(false);
    needsNameForNextRunRef.current = true;
    engineRef.current?.returnToTitle();
  }, [clearInputs]);

  const openNewGamePrompt = useCallback(() => {
    audio.unlock();
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(false);
    if (hud.screen === 'campaign_win' || hud.screen === 'ko_end') {
      engineRef.current?.returnToTitle();
    }
    setPendingTarget({ kind: 'championship' });
    setIsNewGamePrompt(Boolean(playerNameRef.current || leaderboard.length > 0));
    setNameModalOpen(true);
  }, [clearInputs, hud.screen, leaderboard.length]);

  const openRenamePrompt = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audio.unlock();
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(false);
    setPendingTarget({ kind: 'rename' });
    setIsNewGamePrompt(false);
    setNameModalOpen(true);
  };

  const handleOpenLeaderboard = useCallback(() => {
    audio.unlock();
    audio.playOpenPanel();
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(true);
  }, [clearInputs]);

  const handleCloseLeaderboard = useCallback(() => {
    audio.playCancel();
    clearInputs();
    setLeaderboardOpen(false);
    if (!playerNameRef.current) {
      setNameModalOpen(true);
    }
  }, [clearInputs]);

  const handleSoundButton = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    // If audio is locked or muted, activate/unmute and play a test chime so user can verify it works.
    if (!audioStatus.unlocked || audioStatus.muted) {
      audio.playTestSound();
      return;
    }
    audio.setMuted(true);
  };

  const handleTestSound = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audio.playTestSound();
  };

  const launchChampionship = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    openNewGamePrompt();
  };

  const launchBoss = (bossId: BossId, e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    audio.unlock();
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(false);
    if (!playerNameRef.current) {
      setPendingTarget({ kind: 'boss', bossId });
      setIsNewGamePrompt(false);
      setNameModalOpen(true);
      return;
    }
    setNameModalOpen(false);
    engineRef.current?.startQuickFight(bossId);
  };

  const goMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    clearInputs();
    setPauseMenuOpen(false);
    setLeaderboardOpen(false);
    engineRef.current?.returnToTitle();
    if (!playerNameRef.current) {
      setPendingTarget({ kind: 'championship' });
      setNameModalOpen(true);
    } else {
      setNameModalOpen(false);
    }
  };

  const isInChampionship = hud.screen !== 'title' && !hud.freePlayMode;

  const leaderboardCloseLabel =
    hud.screen === 'fight'
      ? 'REANUDAR'
      : hud.screen === 'campaign_win'
        ? 'VER PODIO'
        : 'CERRAR';

  return (
    <div className="min-h-screen w-full bg-[#05070e] text-zinc-100 flex flex-col items-center justify-start px-3 pt-3 pb-20 sm:pt-5 sm:pb-20">
      {/* Compact 16-Bit SNES Arcade Top Bar */}
      <header className="w-full max-w-[820px] mb-2.5 flex flex-col gap-2 rounded-xl border border-zinc-700/80 bg-gradient-to-b from-zinc-900 to-zinc-950 px-3.5 py-2 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <button
              type="button"
              onClick={goMenu}
              className="text-[9px] sm:text-[11px] tracking-wider text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              GRINCH SUPER PUNCH-OUT!!
            </button>
          </div>

          {/* Player Badge + Leaderboard + Hardware Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            {playerName && (
              <button
                type="button"
                onClick={openRenamePrompt}
                title="Cambiar nombre del jugador"
                className="rounded border border-emerald-500/60 bg-emerald-950/60 px-2 py-1 text-[8px] text-emerald-200 hover:bg-emerald-900/70 cursor-pointer"
              >
                {playerName}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                handleOpenLeaderboard();
              }}
              className="snes-btn rounded border border-yellow-400/70 bg-amber-950/70 px-2 py-1 text-[8px] text-yellow-300 hover:bg-amber-900/80 cursor-pointer"
            >
              ★ TABLA ({leaderboard.length})
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setCrtEnabled((v) => !v);
              }}
              className={`rounded border px-2 py-1 text-[8px] cursor-pointer ${
                crtEnabled
                  ? 'border-cyan-500/60 bg-cyan-950/60 text-cyan-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              CRT
            </button>
            <button
              type="button"
              data-nosfx="true"
              onClick={handleSoundButton}
              title="Activar/silenciar audio y probar sonido"
              className={`rounded border px-2 py-1 text-[8px] cursor-pointer ${
                audioStatus.muted
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-500'
                  : audioStatus.unlocked
                    ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-300'
                    : 'border-amber-500/70 bg-amber-950/60 text-amber-300'
              }`}
            >
              {audioStatus.muted ? '🔇 MUDO' : '🔊 SONIDO'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowPad((v) => !v);
              }}
              className={`rounded border px-2 py-1 text-[8px] cursor-pointer ${
                showPad
                  ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              MANDO
            </button>
          </div>
        </div>

        {/* New Championship + Free-Play Selector (hidden once championship starts) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-1.5">
          <button
            type="button"
            onClick={launchChampionship}
            className="snes-btn rounded bg-gradient-to-b from-emerald-600 to-emerald-800 hover:from-emerald-500 px-2.5 py-1 text-[8px] text-white cursor-pointer"
          >
            NUEVA PARTIDA (CAMPEONATO)
          </button>

          {!isInChampionship ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="hidden text-[7px] text-zinc-500 sm:inline">
                LIBRE:
              </span>
              <button
                type="button"
                onClick={(e) => launchBoss('elf', e)}
                className={`snes-btn rounded px-2 py-1 text-[8px] cursor-pointer ${
                  hud.screen !== 'title' && hud.bossId === 'elf'
                    ? 'bg-gradient-to-b from-red-500 to-red-700 text-white ring-1 ring-yellow-300'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                1.ELFO
              </button>
              <button
                type="button"
                onClick={(e) => launchBoss('reindeer', e)}
                className={`snes-btn rounded px-2 py-1 text-[8px] cursor-pointer ${
                  hud.screen !== 'title' && hud.bossId === 'reindeer'
                    ? 'bg-gradient-to-b from-red-500 to-red-700 text-white ring-1 ring-yellow-300'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                2.RENO
              </button>
              <button
                type="button"
                onClick={(e) => launchBoss('santa', e)}
                className={`snes-btn rounded px-2 py-1 text-[8px] cursor-pointer ${
                  hud.screen !== 'title' && hud.bossId === 'santa'
                    ? 'bg-gradient-to-b from-red-500 to-red-700 text-white ring-1 ring-yellow-300'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                3.PAPÁ NOEL
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-nosfx="true"
              onClick={(e) => {
                e.currentTarget.blur();
                openPauseMenu();
              }}
              className="snes-btn rounded border border-zinc-600 bg-zinc-800 px-2.5 py-1 text-[8px] text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              ESC · PAUSA
            </button>
          )}
        </div>
      </header>

      {/* Main 16-Bit SNES CRT Screen Bezel */}
      <main className="relative w-full max-w-[760px]">
        <div className="relative mx-auto aspect-[384/288] w-full overflow-hidden rounded-2xl border-4 border-zinc-700 bg-black shadow-[0_0_60px_rgba(0,0,0,0.95),0_0_32px_rgba(16,185,129,0.16)]">
          <canvas
            ref={canvasRef}
            width={NATIVE_W}
            height={NATIVE_H}
            onClick={handleCanvasClick}
            className="pixel-canvas h-full w-full block cursor-pointer"
          />
          {crtEnabled && (
            <div className="crt-scanlines pointer-events-none absolute inset-0 z-10" />
          )}
          {nameModalOpen && (
            <NameEntryOverlay
              initialName={playerName}
              target={pendingTarget}
              isOnTitle={hud.screen === 'title'}
              isNewGame={isNewGamePrompt}
              canCancel={Boolean(playerName)}
              suspended={leaderboardOpen}
              leaderboardCount={leaderboard.length}
              onConfirm={handleConfirmName}
              onSaveToMenu={handleSaveNameToMenu}
              onOpenLeaderboard={handleOpenLeaderboard}
              onCancel={handleCancelNameModal}
            />
          )}
        </div>
      </main>

      {/* Quick Post-Championship Actions (keeps the podium screen unobstructed) */}
      {hud.screen === 'campaign_win' && !nameModalOpen && (
        <div className="mt-3 flex w-full max-w-[760px] flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleOpenLeaderboard();
            }}
            className="snes-btn rounded-lg border-2 border-yellow-200 bg-gradient-to-b from-amber-400 to-amber-600 px-4 py-2 text-[9px] text-black hover:from-yellow-300 cursor-pointer"
          >
            ★ VER CLASIFICACIÓN
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              openNewGamePrompt();
            }}
            className="snes-btn rounded-lg border-2 border-lime-200 bg-gradient-to-b from-emerald-500 to-emerald-700 px-4 py-2 text-[9px] text-white hover:from-emerald-400 cursor-pointer"
          >
            NUEVA PARTIDA
          </button>
        </div>
      )}

      {/* Optional On-Screen 16-Bit SNES Controller */}
      {showPad && (
        <NesController
          onButtonChange={handleVirtualButton}
          stars={hud.stars}
          superCharge={hud.superCharge}
          superMax={hud.superMax}
        />
      )}

      {/* Concise Spanish Controls Strip */}
      <footer className="mt-3 w-full max-w-[820px] rounded-xl border border-zinc-800/80 bg-zinc-950/85 px-3 py-2.5 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[8px] sm:text-[9px] text-zinc-300">
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-emerald-300">←/→</kbd>{' '}
            o <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-emerald-300">A/D</kbd>{' '}
            ESQUIVAR
          </span>
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-emerald-300">↓/S</kbd>{' '}
            CUBRIR
          </span>
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-indigo-300">Z / X</kbd>{' '}
            o <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-indigo-300">J / K</kbd>{' '}
            GOLPE CUERPO
          </span>
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-amber-300">↑ + Z/X</kbd>{' '}
            GOLPE CABEZA
          </span>
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-yellow-300">ESPACIO</kbd>{' '}
            ★ ESTRELLA
          </span>
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-lime-300">R</kbd>{' '}
            FURIA (QUITA ROUND)
          </span>
          <span>
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">ESC</kbd>{' '}
            PAUSA
          </span>
        </div>
      </footer>

      {/* Persistent Leaderboard Panel */}
      <LeaderboardSection entries={leaderboard} highlightId={lastEntryId} />

      {/* Focused Leaderboard Modal (after podium or via ★ TABLA) */}
      {leaderboardOpen && (
        <LeaderboardModal
          entries={leaderboard}
          highlightId={lastEntryId}
          closeLabel={leaderboardCloseLabel}
          onClose={handleCloseLeaderboard}
          onNewGame={openNewGamePrompt}
        />
      )}

      {/* ESC Pause Menu Modal (Continue / Restart Championship / Exit Game) */}
      {pauseMenuOpen && (
        <PauseMenuModal
          screen={hud.screen}
          freePlayMode={hud.freePlayMode}
          bossId={hud.bossId}
          round={hud.round}
          playerName={playerName}
          onResume={handleResumePause}
          onRestartChampionship={handleRestartChampionship}
          onExitGame={handleExitGame}
        />
      )}

      {/* Always-visible floating sound / test button in the bottom-right corner */}
      <div
        data-nosfx="true"
        className="fixed bottom-3 right-3 z-[60] flex items-center gap-1.5 rounded-xl border-2 border-zinc-700 bg-zinc-950/95 p-1.5 shadow-[0_6px_24px_rgba(0,0,0,0.9)] backdrop-blur-sm"
      >
        <button
          type="button"
          onClick={handleSoundButton}
          aria-label={
            audioStatus.muted
              ? 'Activar sonido'
              : audioStatus.unlocked
                ? 'Silenciar sonido'
                : 'Activar y probar sonido'
          }
          title={
            audioStatus.muted
              ? 'Activar y probar sonido'
              : audioStatus.unlocked
                ? 'Silenciar sonido'
                : 'Haz clic para activar y probar el audio'
          }
          className={`snes-btn flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[9px] sm:text-[10px] cursor-pointer ${
            audioStatus.muted
              ? 'border-zinc-600 bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              : audioStatus.unlocked
                ? 'border-emerald-400/80 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900/90'
                : 'border-amber-400/90 bg-amber-950/80 text-amber-200 hover:bg-amber-900/90 animate-pulse'
          }`}
        >
          <span className="text-sm leading-none">
            {audioStatus.muted ? '🔇' : '🔊'}
          </span>
          <span className="hidden sm:inline">
            {audioStatus.muted
              ? 'MUDO'
              : audioStatus.unlocked
                ? 'ON'
                : 'ACTIVAR'}
          </span>
        </button>

        {!audioStatus.muted && (
          <button
            type="button"
            onClick={handleTestSound}
            title="Reproducir sonido de prueba"
            aria-label="Probar sonido"
            className="snes-btn rounded-lg border border-yellow-400/70 bg-amber-500/20 px-2 py-1.5 text-[8px] text-yellow-300 hover:bg-amber-500/35 cursor-pointer"
          >
            PROBAR
          </button>
        )}
      </div>
    </div>
  );
}
