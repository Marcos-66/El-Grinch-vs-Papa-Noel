import { audio } from './audio';
import { BOSS_CONFIGS, BOSS_ORDER } from './bosses';
import {
  formatFightTime,
  formatScore,
  normalizePlayerName,
  roundTenths,
} from './leaderboard';
import { NES } from './palette';
import {
  HUD_HEART_GRID,
  HUD_STAR_GRID,
  compileGridSprite,
  drawDitherRect,
  drawPixelEllipse,
  drawPixelText,
} from './pixelArt';
import { getBossPortrait, getBossSprite } from './spritesBosses';
import {
  getGrinchFrontVictorySprite,
  getGrinchPortrait,
  getGrinchSprite,
  getMaxSprite,
  getRefereeSprite,
} from './spritesGrinch';
import {
  BossAttackDef,
  BossConfig,
  BossId,
  BossState,
  BoutRecord,
  CompletedCampaignRun,
  FloatingText,
  HudSnapshot,
  InputState,
  Particle,
  PlayerAction,
  PunchTarget,
  ScreenMode,
  Side,
  StartTarget,
} from './types';

export interface EngineCallbacks {
  onCampaignComplete?: (run: CompletedCampaignRun) => void;
  onOpenLeaderboard?: () => void;
  onTitleStart?: (target: StartTarget) => void;
}

// 16-Bit SNES / Arcade Crisp Native Resolution (1.5x NES -> 2.25x pixel detail!)
export const NATIVE_W = 384;
export const NATIVE_H = 288;
const CX = NATIVE_W / 2; // 192

const PLAYER_MAX_HP = 100;
const PLAYER_MAX_HEARTS = 20;
const PLAYER_MAX_SUPER = 100;
const SUPER_GAIN_DODGE = 20;
const SUPER_GAIN_DODGE_UNBLOCKABLE = 25;
const SUPER_GAIN_BLOCK = 15;

export class PunchOutGameEngine {
  private screen: ScreenMode = 'title';
  private animTick = 0;
  private stateTimerMs = 0;

  // Campaign / selection state
  private bossIndex = 0;
  private freePlayMode = false;
  private titleMenuSelection = 0;
  private titleFreeBossIndex = 0;

  // Fight state
  private round = 1;
  private roundClockGameSec = 180;
  private introTimerMs = 0;
  private introBanner = '';
  private hitStopMs = 0;
  private shakeMs = 0;
  private shakeMag = 0;
  private flashScreenMs = 0;
  private flashScreenColor: string = NES.WHITE;
  private crowdExcitementMs = 0;

  // Player state
  private playerHp = PLAYER_MAX_HP;
  private playerHpTrail = PLAYER_MAX_HP;
  private hearts = PLAYER_MAX_HEARTS;
  private stars = 0;
  private superCharge = 0;
  private superChargeDisplay = 0;
  private superGainFlashMs = 0;
  private superImpactMs = 0;
  private superKnockdowns = 0;
  private roundWonBySuper = false;
  private exhausted = false;
  private exhaustRecoverProgress = 0;
  private playerAction: PlayerAction = 'idle';
  private playerActionMs = 0;
  private playerActionDurationMs = 0;
  private punchHitChecked = false;
  private playerInvulnMs = 0;
  private dodgeCooldownMs = 0;
  private playerKnockdownsRound = 0;
  private playerDownCount = 0;
  private playerGetupMash = 0;
  private playerName = '';
  private score = 0;
  private matchStartScore = 0;
  private matchTimeSec = 0;
  private totalTimeSec = 0;
  private boutResults: Partial<Record<BossId, BoutRecord>> = {};
  private lastBoutResult: BoutRecord | null = null;
  private runRecorded = false;

  // Boss state
  private bossConfig: BossConfig = BOSS_CONFIGS.elf;
  private bossHp = 100;
  private bossHpTrail = 100;
  private bossState: BossState = 'idle';
  private bossStateMs = 0;
  private currentAttack: BossAttackDef | null = null;
  private attackHitChecked = false;
  private bossKnockdownsRound = 0;
  private bossTotalKnockdowns = 0;
  private bossCounterWindowMs = 0;
  private bossStarAwardedThisWindow = false;
  private bossAttackCooldownMs = 1100;
  private bossGuardTimerMs = 1800;
  private noseBeepStep = 0;
  private bossDownOffsetY = 0;
  private bossShakeX = 0;

  // Referee & Knockdown state
  private refActive = false;
  private refTarget: 'boss' | 'player' | null = null;
  private refMode: 'count' | 'tko' | 'super_ko' | 'super_round' = 'count';
  private refX = 398;
  private refCount = 0;
  private refCountTimerMs = 0;
  private refGetupTargetCount = 10;
  private refSpeech = '';

  // Match result
  private resultType: HudSnapshot['resultType'] = null;
  private resultSubtext = '';
  private maxTipIndex = 0;

  // Particles & Floating Text & Snow
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private snowflakes: Array<{ x: number; y: number; speed: number; drift: number; size: number }> = [];

  // Input tracking
  private prevInput: InputState = {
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
  private bufferedAction:
    | 'dodge_left'
    | 'dodge_right'
    | 'punch_left'
    | 'punch_right'
    | 'star'
    | 'super'
    | null = null;
  private bufferTimerMs = 0;

  private onHudUpdate?: (hud: HudSnapshot) => void;
  private callbacks?: EngineCallbacks;
  private hudSyncCounter = 0;

  constructor(onHudUpdate?: (hud: HudSnapshot) => void, callbacks?: EngineCallbacks) {
    this.onHudUpdate = onHudUpdate;
    this.callbacks = callbacks;
    for (let i = 0; i < 58; i++) {
      this.snowflakes.push({
        x: Math.random() * NATIVE_W,
        y: Math.random() * NATIVE_H,
        speed: 14 + Math.random() * 24,
        drift: (Math.random() - 0.5) * 12,
        size: i % 3 === 0 ? 2 : 1,
      });
    }
    audio.setMusic('title');
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      screen: this.screen,
      bossId: this.bossConfig.id,
      bossIndex: this.bossIndex,
      round: this.round,
      clockSeconds: Math.max(0, Math.ceil(this.roundClockGameSec)),
      playerHp: Math.max(0, Math.ceil(this.playerHp)),
      playerMaxHp: PLAYER_MAX_HP,
      bossHp: Math.max(0, Math.ceil(this.bossHp)),
      bossMaxHp: this.bossConfig.maxHp,
      hearts: this.hearts,
      maxHearts: PLAYER_MAX_HEARTS,
      stars: this.stars,
      superCharge: Math.floor(this.superCharge),
      superMax: PLAYER_MAX_SUPER,
      exhausted: this.exhausted,
      score: this.score,
      playerKnockdownsRound: this.playerKnockdownsRound,
      bossKnockdownsRound: this.bossKnockdownsRound,
      resultType: this.resultType,
      muted: audio.isMuted(),
      playerName: this.playerName,
      freePlayMode: this.freePlayMode,
    };
  }

  public setPlayerName(name: string) {
    this.playerName = normalizePlayerName(name);
    this.emitHud();
  }

  private getDisplayName(): string {
    return this.playerName || 'EL GRINCH';
  }

  private getCompletedBoutsScore(): number {
    let sum = 0;
    for (const id of BOSS_ORDER) {
      sum += this.boutResults[id]?.score ?? 0;
    }
    return sum;
  }

  private getCompletedBoutsTime(): number {
    let totalTenths = 0;
    for (const id of BOSS_ORDER) {
      const rec = this.boutResults[id];
      if (rec) totalTenths += Math.round(rec.timeSec * 10);
    }
    return totalTenths / 10;
  }

  private resetRunTracking() {
    this.boutResults = {};
    this.lastBoutResult = null;
    this.runRecorded = false;
    this.score = 0;
    this.matchStartScore = 0;
    this.matchTimeSec = 0;
    this.totalTimeSec = 0;
  }

  public startQuickFight(bossId: BossId) {
    audio.unlock();
    this.freePlayMode = true;
    this.bossIndex = BOSS_ORDER.indexOf(bossId);
    this.resetRunTracking();
    this.enterVsScreen(bossId);
  }

  public startChampionship() {
    audio.unlock();
    this.freePlayMode = false;
    this.bossIndex = 0;
    this.resetRunTracking();
    this.enterVsScreen(BOSS_ORDER[0]);
  }

  public returnToTitle() {
    this.screen = 'title';
    audio.setMusic('title');
    this.emitHud();
  }

  private enterVsScreen(bossId: BossId) {
    this.bossConfig = BOSS_CONFIGS[bossId];
    this.screen = 'vs';
    this.stateTimerMs = 0;
    this.maxTipIndex = 0;
    audio.setMusic('vs');
    this.emitHud();
  }

  private startMatch(bossId: BossId) {
    this.bossConfig = BOSS_CONFIGS[bossId];
    // Anchor score/time to already-won championship bouts so rematches cannot farm points
    // and the final totals always equal the exact sum of the 3 winning fights.
    const baseScore = this.freePlayMode ? 0 : this.getCompletedBoutsScore();
    const baseTime = this.freePlayMode ? 0 : this.getCompletedBoutsTime();
    this.score = baseScore;
    this.matchStartScore = baseScore;
    this.totalTimeSec = baseTime;
    this.matchTimeSec = 0;
    this.lastBoutResult = null;
    this.round = 1;
    this.playerHp = PLAYER_MAX_HP;
    this.playerHpTrail = PLAYER_MAX_HP;
    this.hearts = PLAYER_MAX_HEARTS;
    this.stars = 0;
    this.superCharge = 0;
    this.superChargeDisplay = 0;
    this.superGainFlashMs = 0;
    this.superImpactMs = 0;
    this.superKnockdowns = 0;
    this.roundWonBySuper = false;
    this.playerDownCount = 0;
    this.exhausted = false;
    this.exhaustRecoverProgress = 0;
    this.bossHp = this.bossConfig.maxHp;
    this.bossHpTrail = this.bossConfig.maxHp;
    this.bossTotalKnockdowns = 0;
    this.resultType = null;
    this.particles = [];
    this.texts = [];
    this.startRound(1);
  }

  private startRound(roundNum: number) {
    this.screen = 'fight';
    this.round = roundNum;
    this.roundClockGameSec = 180;
    this.roundWonBySuper = false;
    this.playerKnockdownsRound = 0;
    this.bossKnockdownsRound = 0;
    this.playerAction = 'idle';
    this.playerActionMs = 0;
    this.playerInvulnMs = 0;
    this.dodgeCooldownMs = 0;
    this.bufferedAction = null;
    this.bufferTimerMs = 0;
    this.superImpactMs = 0;
    this.bossState = 'guard_high';
    this.bossStateMs = 0;
    this.currentAttack = null;
    this.bossCounterWindowMs = 0;
    this.bossAttackCooldownMs = 1100;
    this.bossGuardTimerMs = 1600;
    this.bossDownOffsetY = 0;
    this.bossShakeX = 0;

    this.refActive = false;
    this.refTarget = null;
    this.refMode = 'count';
    this.refX = 398;
    this.refSpeech = '';

    this.introTimerMs = 1500;
    this.introBanner = `¡ROUND ${roundNum}!`;
    audio.playBell(2);
    audio.setMusic('fight');
    this.emitHud();
  }

  // =========================================================================
  // Main 60fps Update Tick
  // =========================================================================
  public update(dtMs: number, input: InputState, paused = false) {
    if (paused && this.screen === 'fight') {
      this.prevInput = { ...input };
      return;
    }
    const clampedDt = Math.min(dtMs, 50);
    this.animTick++;

    for (const s of this.snowflakes) {
      s.y += (s.speed * clampedDt) / 1000;
      s.x += (s.drift * clampedDt) / 1000;
      if (s.y > NATIVE_H) {
        s.y = -2;
        s.x = Math.random() * NATIVE_W;
      }
      if (s.x < 0) s.x += NATIVE_W;
      if (s.x >= NATIVE_W) s.x -= NATIVE_W;
    }

    // Smooth 16-bit trailing chip health drain!
    if (this.playerHpTrail > this.playerHp) {
      this.playerHpTrail = Math.max(
        this.playerHp,
        this.playerHpTrail - (clampedDt / 1000) * 42
      );
    } else {
      this.playerHpTrail = this.playerHp;
    }
    if (this.bossHpTrail > this.bossHp) {
      const drainRate = Math.max(55, (this.bossHpTrail - this.bossHp) * 3.0);
      this.bossHpTrail = Math.max(
        this.bossHp,
        this.bossHpTrail - (clampedDt / 1000) * drainRate
      );
    } else {
      this.bossHpTrail = this.bossHp;
    }

    // Smooth 16-bit super gauge fill / discharge animation
    if (this.superChargeDisplay < this.superCharge) {
      this.superChargeDisplay = Math.min(
        this.superCharge,
        this.superChargeDisplay + (clampedDt / 1000) * 140
      );
    } else if (this.superChargeDisplay > this.superCharge) {
      this.superChargeDisplay = Math.max(
        this.superCharge,
        this.superChargeDisplay - (clampedDt / 1000) * 300
      );
    }

    const justPressed = {
      left: input.left && !this.prevInput.left,
      right: input.right && !this.prevInput.right,
      up: input.up && !this.prevInput.up,
      down: input.down && !this.prevInput.down,
      punchLeft: input.punchLeft && !this.prevInput.punchLeft,
      punchRight: input.punchRight && !this.prevInput.punchRight,
      star: input.star && !this.prevInput.star,
      superPunch: input.superPunch && !this.prevInput.superPunch,
      start: input.start && !this.prevInput.start,
    };

    this.stateTimerMs += clampedDt;
    this.updateParticles(clampedDt);

    if (this.screen === 'title') {
      this.updateTitle(justPressed);
    } else if (this.screen === 'vs') {
      this.updateVs(justPressed);
    } else if (this.screen === 'fight') {
      this.updateFight(clampedDt, input, justPressed);
    } else if (this.screen === 'round_end') {
      this.updateRoundEnd(justPressed);
    } else if (this.screen === 'ko_end') {
      this.updateKoEnd(justPressed);
    } else if (this.screen === 'campaign_win') {
      this.updateCampaignWin(justPressed);
    }

    this.prevInput = { ...input };

    this.hudSyncCounter++;
    if (this.hudSyncCounter % 4 === 0) {
      this.emitHud();
    }
  }

  private emitHud() {
    this.onHudUpdate?.(this.getHudSnapshot());
  }

  private updateTitle(justPressed: Record<keyof InputState, boolean>) {
    if (justPressed.up || justPressed.down) {
      this.titleMenuSelection = this.titleMenuSelection === 0 ? 1 : 0;
      audio.playMenuMove();
    }
    if (this.titleMenuSelection === 1) {
      if (justPressed.left) {
        this.titleFreeBossIndex =
          (this.titleFreeBossIndex + BOSS_ORDER.length - 1) % BOSS_ORDER.length;
        audio.playMenuMove();
      } else if (justPressed.right) {
        this.titleFreeBossIndex = (this.titleFreeBossIndex + 1) % BOSS_ORDER.length;
        audio.playMenuMove();
      }
    }
    if (justPressed.start || justPressed.punchLeft || justPressed.punchRight || justPressed.star) {
      audio.unlock();
      audio.playConfirm();
      const target: StartTarget =
        this.titleMenuSelection === 0
          ? { kind: 'championship' }
          : { kind: 'boss', bossId: BOSS_ORDER[this.titleFreeBossIndex] };
      if (this.callbacks?.onTitleStart) {
        this.callbacks.onTitleStart(target);
      } else if (target.kind === 'championship') {
        this.startChampionship();
      } else {
        this.startQuickFight(target.bossId);
      }
    }
  }

  private updateVs(justPressed: Record<keyof InputState, boolean>) {
    if (
      this.stateTimerMs > 450 &&
      (justPressed.start || justPressed.punchLeft || justPressed.punchRight || justPressed.star)
    ) {
      audio.playConfirm();
      this.startMatch(this.bossConfig.id);
    }
  }

  private updateRoundEnd(justPressed: Record<keyof InputState, boolean>) {
    if (
      this.stateTimerMs > 700 &&
      (justPressed.start || justPressed.punchLeft || justPressed.punchRight || justPressed.star)
    ) {
      this.playerHp = Math.min(PLAYER_MAX_HP, this.playerHp + 32);
      this.playerHpTrail = this.playerHp;
      this.hearts = Math.min(PLAYER_MAX_HEARTS, Math.max(12, this.hearts + 8));
      this.exhausted = false;
      if (this.roundWonBySuper) {
        const hpPct =
          this.bossConfig.getupHealthPercents[this.bossTotalKnockdowns - 1] ?? 0.35;
        this.bossHp = Math.round(this.bossConfig.maxHp * hpPct);
      } else {
        this.bossHp = Math.min(
          this.bossConfig.maxHp,
          this.bossHp + Math.round(this.bossConfig.maxHp * 0.2)
        );
      }
      this.bossHpTrail = this.bossHp;
      audio.playConfirm();
      this.startRound(this.round + 1);
    }
  }

  private updateKoEnd(justPressed: Record<keyof InputState, boolean>) {
    if (
      this.stateTimerMs > 800 &&
      (justPressed.start || justPressed.punchLeft || justPressed.punchRight || justPressed.star)
    ) {
      const won =
        this.resultType === 'win_ko' ||
        this.resultType === 'win_tko' ||
        this.resultType === 'win_dec';

      audio.playConfirm();
      if (won) {
        if (this.freePlayMode) {
          this.returnToTitle();
        } else if (this.bossIndex + 1 < BOSS_ORDER.length) {
          this.bossIndex++;
          this.enterVsScreen(BOSS_ORDER[this.bossIndex]);
        } else {
          this.screen = 'campaign_win';
          this.stateTimerMs = 0;
          audio.setMusic('win');
          this.emitHud();
        }
      } else {
        this.startMatch(this.bossConfig.id);
      }
    }
  }

  private updateCampaignWin(justPressed: Record<keyof InputState, boolean>) {
    if (this.animTick % 20 === 0) {
      this.spawnBurst(
        50 + Math.random() * 284,
        46 + Math.random() * 75,
        ['star', 'spark'][Math.floor(Math.random() * 2)] as 'star' | 'spark',
        NES.YELLOW_BRIGHT,
        12
      );
    }
    if (
      this.stateTimerMs > 800 &&
      (justPressed.start || justPressed.punchLeft || justPressed.punchRight || justPressed.star)
    ) {
      if (this.callbacks?.onOpenLeaderboard) {
        audio.playOpenPanel();
        this.callbacks.onOpenLeaderboard();
      } else {
        this.returnToTitle();
      }
    }
  }

  // =========================================================================
  // Core Fight Loop
  // =========================================================================
  private updateFight(
    dt: number,
    input: InputState,
    justPressed: Record<keyof InputState, boolean>
  ) {
    if (this.flashScreenMs > 0) this.flashScreenMs -= dt;
    if (this.shakeMs > 0) this.shakeMs -= dt;
    if (this.crowdExcitementMs > 0) this.crowdExcitementMs -= dt;
    if (this.superGainFlashMs > 0) this.superGainFlashMs -= dt;
    if (this.bossShakeX !== 0) this.bossShakeX *= 0.8;

    if (this.hitStopMs > 0) {
      this.hitStopMs -= dt;
      return;
    }

    if (this.superImpactMs > 0) this.superImpactMs -= dt;

    if (this.introTimerMs > 0) {
      this.introTimerMs -= dt;
      if (this.introTimerMs <= 600) {
        this.introBanner = '¡A PELEAR!';
      }
      if (this.introTimerMs <= 0) {
        this.introBanner = '';
      }
      return;
    }

    if (this.refActive) {
      this.updateKnockdownSequence(dt, justPressed);
      return;
    }

    const isSuperFreeze =
      this.playerAction === 'super_windup' ||
      (this.playerAction === 'super_punch' && !this.punchHitChecked);

    if (!isSuperFreeze) {
      this.roundClockGameSec -= (dt / 1000) * 2.0;
      this.matchTimeSec += dt / 1000;
      this.totalTimeSec += dt / 1000;
      if (this.roundClockGameSec <= 0) {
        this.roundClockGameSec = 0;
        this.handleRoundTimeout();
        return;
      }
    }

    if (this.playerInvulnMs > 0) this.playerInvulnMs -= dt;
    if (this.dodgeCooldownMs > 0) this.dodgeCooldownMs -= dt;
    if (this.bossCounterWindowMs > 0 && !isSuperFreeze) this.bossCounterWindowMs -= dt;
    if (this.bufferTimerMs > 0) {
      this.bufferTimerMs -= dt;
      if (this.bufferTimerMs <= 0) this.bufferedAction = null;
    }

    // Subtle rising 16-bit energy sparks when Grinch's Fury meter is full
    if (
      this.superCharge >= PLAYER_MAX_SUPER &&
      this.playerAction !== 'knocked_down' &&
      this.animTick % 9 === 0
    ) {
      this.particles.push({
        x: CX + (Math.random() - 0.5) * 48,
        y: 256 + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 14,
        vy: -78 - Math.random() * 28,
        life: 0,
        maxLife: 290,
        color: this.animTick % 18 === 0 ? NES.YELLOW_SPEC : NES.GRINCH_SPEC,
        size: 2,
        kind: 'spark',
      });
    }

    if (justPressed.superPunch) {
      if (this.superCharge >= PLAYER_MAX_SUPER) {
        this.bufferedAction = 'super';
        this.bufferTimerMs = 260;
      } else if (this.playerAction === 'idle' || this.playerAction === 'guard') {
        this.spawnText(CX, 174, `FURIA ${Math.floor(this.superCharge)}%`, NES.ICE_BLUE);
      }
    } else if (justPressed.star && this.stars > 0 && !this.exhausted) {
      this.bufferedAction = 'star';
      this.bufferTimerMs = 180;
    } else if (justPressed.left) {
      this.bufferedAction = 'dodge_left';
      this.bufferTimerMs = 150;
    } else if (justPressed.right) {
      this.bufferedAction = 'dodge_right';
      this.bufferTimerMs = 150;
    } else if (justPressed.punchLeft) {
      this.bufferedAction = 'punch_left';
      this.bufferTimerMs = 160;
    } else if (justPressed.punchRight) {
      this.bufferedAction = 'punch_right';
      this.bufferTimerMs = 160;
    }

    this.updatePlayer(dt, input);

    const bossFrozen =
      this.refActive ||
      this.playerAction === 'super_windup' ||
      (this.playerAction === 'super_punch' && !this.punchHitChecked);
    if (!bossFrozen) {
      this.updateBoss(dt);
    }
  }

  private updatePlayer(dt: number, input: InputState) {
    if (this.exhausted && (this.playerAction === 'idle' || this.playerAction === 'guard')) {
      this.exhaustRecoverProgress += dt;
      if (this.exhaustRecoverProgress >= 950) {
        this.exhaustRecoverProgress = 0;
        this.hearts = Math.min(PLAYER_MAX_HEARTS, this.hearts + 1);
        if (this.hearts >= 5) {
          this.exhausted = false;
          audio.playRecover();
          this.spawnText(CX, 182, '¡LISTO!', NES.GRINCH_BRIGHT);
        }
      }
    }

    const canCancelDodgeIntoPunch =
      (this.playerAction === 'dodge_left' || this.playerAction === 'dodge_right') &&
      this.playerActionMs >= 165;

    if (
      this.playerAction === 'idle' ||
      this.playerAction === 'guard' ||
      canCancelDodgeIntoPunch
    ) {
      if (this.bufferedAction) {
        const act = this.bufferedAction;
        if (act === 'dodge_left' && this.dodgeCooldownMs <= 0 && !canCancelDodgeIntoPunch) {
          this.startPlayerAction('dodge_left', 310);
          this.playerInvulnMs = 265;
          audio.playDodge();
          this.bufferedAction = null;
          return;
        }
        if (act === 'dodge_right' && this.dodgeCooldownMs <= 0 && !canCancelDodgeIntoPunch) {
          this.startPlayerAction('dodge_right', 310);
          this.playerInvulnMs = 265;
          audio.playDodge();
          this.bufferedAction = null;
          return;
        }
        if (
          act === 'super' &&
          this.superCharge >= PLAYER_MAX_SUPER &&
          this.bossState !== 'knocked_down' &&
          this.bossState !== 'getting_up' &&
          this.bossState !== 'ko_down'
        ) {
          this.superCharge = 0;
          this.exhausted = false;
          this.playerInvulnMs = 900;
          this.startPlayerAction('super_windup', 340);
          audio.playSuperWindup();
          this.spawnBurst(CX, 226, 'star', NES.GRINCH_SPEC, 10);
          this.spawnBurst(CX, 226, 'spark', NES.YELLOW_BRIGHT, 8);
          this.bufferedAction = null;
          this.emitHud();
          return;
        }
        if (!this.exhausted) {
          if (act === 'star' && this.stars > 0) {
            this.stars--;
            this.startPlayerAction('star_windup', 180);
            audio.playWhoosh();
            this.bufferedAction = null;
            return;
          }
          if (act === 'punch_left') {
            const p: PlayerAction = input.up ? 'punch_head_left' : 'punch_body_left';
            this.startPlayerAction(p, 290);
            audio.playWhoosh();
            this.bufferedAction = null;
            return;
          }
          if (act === 'punch_right') {
            const p: PlayerAction = input.up ? 'punch_head_right' : 'punch_body_right';
            this.startPlayerAction(p, 290);
            audio.playWhoosh();
            this.bufferedAction = null;
            return;
          }
        } else if (act === 'punch_left' || act === 'punch_right' || act === 'star') {
          this.spawnText(CX, 178, '¡CANSADO!', NES.PINK_BRIGHT);
          audio.playBlocked();
          this.bufferedAction = null;
        }
      }

      if (!canCancelDodgeIntoPunch) {
        const prevAction = this.playerAction;
        this.playerAction = input.down ? 'guard' : 'idle';
        if (this.playerAction === 'guard' && prevAction !== 'guard') {
          audio.playGuardStance();
        }
      }
    }

    if (this.playerAction !== 'idle' && this.playerAction !== 'guard') {
      this.playerActionMs += dt;

      const isPunch =
        this.playerAction === 'punch_body_left' ||
        this.playerAction === 'punch_body_right' ||
        this.playerAction === 'punch_head_left' ||
        this.playerAction === 'punch_head_right';

      if (isPunch && !this.punchHitChecked && this.playerActionMs >= 95) {
        this.punchHitChecked = true;
        const target: PunchTarget =
          this.playerAction === 'punch_head_left' || this.playerAction === 'punch_head_right'
            ? 'head'
            : 'body';
        const side: Side =
          this.playerAction === 'punch_body_left' || this.playerAction === 'punch_head_left'
            ? 'left'
            : 'right';
        this.resolvePlayerPunch(target, side, false);
      }

      if (this.playerAction === 'star_windup' && this.playerActionMs >= this.playerActionDurationMs) {
        this.startPlayerAction('star_punch', 320);
        audio.playStarPunch();
        return;
      }

      if (this.playerAction === 'star_punch' && !this.punchHitChecked && this.playerActionMs >= 80) {
        this.punchHitChecked = true;
        this.resolvePlayerPunch('head', 'right', true);
      }

      if (
        this.playerAction === 'super_windup' &&
        this.playerActionMs >= this.playerActionDurationMs
      ) {
        this.startPlayerAction('super_punch', 420);
        audio.playSuperPunch();
        return;
      }

      if (
        this.playerAction === 'super_punch' &&
        !this.punchHitChecked &&
        this.playerActionMs >= 75
      ) {
        this.punchHitChecked = true;
        this.resolveSuperPunch();
      }

      if (this.playerActionMs >= this.playerActionDurationMs) {
        if (this.playerAction === 'dodge_left' || this.playerAction === 'dodge_right') {
          this.dodgeCooldownMs = 90;
        }
        this.playerAction = input.down ? 'guard' : 'idle';
        this.playerActionMs = 0;
      }
    }
  }

  private startPlayerAction(action: PlayerAction, durationMs: number) {
    this.playerAction = action;
    this.playerActionMs = 0;
    this.playerActionDurationMs = durationMs;
    this.punchHitChecked = false;
  }

  private modifyHearts(delta: number) {
    this.hearts = Math.max(0, Math.min(PLAYER_MAX_HEARTS, this.hearts + delta));
    if (this.hearts === 0 && !this.exhausted) {
      this.exhausted = true;
      this.exhaustRecoverProgress = 0;
      audio.playExhausted();
      this.spawnText(CX, 178, '¡AGOTADO!', NES.PINK_BRIGHT);
    } else if (this.exhausted && this.hearts >= 5) {
      this.exhausted = false;
      audio.playRecover();
      this.spawnText(CX, 178, '¡CON FUERZA!', NES.GRINCH_BRIGHT);
    }
  }

  private resolvePlayerPunch(target: PunchTarget, side: Side, isStarPunch: boolean) {
    if (
      this.bossState === 'knocked_down' ||
      this.bossState === 'getting_up' ||
      this.bossState === 'ko_down'
    ) {
      return;
    }

    if (
      this.bossState === 'charge_rush' ||
      (this.bossState === 'charge_prep' &&
        this.currentAttack?.instantKnockdownOnCounter &&
        this.bossStateMs >= this.currentAttack.telegraphMs - 220)
    ) {
      if (target === 'body' || isStarPunch) {
        this.triggerBossImpact(999, target, side, true, true);
        this.spawnText(CX, 92, '¡CONTRA BRUTAL!', NES.YELLOW_BRIGHT);
        this.earnStar();
        return;
      }
    }

    if (this.bossState === 'attack') {
      audio.playWhoosh();
      return;
    }

    // Super-armor / Uninterruptible attack: CANNOT be canceled or stunned by ANY punch (not even Star Punch!)
    if (
      (this.bossState === 'windup' ||
        this.bossState === 'charge_prep' ||
        this.bossState === 'charge_rush') &&
      this.currentAttack?.uninterruptible
    ) {
      audio.playArmorClang();
      this.bossShakeX = side === 'left' ? 3 : -3;
      this.shakeMs = 60;
      this.shakeMag = 2;
      this.spawnBurst(CX, target === 'head' ? 115 : 150, 'spark', NES.RED_BRIGHT, 8);
      this.spawnBurst(CX, target === 'head' ? 115 : 150, 'spark', NES.YELLOW_BRIGHT, 5);
      this.spawnText(CX, target === 'head' ? 96 : 134, '¡IMPARABLE!', NES.RED_BRIGHT);
      return;
    }

    const blocked =
      !isStarPunch &&
      ((this.bossState === 'guard_high' && target === 'head') ||
        (this.bossState === 'guard_low' && target === 'body'));

    if (blocked) {
      audio.playBlocked();
      this.modifyHearts(-1);
      this.bossShakeX = side === 'left' ? 3 : -3;
      this.spawnBurst(CX, target === 'head' ? 115 : 152, 'spark', NES.GRAY_LIGHT, 7);
      this.spawnText(CX, target === 'head' ? 102 : 140, 'BLOQUEADO', NES.GRAY_LIGHT);
      return;
    }

    const isCounter =
      this.bossCounterWindowMs > 0 ||
      this.bossState === 'recover' ||
      this.bossState === 'taunt' ||
      (this.bossState === 'windup' &&
        this.currentAttack?.counterWindowMs &&
        this.bossStateMs >= this.currentAttack.telegraphMs - this.currentAttack.counterWindowMs);

    let dmg = isStarPunch ? 40 : target === 'head' ? 11 : 8;
    if (isCounter && !isStarPunch) {
      dmg += 5;
      if (!this.bossStarAwardedThisWindow && target === 'head') {
        this.bossStarAwardedThisWindow = true;
        this.earnStar();
      } else if (this.bossState === 'taunt' && !this.bossStarAwardedThisWindow) {
        this.bossStarAwardedThisWindow = true;
        this.earnStar();
      }
    }

    this.triggerBossImpact(dmg, target, side, isStarPunch, false);
  }

  private addSuperCharge(amount: number): number {
    if (this.superCharge >= PLAYER_MAX_SUPER) return 0;
    const prev = this.superCharge;
    this.superCharge = Math.min(PLAYER_MAX_SUPER, this.superCharge + amount);
    this.superGainFlashMs = 260;
    if (this.superCharge >= PLAYER_MAX_SUPER) {
      audio.playSuperReady();
      this.spawnBurst(CX, 224, 'star', NES.GRINCH_SPEC, 10);
      this.spawnBurst(CX, 224, 'spark', NES.YELLOW_BRIGHT, 8);
      this.spawnText(CX, 164, '¡FURIA LISTA! [R]', NES.YELLOW_SPEC);
    }
    this.emitHud();
    return this.superCharge - prev;
  }

  private resolveSuperPunch() {
    if (
      this.bossState === 'knocked_down' ||
      this.bossState === 'getting_up' ||
      this.bossState === 'ko_down'
    ) {
      return;
    }

    this.bossHp = 0;
    this.score += 1500;
    this.hitStopMs = 150;
    this.shakeMs = 420;
    this.shakeMag = 9;
    this.flashScreenMs = 160;
    this.flashScreenColor = NES.YELLOW_SPEC;
    this.superImpactMs = 360;
    this.crowdExcitementMs = 2600;

    this.spawnBurst(CX, 128, 'star', NES.YELLOW_BRIGHT, 16);
    this.spawnBurst(CX, 128, 'spark', NES.GRINCH_SPEC, 14);
    this.spawnBurst(CX, 128, 'sweat', NES.ICE_WHITE, 12);
    this.spawnText(CX, 88, '¡ROUND FUERA!', NES.YELLOW_SPEC);
    this.knockDownBoss(true);
  }

  private earnStar() {
    if (this.stars < 3) {
      this.stars++;
      audio.playStarEarned();
      this.spawnBurst(CX, 108, 'star', NES.YELLOW_BRIGHT, 10);
      this.spawnText(CX, 84, '★ ¡ESTRELLA! ★', NES.YELLOW_BRIGHT);
    }
  }

  private triggerBossImpact(
    damage: number,
    target: PunchTarget,
    side: Side,
    isHeavy: boolean,
    instantKd: boolean
  ) {
    this.bossHp = Math.max(0, this.bossHp - damage);
    this.score += isHeavy ? 500 : 150;
    this.hitStopMs = isHeavy ? 88 : 50;
    this.shakeMs = isHeavy ? 230 : 100;
    this.shakeMag = isHeavy ? 6 : 3;
    this.crowdExcitementMs = isHeavy ? 1300 : 450;

    if (!isHeavy) {
      audio.playPunchHit(target === 'head');
    } else {
      this.flashScreenMs = 95;
      this.flashScreenColor = NES.WHITE;
    }

    const hitY = target === 'head' ? 114 : 150;
    const hitX = side === 'left' ? CX - 12 : CX + 12;
    this.spawnBurst(hitX, hitY, 'sweat', NES.ICE_WHITE, isHeavy ? 14 : 7);
    this.spawnBurst(hitX, hitY, 'spark', NES.YELLOW_BRIGHT, isHeavy ? 10 : 5);

    if (this.bossHp <= 0 || instantKd) {
      this.bossHp = 0;
      this.knockDownBoss();
      return;
    }

    if (target === 'body') {
      this.bossState = 'hit_body';
    } else {
      this.bossState = side === 'left' ? 'hit_head_right' : 'hit_head_left';
    }
    this.bossStateMs = 0;
    this.bossShakeX = side === 'left' ? 6 : -6;
    this.currentAttack = null;
  }

  // =========================================================================
  // Boss AI State Machine
  // =========================================================================
  private updateBoss(dt: number) {
    this.bossStateMs += dt;

    switch (this.bossState) {
      case 'idle':
      case 'guard_high':
      case 'guard_low': {
        this.bossGuardTimerMs -= dt;
        this.bossAttackCooldownMs -= dt;

        if (this.bossGuardTimerMs <= 0) {
          const roll = Math.random();
          if (roll < 0.44) {
            this.bossState = 'guard_high';
          } else if (roll < 0.85) {
            this.bossState = 'guard_low';
          } else {
            this.bossState = 'taunt';
            audio.playTaunt();
            this.bossStateMs = 0;
            this.bossStarAwardedThisWindow = false;
            this.bossCounterWindowMs = 650;
          }
          this.bossGuardTimerMs = 1100 + Math.random() * 900;
        }

        if (this.bossAttackCooldownMs <= 0 && this.bossState !== 'taunt') {
          this.pickAndStartBossAttack();
        }
        break;
      }

      case 'taunt': {
        if (this.bossStateMs >= 680) {
          this.bossState = 'guard_high';
          this.bossStateMs = 0;
          this.bossAttackCooldownMs = 450;
        }
        break;
      }

      case 'hit_head_left':
      case 'hit_head_right':
      case 'hit_body': {
        const stunDur = this.bossCounterWindowMs > 0 ? 460 : 300;
        if (this.bossStateMs >= stunDur) {
          this.bossState = Math.random() < 0.5 ? 'guard_high' : 'guard_low';
          this.bossStateMs = 0;
          this.bossAttackCooldownMs = 500 + Math.random() * 550;
        }
        break;
      }

      case 'charge_prep': {
        const atk = this.currentAttack!;
        const step = Math.floor((this.bossStateMs / atk.telegraphMs) * 5);
        if (step > this.noseBeepStep) {
          this.noseBeepStep = step;
          audio.playNoseBeep(step);
        }
        if (this.bossStateMs >= atk.telegraphMs) {
          this.bossState = 'charge_rush';
          this.bossStateMs = 0;
          this.attackHitChecked = false;
          audio.playWhoosh();
        }
        break;
      }

      case 'charge_rush': {
        const atk = this.currentAttack!;
        if (!this.attackHitChecked && this.bossStateMs >= atk.activeMs * 0.55) {
          this.attackHitChecked = true;
          this.resolveBossAttackHit(atk);
        }
        if (this.bossStateMs >= atk.activeMs) {
          this.bossState = 'recover';
          this.bossStateMs = 0;
          this.bossCounterWindowMs = atk.recoverMs;
          this.bossStarAwardedThisWindow = false;
        }
        break;
      }

      case 'windup': {
        const atk = this.currentAttack!;
        if (this.bossStateMs >= atk.telegraphMs) {
          this.bossState = 'attack';
          this.bossStateMs = 0;
          this.attackHitChecked = false;
          audio.playWhoosh();
        }
        break;
      }

      case 'attack': {
        const atk = this.currentAttack!;
        if (!this.attackHitChecked && this.bossStateMs >= 55) {
          this.attackHitChecked = true;
          this.resolveBossAttackHit(atk);
        }
        if (this.bossStateMs >= atk.activeMs) {
          if (atk.comboFollowUpId) {
            const nextAtk = this.bossConfig.attacks[atk.comboFollowUpId];
            this.startBossAttack(nextAtk);
          } else {
            this.bossState = 'recover';
            this.bossStateMs = 0;
            this.bossCounterWindowMs = atk.recoverMs;
            this.bossStarAwardedThisWindow = false;
          }
        }
        break;
      }

      case 'recover': {
        const recMs = this.currentAttack?.recoverMs ?? 700;
        if (this.bossStateMs >= recMs) {
          this.currentAttack = null;
          this.bossState = Math.random() < 0.5 ? 'guard_high' : 'guard_low';
          this.bossStateMs = 0;
          this.bossAttackCooldownMs = 650 + Math.random() * 800;
        }
        break;
      }

      default:
        break;
    }
  }

  private pickAndStartBossAttack() {
    const id = this.bossConfig.id;
    let chosen: BossAttackDef;

    if (id === 'elf') {
      const r = Math.random();
      if (r < 0.34) chosen = this.bossConfig.attacks.elf_jab;
      else if (r < 0.62) chosen = this.bossConfig.attacks.elf_left_hook;
      else if (r < 0.8 && this.bossHp < this.bossConfig.maxHp * 0.92) {
        chosen = this.bossConfig.attacks.elf_spinning_cane;
      } else {
        chosen = this.bossConfig.attacks.elf_candy_leap;
      }
    } else if (id === 'reindeer') {
      const r = Math.random();
      if (r < 0.24 && this.bossHp < this.bossConfig.maxHp * 0.88) {
        chosen = this.bossConfig.attacks.red_nose_charge;
      } else if (r < 0.5) {
        chosen = this.bossConfig.attacks.antler_slam;
      } else if (r < 0.76) {
        chosen = this.bossConfig.attacks.hoof_hook_left;
      } else {
        chosen = this.bossConfig.attacks.gallop_jab;
      }
    } else {
      const earlyRound1 = this.round === 1 && this.roundClockGameSec > 110;
      const r = Math.random();
      if (earlyRound1 && r < 0.52) {
        chosen = this.bossConfig.attacks.chimney_uppercut;
      } else if (r < 0.28) {
        chosen = this.bossConfig.attacks.chimney_uppercut;
      } else if (r < 0.5) {
        chosen = this.bossConfig.attacks.sleigh_hammer;
      } else if (r < 0.74) {
        chosen = this.bossConfig.attacks.gift_feint_hook;
      } else {
        chosen = this.bossConfig.attacks.flurry_1;
      }
    }

    this.startBossAttack(chosen);
  }

  private startBossAttack(atk: BossAttackDef) {
    this.currentAttack = atk;
    this.bossStateMs = 0;
    this.attackHitChecked = false;
    this.bossStarAwardedThisWindow = false;
    this.noseBeepStep = 0;

    if (atk.isCharge) {
      this.bossState = 'charge_prep';
      audio.playNoseBeep(0);
    } else if (atk.uninterruptible) {
      this.bossState = 'windup';
      audio.playArmorWarning();
    } else {
      this.bossState = 'windup';
      audio.playTelegraphPing(atk.isFlashUppercut || !atk.blockable);
    }

    if (atk.callout) {
      const color = atk.uninterruptible
        ? NES.RED_BRIGHT
        : atk.isFlashUppercut
          ? NES.YELLOW_BRIGHT
          : NES.WHITE;
      this.spawnText(CX, 84, atk.callout, color);
    }
  }

  private resolveBossAttackHit(atk: BossAttackDef) {
    if (this.playerAction === 'super_windup' || this.playerAction === 'super_punch') {
      return;
    }

    if (this.playerInvulnMs > 0) {
      this.bossCounterWindowMs = atk.recoverMs + 250;
      this.bossStarAwardedThisWindow = false;
      this.score += 100;
      this.modifyHearts(2);
      audio.playDodgeSuccess();
      const gain = !atk.blockable ? SUPER_GAIN_DODGE_UNBLOCKABLE : SUPER_GAIN_DODGE;
      const added = this.addSuperCharge(gain);
      this.spawnText(
        CX,
        180,
        added > 0 ? `¡ESQUIVADO! +${added}%` : '¡ESQUIVADO!',
        NES.RING_SPEC
      );
      return;
    }

    if (this.playerAction === 'guard' && atk.blockable) {
      audio.playBlocked();
      this.modifyHearts(-atk.blockChipHearts);
      this.shakeMs = 70;
      this.shakeMag = 2;
      this.spawnBurst(CX, 196, 'spark', NES.GRAY_LIGHT, 6);
      const added = this.addSuperCharge(SUPER_GAIN_BLOCK);
      this.spawnText(
        CX,
        180,
        added > 0 ? `BLOQUEO +${added}%` : 'BLOQUEO',
        NES.GRAY_LIGHT
      );
      return;
    }

    this.playerHp = Math.max(0, this.playerHp - atk.damage);
    this.modifyHearts(-atk.hitHeartsPenalty);
    if (this.stars > 0 && atk.damage >= 22) {
      this.stars--;
    }

    audio.playPlayerHit();
    this.hitStopMs = 75;
    this.shakeMs = 190;
    this.shakeMag = 6;
    this.flashScreenMs = 80;
    this.flashScreenColor = NES.RED_MAIN;
    this.spawnBurst(CX, 206, 'sweat', NES.GRINCH_BRIGHT, 10);

    if (this.playerHp <= 0) {
      this.knockDownPlayer();
    } else {
      this.startPlayerAction('hit', 340);
    }
  }

  // =========================================================================
  // Knockdown & Referee 10-Count Sequence
  // =========================================================================
  private knockDownBoss(bySuper = false) {
    this.bossKnockdownsRound++;
    this.bossTotalKnockdowns++;
    if (bySuper) {
      this.superKnockdowns++;
    }
    this.bossState = 'knocked_down';
    this.bossStateMs = 0;
    this.bossDownOffsetY = bySuper ? -20 : -14;
    this.currentAttack = null;
    this.bufferedAction = null;
    this.bufferTimerMs = 0;
    this.score += 1000;
    audio.playKnockdownFall();
    audio.playCrowdCheer();
    this.crowdExcitementMs = 2400;

    // Using a round-clearing Super Punch never forces more than 3 total knockdowns to win
    const maxGetups =
      this.superKnockdowns > 0
        ? Math.min(2, this.bossConfig.getupHealthPercents.length)
        : this.bossConfig.getupHealthPercents.length;

    if (this.bossKnockdownsRound >= 3) {
      this.refActive = true;
      this.refTarget = 'boss';
      this.refMode = 'tko';
      this.refX = 368;
      this.refCount = 0;
      this.refCountTimerMs = 0;
      this.refSpeech = '¡3 CAÍDAS! ¡T.K.O.!';
      return;
    }

    if (bySuper) {
      this.roundClockGameSec = 0;
      this.refActive = true;
      this.refTarget = 'boss';
      this.refX = 368;
      this.refCount = 0;
      this.refCountTimerMs = 0;
      if (this.round >= 3 || this.bossTotalKnockdowns > maxGetups) {
        this.refMode = 'super_ko';
        this.refSpeech = '¡SÚPER K.O.!';
      } else {
        this.refMode = 'super_round';
        this.refSpeech = `¡ROUND ${this.round} GANADO!`;
      }
      return;
    }

    const canGetUp = this.bossTotalKnockdowns <= maxGetups;
    this.refGetupTargetCount = canGetUp
      ? 4 + Math.min(4, this.bossTotalKnockdowns * 2)
      : 10;

    this.refActive = true;
    this.refTarget = 'boss';
    this.refMode = 'count';
    this.refX = 390;
    this.refCount = 0;
    this.refCountTimerMs = -450;
    this.refSpeech = '';
  }

  private knockDownPlayer() {
    this.playerKnockdownsRound++;
    this.playerDownCount++;
    this.playerAction = 'knocked_down';
    this.playerGetupMash = 0;
    this.bufferedAction = null;
    this.bufferTimerMs = 0;
    audio.playKnockdownFall();
    audio.playCrowdCheer();
    this.crowdExcitementMs = 2000;

    if (this.playerKnockdownsRound >= 3) {
      this.refActive = true;
      this.refTarget = 'player';
      this.refMode = 'tko';
      this.refX = 368;
      this.refCount = 0;
      this.refCountTimerMs = 0;
      this.refSpeech = '¡T.K.O. EN CONTRA!';
      return;
    }

    this.refActive = true;
    this.refTarget = 'player';
    this.refMode = 'count';
    this.refX = 390;
    this.refCount = 0;
    this.refCountTimerMs = -400;
    this.refSpeech = '¡PULSA PARA LEVANTARTE!';
  }

  private updateKnockdownSequence(
    dt: number,
    justPressed: Record<keyof InputState, boolean>
  ) {
    if (this.refTarget === 'boss' && this.bossDownOffsetY < 14) {
      this.bossDownOffsetY += (dt / 1000) * 68;
    }

    if (this.refX > 276) {
      this.refX = Math.max(276, this.refX - (dt / 1000) * 190);
    }

    if (this.refMode === 'tko' || this.refMode === 'super_ko' || this.refMode === 'super_round') {
      this.refCountTimerMs += dt;
      if (this.refTarget === 'boss' && this.refCountTimerMs >= 320 && this.playerAction !== 'victory') {
        this.playerAction = 'victory';
      }
      const waitMs = this.refMode === 'tko' ? 1650 : 1850;
      if (this.refCountTimerMs >= waitMs) {
        if (this.refMode === 'tko') {
          if (this.refTarget === 'boss') {
            this.finishFight('win_tko', '¡VICTORIA POR K.O. TÉCNICO!');
          } else {
            this.finishFight('lose_tko', '¡DERROTA POR K.O. TÉCNICO!');
          }
        } else if (this.refMode === 'super_ko') {
          audio.playBell(3);
          this.finishFight('win_ko', '¡K.O. POR FURIA DEL GRINCH!');
        } else {
          audio.playBell(3);
          this.refActive = false;
          this.roundWonBySuper = true;
          this.screen = 'round_end';
          this.stateTimerMs = 0;
          this.maxTipIndex = (this.round - 1) % this.bossConfig.maxTips.length;
          audio.setMusic('none');
          this.emitHud();
        }
      }
      return;
    }

    if (this.refTarget === 'player') {
      if (
        justPressed.punchLeft ||
        justPressed.punchRight ||
        justPressed.left ||
        justPressed.right ||
        justPressed.star
      ) {
        this.playerGetupMash += 16 + Math.random() * 8;
        audio.playMenuMove();
      }
      const threshold = this.playerDownCount === 1 ? 65 : 95;
      if (this.playerGetupMash >= threshold) {
        this.refActive = false;
        this.playerAction = 'idle';
        this.playerHp = this.playerDownCount === 1 ? 52 : 34;
        this.playerHpTrail = this.playerHp;
        this.hearts = Math.max(10, this.hearts);
        this.exhausted = false;
        this.playerInvulnMs = 800;
        this.bossState = 'guard_high';
        this.bossAttackCooldownMs = 900;
        audio.playBell(1);
        audio.playGetUp();
        this.spawnText(CX, 178, '¡ARRIBA GRINCH!', NES.GRINCH_BRIGHT);
        return;
      }
    }

    this.refCountTimerMs += dt;
    if (this.refCountTimerMs >= 780) {
      this.refCountTimerMs = 0;
      this.refCount++;
      audio.playRefCount();

      if (this.refTarget === 'boss' && this.refCount >= this.refGetupTargetCount) {
        if (this.refGetupTargetCount >= 10) {
          this.bossState = 'ko_down';
          this.refSpeech = '¡10! ¡K.O.!';
          audio.playBell(3);
          this.finishFight('win_ko', '¡EL RIVAL NO PUEDE SEGUIR!');
          return;
        }
        const hpPct =
          this.bossConfig.getupHealthPercents[this.bossTotalKnockdowns - 1] ?? 0.35;
        this.bossHp = Math.round(this.bossConfig.maxHp * hpPct);
        this.bossHpTrail = this.bossHp;
        this.bossState = 'idle';
        this.bossStateMs = 0;
        this.bossDownOffsetY = 0;
        this.bossAttackCooldownMs = 850;
        this.refActive = false;
        audio.playBell(1);
        this.spawnText(CX, 90, '¡SE LEVANTA!', NES.YELLOW_BRIGHT);
        return;
      }

      if (this.refTarget === 'player' && this.refCount >= 10) {
        this.refSpeech = '¡10! ¡K.O.!';
        audio.playBell(3);
        this.finishFight('lose_ko', '¡NO PUDISTE LEVANTARTE!');
        return;
      }

      this.refSpeech = `¡${this.refCount}!`;
    }
  }

  private handleRoundTimeout() {
    audio.playBell(3);
    if (this.round < 3) {
      this.screen = 'round_end';
      this.stateTimerMs = 0;
      this.maxTipIndex = (this.round - 1) % this.bossConfig.maxTips.length;
      audio.setMusic('none');
      this.emitHud();
    } else {
      const playerPct = this.playerHp / PLAYER_MAX_HP;
      const bossPct = this.bossHp / this.bossConfig.maxHp;
      const kdAdvantage = this.bossTotalKnockdowns - this.playerDownCount;
      if (
        this.superKnockdowns >= 2 ||
        kdAdvantage > 0 ||
        (kdAdvantage === 0 && playerPct >= bossPct)
      ) {
        this.finishFight('win_dec', '¡GANAS POR DECISIÓN DE PUNTOS!');
      } else {
        this.finishFight('lose_dec', '¡PIERDES POR DECISIÓN DE PUNTOS!');
      }
    }
  }

  private finishFight(
    type: NonNullable<HudSnapshot['resultType']>,
    subtext: string
  ) {
    this.resultType = type;
    this.resultSubtext = subtext;
    this.refActive = false;
    this.screen = 'ko_end';
    this.stateTimerMs = 0;

    const won = type === 'win_ko' || type === 'win_tko' || type === 'win_dec';
    if (won) {
      this.playerAction = 'victory';
      this.bossState = 'ko_down';
      this.score += 2000;
      audio.playVictoryFanfare();
      audio.setMusic('win');
    } else {
      this.bossState = 'victory';
      audio.playDefeatSting();
      audio.setMusic('lose');
    }

    const boutScore = Math.max(0, this.score - this.matchStartScore);
    const boutTimeSec = Math.max(0.1, roundTenths(this.matchTimeSec));
    this.lastBoutResult = { score: boutScore, timeSec: boutTimeSec };

    if (won && !this.freePlayMode) {
      this.boutResults[this.bossConfig.id] = {
        score: boutScore,
        timeSec: boutTimeSec,
      };
      this.score = this.getCompletedBoutsScore();
      this.totalTimeSec = this.getCompletedBoutsTime();

      const { elf, reindeer, santa } = this.boutResults;
      if (elf && reindeer && santa && !this.runRecorded) {
        this.runRecorded = true;
        this.callbacks?.onCampaignComplete?.({
          playerName: this.getDisplayName(),
          bouts: {
            elf: { ...elf },
            reindeer: { ...reindeer },
            santa: { ...santa },
          },
          totalScore: this.score,
          totalTimeSec: this.totalTimeSec,
        });
      }
    }
    this.emitHud();
  }

  // =========================================================================
  // Particles & Floating Pixel Text
  // =========================================================================
  private spawnBurst(
    x: number,
    y: number,
    kind: Particle['kind'],
    color: string,
    count: number
  ) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 40 + Math.random() * 95;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 26,
        life: 0,
        maxLife: 300 + Math.random() * 260,
        color,
        size: kind === 'star' ? 4 : 3,
        kind,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string) {
    this.texts.push({
      x,
      y,
      text,
      color,
      life: 0,
      maxLife: 680,
    });
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
      p.vy += (170 * dt) / 1000;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life += dt;
      t.y -= (22 * dt) / 1000;
      if (t.life >= t.maxLife) this.texts.splice(i, 1);
    }
  }

  // =========================================================================
  // Crisp 384x288 16-Bit SNES Renderer
  // =========================================================================
  public render(ctx: CanvasRenderingContext2D) {
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (this.shakeMs > 0) {
      const dx = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
      const dy = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
      ctx.translate(dx, dy);
    }

    if (this.screen === 'title') {
      this.renderTitle(ctx);
    } else if (this.screen === 'vs') {
      this.renderVsScreen(ctx);
    } else if (this.screen === 'fight') {
      this.renderFight(ctx);
    } else if (this.screen === 'round_end') {
      this.renderRoundEnd(ctx);
    } else if (this.screen === 'ko_end') {
      this.renderKoEnd(ctx);
    } else if (this.screen === 'campaign_win') {
      this.renderCampaignWin(ctx);
    }

    if (this.flashScreenMs > 0) {
      ctx.fillStyle = this.flashScreenColor;
      ctx.globalAlpha = 0.36;
      ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 1. 16-Bit Title Screen
  // -------------------------------------------------------------------------
  private renderTitle(ctx: CanvasRenderingContext2D) {
    // Deep stadium gradient
    ctx.fillStyle = NES.ARENA_DEEP;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    drawDitherRect(ctx, 0, 120, NATIVE_W, 90, NES.ARENA_DEEP, NES.ARENA_NAVY, 0.5);
    drawDitherRect(ctx, 0, 210, NATIVE_W, 78, NES.ARENA_NAVY, NES.RING_DARK, 0.5);

    this.drawSnow(ctx);

    // Beveled 16-Bit Title Frame
    ctx.fillStyle = NES.RED_DARK;
    ctx.fillRect(22, 16, NATIVE_W - 44, 78);
    ctx.fillStyle = NES.INK;
    ctx.fillRect(26, 20, NATIVE_W - 52, 70);
    ctx.fillStyle = NES.YELLOW_GOLD;
    ctx.fillRect(22, 16, NATIVE_W - 44, 2);
    ctx.fillRect(22, 92, NATIVE_W - 44, 2);

    // Chasing Christmas marquee bulbs
    for (let x = 28; x < NATIVE_W - 28; x += 10) {
      const lit = (Math.floor(this.animTick / 8) + Math.floor(x / 10)) % 3;
      ctx.fillStyle =
        lit === 0 ? NES.GRINCH_SPEC : lit === 1 ? NES.RED_BRIGHT : NES.YELLOW_BRIGHT;
      ctx.fillRect(x, 17, 4, 2);
      ctx.fillRect(x, 91, 4, 2);
    }

    drawPixelText(ctx, 'GRINCH', CX, 26, NES.GRINCH_SPEC, {
      scale: 3,
      align: 'center',
      shadow: NES.GRINCH_DEEP,
      bottomColor: NES.GRINCH_GREEN,
    });
    drawPixelText(ctx, 'SUPER PUNCH-OUT!!', CX, 55, NES.YELLOW_SPEC, {
      scale: 2,
      align: 'center',
      shadow: NES.RED_DARK,
      bottomColor: NES.YELLOW_GOLD,
    });
    drawPixelText(ctx, 'EDICIÓN NAVIDEÑA 16-BIT', CX, 76, NES.ICE_BLUE, {
      scale: 1,
      align: 'center',
      shadow: true,
    });

    if (this.playerName) {
      drawPixelText(ctx, `JUGADOR: ${this.playerName}`, CX, 97, NES.GRINCH_SPEC, {
        scale: 1,
        align: 'center',
        shadow: NES.INK,
      });
    }

    // Centered Showcase Cards: El Grinch vs Papá Noel (or selected rival), no dog!
    const grinchPort = getGrinchPortrait();
    ctx.fillStyle = NES.STEEL_DARK;
    ctx.fillRect(58, 107, 108, 78);
    ctx.strokeStyle = NES.GRINCH_BRIGHT;
    ctx.strokeRect(58.5, 107.5, 107, 77);
    ctx.drawImage(
      grinchPort,
      Math.round(112 - grinchPort.width),
      Math.round(146 - grinchPort.height),
      grinchPort.width * 2,
      grinchPort.height * 2
    );

    drawPixelText(ctx, 'VS', CX, 139, NES.YELLOW_BRIGHT, {
      scale: 2,
      align: 'center',
      shadow: NES.RED_DARK,
    });

    const previewBossId =
      this.titleMenuSelection === 1 ? BOSS_ORDER[this.titleFreeBossIndex] : 'santa';
    const previewPort = getBossPortrait(previewBossId);
    ctx.fillStyle = NES.STEEL_DARK;
    ctx.fillRect(218, 107, 108, 78);
    ctx.strokeStyle = NES.RED_BRIGHT;
    ctx.strokeRect(218.5, 107.5, 107, 77);
    ctx.drawImage(
      previewPort,
      Math.round(272 - previewPort.width),
      Math.round(146 - previewPort.height),
      previewPort.width * 2,
      previewPort.height * 2
    );

    // Menu Panel
    ctx.fillStyle = NES.INK;
    ctx.fillRect(32, 194, NATIVE_W - 64, 66);
    ctx.fillStyle = NES.GRAY_LIGHT;
    ctx.fillRect(32, 194, NATIVE_W - 64, 1);
    ctx.fillRect(32, 259, NATIVE_W - 64, 1);
    ctx.fillRect(32, 194, 1, 66);
    ctx.fillRect(NATIVE_W - 33, 194, 1, 66);

    const opt0Color = this.titleMenuSelection === 0 ? NES.YELLOW_BRIGHT : NES.GRAY_LIGHT;
    const opt1Color = this.titleMenuSelection === 1 ? NES.YELLOW_BRIGHT : NES.GRAY_LIGHT;

    drawPixelText(
      ctx,
      `${this.titleMenuSelection === 0 ? '→' : ' '} CAMPEONATO NAVIDEÑO (3 PELEAS)`,
      50,
      205,
      opt0Color,
      { scale: 1, shadow: true }
    );

    const freeBossName = BOSS_CONFIGS[BOSS_ORDER[this.titleFreeBossIndex]].name;
    drawPixelText(
      ctx,
      `${this.titleMenuSelection === 1 ? '→' : ' '} COMBATE: < ${freeBossName} >`,
      50,
      223,
      opt1Color,
      { scale: 1, shadow: true }
    );

    drawPixelText(ctx, '1. ELFO   ->   2. RENO   ->   3. PAPÁ NOEL', CX, 244, NES.GRINCH_BRIGHT, {
      scale: 1,
      align: 'center',
    });

    if (Math.floor(this.animTick / 20) % 2 === 0) {
      drawPixelText(ctx, 'PULSA ENTER O GOLPE PARA COMENZAR', CX, 270, NES.WHITE, {
        scale: 1,
        align: 'center',
        shadow: true,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. 16-Bit SNES Tale of the Tape VS Screen
  // -------------------------------------------------------------------------
  private renderVsScreen(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = NES.ARENA_NAVY;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    drawDitherRect(ctx, 0, 0, NATIVE_W, 80, NES.ARENA_DEEP, NES.ARENA_NAVY, 0.5);

    // 16-bit side filmstrip rails
    ctx.fillStyle = NES.INK;
    ctx.fillRect(0, 0, 12, NATIVE_H);
    ctx.fillRect(NATIVE_W - 12, 0, 12, NATIVE_H);
    ctx.fillStyle = NES.YELLOW_GOLD;
    for (let y = 6; y < NATIVE_H; y += 14) {
      ctx.fillRect(3, y, 6, 8);
      ctx.fillRect(NATIVE_W - 9, y, 6, 8);
    }

    const boutTitle =
      this.bossConfig.order === 3
        ? '¡GRAN FINAL DEL POLO NORTE!'
        : `COMBATE ${this.bossConfig.order} DE 3`;
    drawPixelText(ctx, boutTitle, CX, 10, NES.YELLOW_SPEC, {
      scale: 2,
      align: 'center',
      shadow: NES.RED_DARK,
      bottomColor: NES.YELLOW_GOLD,
    });

    // Left Card: Grinch
    const grinchPort = getGrinchPortrait();
    ctx.fillStyle = NES.INK;
    ctx.fillRect(20, 32, 146, 114);
    ctx.strokeStyle = NES.GRINCH_BRIGHT;
    ctx.strokeRect(20.5, 32.5, 145, 113);
    ctx.drawImage(grinchPort, 49, 36, grinchPort.width * 2, grinchPort.height * 2);
    drawPixelText(ctx, this.getDisplayName(), 93, 112, NES.GRINCH_SPEC, {
      scale: 1,
      align: 'center',
    });
    drawPixelText(
      ctx,
      this.playerName ? 'EL GRINCH (18-0)' : '18 - 0 (18 K.O.)',
      93,
      123,
      NES.WHITE,
      { scale: 1, align: 'center' }
    );
    drawPixelText(ctx, '78 KG - 1.82 M', 93, 134, NES.GRAY_LIGHT, { scale: 1, align: 'center' });

    // Right Card: Boss
    const bossPort = getBossPortrait(this.bossConfig.id);
    ctx.fillStyle = NES.INK;
    ctx.fillRect(218, 32, 146, 114);
    ctx.strokeStyle = NES.RED_BRIGHT;
    ctx.strokeRect(218.5, 32.5, 145, 113);
    ctx.drawImage(
      bossPort,
      Math.round(291 - bossPort.width),
      Math.round(72 - bossPort.height),
      bossPort.width * 2,
      bossPort.height * 2
    );
    drawPixelText(ctx, this.bossConfig.shortName, 291, 112, NES.RED_BRIGHT, {
      scale: 1,
      align: 'center',
    });
    drawPixelText(ctx, this.bossConfig.record, 291, 123, NES.WHITE, {
      scale: 1,
      align: 'center',
    });
    drawPixelText(
      ctx,
      `${this.bossConfig.weight} - ${this.bossConfig.height}`,
      291,
      134,
      NES.GRAY_LIGHT,
      { scale: 1, align: 'center' }
    );

    // Animated VS
    drawPixelText(
      ctx,
      'VS',
      CX,
      74,
      Math.floor(this.animTick / 10) % 2 === 0 ? NES.YELLOW_BRIGHT : NES.RED_BRIGHT,
      { scale: 3, align: 'center', shadow: NES.INK }
    );

    // Opponent Full Name & Quote
    drawPixelText(ctx, this.bossConfig.name, CX, 151, NES.WHITE, {
      scale: 2,
      align: 'center',
      shadow: true,
    });
    drawPixelText(ctx, this.bossConfig.nickname, CX, 169, NES.YELLOW_GOLD, {
      scale: 1,
      align: 'center',
    });

    ctx.fillStyle = NES.INK;
    ctx.fillRect(20, 180, NATIVE_W - 40, 29);
    ctx.strokeStyle = NES.GRAY_LIGHT;
    ctx.strokeRect(20.5, 180.5, NATIVE_W - 41, 28);
    this.drawWrappedText(ctx, `"${this.bossConfig.quote}"`, CX, 186, 52, NES.ICE_WHITE);

    // Max's Full Pre-Fight Advice Box (zero text clipping!)
    ctx.fillStyle = NES.STEEL_DARK;
    ctx.fillRect(20, 214, NATIVE_W - 40, 48);
    ctx.strokeStyle = NES.GRINCH_GREEN;
    ctx.strokeRect(20.5, 214.5, NATIVE_W - 41, 47);

    const maxSpr = getMaxSprite(this.animTick);
    ctx.drawImage(maxSpr, 26, 221, maxSpr.width, maxSpr.height);
    this.drawWrappedText(
      ctx,
      `MAX: ${this.bossConfig.maxTips[0]}`,
      74,
      222,
      46,
      NES.GRINCH_SPEC,
      'left'
    );

    if (Math.floor(this.animTick / 16) % 2 === 0) {
      drawPixelText(ctx, 'PULSA ENTER O GOLPE PARA EMPEZAR', CX, 271, NES.YELLOW_BRIGHT, {
        scale: 1,
        align: 'center',
        shadow: true,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 3. 16-Bit Boxing Ring & Combat Render
  // -------------------------------------------------------------------------
  private renderFight(ctx: CanvasRenderingContext2D) {
    this.renderArenaBackground(ctx);

    // 16-Bit Super-Freeze dramatic backdrop & speed-lines when unleashing Fury [R]
    const isSuperCinematic =
      this.playerAction === 'super_windup' ||
      (this.playerAction === 'super_punch' && !this.punchHitChecked);
    if (isSuperCinematic) {
      ctx.fillStyle = NES.ARENA_DEEP;
      ctx.globalAlpha = 0.62;
      ctx.fillRect(0, 48, NATIVE_W, NATIVE_H - 48);
      ctx.globalAlpha = 1;

      for (let i = 0; i < 14; i++) {
        const lx = (i * 29 + this.animTick * 7) % NATIVE_W;
        const ly = 48 + ((i * 53 - this.animTick * 18) % 220 + 220) % 220;
        const lh = 18 + (i % 3) * 14;
        ctx.fillStyle = i % 2 === 0 ? NES.GRINCH_SPEC : NES.YELLOW_BRIGHT;
        ctx.fillRect(lx, ly, 2, Math.min(lh, NATIVE_H - ly));
      }
    }

    this.renderHud(ctx);

    const isUninterruptibleWindup =
      (this.bossState === 'windup' ||
        this.bossState === 'charge_prep' ||
        this.bossState === 'charge_rush') &&
      Boolean(this.currentAttack?.uninterruptible);

    const isFlashCrimson =
      isUninterruptibleWindup &&
      Math.floor(this.animTick / 3) % 2 === 0;

    const isFlashWhite =
      !isUninterruptibleWindup &&
      this.bossState === 'windup' &&
      this.currentAttack?.isFlashUppercut !== true &&
      this.currentAttack?.isCharge !== true &&
      this.bossStateMs >= (this.currentAttack?.telegraphMs ?? 500) - 180 &&
      Math.floor(this.animTick / 3) % 2 === 0;

    const isFlashGold =
      !isUninterruptibleWindup &&
      this.bossState === 'windup' &&
      Boolean(this.currentAttack?.isFlashUppercut) &&
      Math.floor(this.animTick / 3) % 2 === 0;

    const isNoseBright =
      this.bossConfig.id === 'reindeer' &&
      (this.bossState === 'charge_prep' || this.bossState === 'charge_rush') &&
      Math.floor(this.animTick / (this.bossState === 'charge_prep' ? 4 : 2)) % 2 === 0;

    const bossSpr = getBossSprite(
      this.bossConfig.id,
      this.bossState,
      this.currentAttack?.targetSide ?? 'right',
      this.animTick,
      {
        flashWhite: isFlashWhite,
        flashGold: isFlashGold,
        flashCrimson: isFlashCrimson,
        noseBright: isNoseBright,
      }
    );

    let bx = Math.round(CX - bossSpr.width / 2 + this.bossShakeX);
    let by = Math.round(204 - bossSpr.height);

    if (this.bossState === 'knocked_down' || this.bossState === 'ko_down') {
      by = Math.round(178 + this.bossDownOffsetY);
    } else if (this.bossState === 'charge_prep') {
      by -= 6;
    } else if (this.bossState === 'charge_rush') {
      by += 10;
    } else if (this.bossState === 'attack') {
      by += 4;
    }

    // 16-bit cast ring shadow anchored flush under boss's boot soles
    if (this.bossState !== 'knocked_down' && this.bossState !== 'ko_down') {
      drawPixelEllipse(
        ctx,
        CX + this.bossShakeX,
        by + bossSpr.height - 2,
        Math.round(bossSpr.width * 0.3),
        5,
        NES.RING_DARK
      );
    }

    ctx.drawImage(bossSpr, bx, by);

    // Spinning 16-bit stars above stunned/countered boss head
    if (
      (this.bossState === 'hit_head_left' ||
        this.bossState === 'hit_head_right' ||
        this.bossState === 'hit_body') &&
      this.bossCounterWindowMs > 0
    ) {
      const stStar = compileGridSprite('tiny16_star', HUD_STAR_GRID, {
        k: NES.INK,
        S: NES.YELLOW_SPEC,
        y: NES.YELLOW_BRIGHT,
        o: NES.YELLOW_GOLD,
        g: NES.BROWN_GOLD,
      });
      const ang = this.animTick * 0.24;
      ctx.drawImage(stStar, Math.round(CX - 5 + Math.cos(ang) * 24), Math.round(by + 6));
      ctx.drawImage(stStar, Math.round(CX - 5 + Math.cos(ang + Math.PI) * 24), Math.round(by + 6));
    }

    // Unblockable / Uninterruptible attack warning indicator
    if (
      (this.bossState === 'windup' || this.bossState === 'charge_prep') &&
      this.currentAttack &&
      !this.currentAttack.blockable &&
      Math.floor(this.animTick / 4) % 2 === 0
    ) {
      const warnText = this.currentAttack.uninterruptible
        ? '¡IMPARABLE! ¡ESQUIVA!'
        : '¡ESQUIVA!';
      const warnColor = this.currentAttack.uninterruptible
        ? NES.RED_BRIGHT
        : NES.YELLOW_BRIGHT;
      drawPixelText(ctx, warnText, CX, Math.max(54, by - 6), warnColor, {
        scale: 1,
        align: 'center',
        shadow: NES.INK,
      });
    }

    // Referee
    if (this.introTimerMs > 0 || this.refActive) {
      const rx = this.introTimerMs > 0 ? 274 : Math.round(this.refX);
      const ry = 136;
      const armUp =
        this.introTimerMs > 0 ||
        (this.refActive && Math.floor(this.refCountTimerMs / 250) % 2 === 0);
      const refSpr = getRefereeSprite(armUp, this.animTick);
      drawPixelEllipse(ctx, rx + 23, ry + refSpr.height - 2, 13, 4, NES.RING_DARK);
      ctx.drawImage(refSpr, rx, ry);

      if (this.refActive && this.refSpeech) {
        ctx.fillStyle = NES.ICE_WHITE;
        const bw = Math.max(36, this.refSpeech.length * 6 + 10);
        ctx.fillRect(rx - bw + 8, ry - 15, bw, 15);
        ctx.strokeStyle = NES.INK;
        ctx.strokeRect(rx - bw + 8.5, ry - 14.5, bw - 1, 14);
        drawPixelText(ctx, this.refSpeech, rx - bw + 13, ry - 11, NES.INK, { scale: 1 });
      }
    }

    // Player Sprite (Remodeled 16-bit El Grinch — grounded flush onto shadow!)
    const grinchSpr = getGrinchSprite(
      this.playerAction,
      this.animTick,
      this.exhausted
    );
    let gx = Math.round(CX - grinchSpr.width / 2);
    let gy = Math.round(278 - grinchSpr.height);
    if (this.playerAction === 'knocked_down') {
      gy = 250;
    } else if (this.playerAction === 'dodge_left') {
      gx -= 20;
      gy += 1;
    } else if (this.playerAction === 'dodge_right') {
      gx += 20;
      gy += 1;
    } else if (this.playerAction === 'super_punch') {
      gy -= 8;
    } else if (
      this.playerAction === 'punch_body_left' ||
      this.playerAction === 'punch_body_right' ||
      this.playerAction === 'punch_head_left' ||
      this.playerAction === 'punch_head_right' ||
      this.playerAction === 'star_punch'
    ) {
      gy -= 6;
    }

    // 16-Bit Super-Punch impact shockwave & rising uppercut beam
    if (this.superImpactMs > 0) {
      const t = 1 - this.superImpactMs / 360;
      const radius = Math.round(18 + t * 88);
      const col = Math.floor(this.animTick / 2) % 2 === 0 ? NES.YELLOW_SPEC : NES.GRINCH_SPEC;
      ctx.fillStyle = col;
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * 2 * i) / 24 + t * 0.6;
        const px = Math.round(CX + Math.cos(a) * radius);
        const py = Math.round(134 + Math.sin(a) * Math.round(radius * 0.72));
        if (py > 48 && py < NATIVE_H) {
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
      if (t < 0.45) {
        const beamW = Math.max(4, Math.round((1 - t / 0.45) * 26));
        ctx.fillStyle = NES.GRINCH_SPEC;
        ctx.fillRect(CX - Math.round(beamW / 2), 48, beamW, 148);
        ctx.fillStyle = NES.YELLOW_SPEC;
        ctx.fillRect(CX - Math.round(beamW / 4), 48, Math.max(2, Math.round(beamW / 2)), 148);
      }
    }

    // Shadow always tracks Grinch's actual boot soles so he never appears to levitate
    if (this.playerAction !== 'knocked_down') {
      const footX = gx + Math.round(grinchSpr.width / 2);
      const footY = gy + grinchSpr.height - 2;
      const isSuperAction =
        this.playerAction === 'super_windup' || this.playerAction === 'super_punch';
      const isSuperReady = this.superCharge >= PLAYER_MAX_SUPER && !this.refActive;

      if (isSuperAction || isSuperReady) {
        const pulse = Math.floor(this.animTick / (isSuperAction ? 3 : 8)) % 2 === 0;
        drawPixelEllipse(
          ctx,
          footX,
          footY,
          isSuperAction ? (pulse ? 36 : 32) : pulse ? 31 : 29,
          isSuperAction ? 8 : 7,
          pulse ? NES.YELLOW_BRIGHT : NES.GRINCH_SPEC
        );
      }

      drawPixelEllipse(ctx, footX, footY, 26, 5, NES.RING_MID);
    }

    if (this.playerAction !== 'hit' || Math.floor(this.animTick / 2) % 2 === 0) {
      ctx.drawImage(grinchSpr, gx, gy);
    }

    // Super-Freeze callout banner
    if (isSuperCinematic) {
      ctx.fillStyle = NES.INK;
      ctx.fillRect(92, 54, 200, 24);
      ctx.strokeStyle =
        Math.floor(this.animTick / 3) % 2 === 0 ? NES.YELLOW_SPEC : NES.GRINCH_SPEC;
      ctx.strokeRect(92.5, 54.5, 199, 23);
      drawPixelText(ctx, '¡FURIA GRINCH!', CX, 59, NES.YELLOW_SPEC, {
        scale: 2,
        align: 'center',
        shadow: NES.GRINCH_DEEP,
        bottomColor: NES.GRINCH_SPEC,
      });
    }

    // Player Knockdown Mash Gauge
    if (this.refActive && this.refTarget === 'player' && this.refMode === 'count') {
      ctx.fillStyle = NES.INK;
      ctx.fillRect(102, 218, 180, 22);
      ctx.strokeStyle = NES.WHITE;
      ctx.strokeRect(102.5, 218.5, 179, 21);
      const threshold = this.playerDownCount === 1 ? 65 : 95;
      const pct = Math.min(1, this.playerGetupMash / threshold);
      ctx.fillStyle = NES.HUD_GREEN_HI;
      ctx.fillRect(108, 230, Math.round(168 * pct), 6);
      drawPixelText(ctx, '¡PULSA PARA LEVANTARTE!', CX, 221, NES.YELLOW_BRIGHT, {
        scale: 1,
        align: 'center',
      });
    }

    // 16-Bit Particles & Floating Text
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    for (const t of this.texts) {
      drawPixelText(ctx, t.text, t.x, t.y, t.color, {
        scale: 1,
        align: 'center',
        shadow: NES.INK,
      });
    }

    // 16-Bit Bottom-Left Fury [R] Meter (charged by blocks & dodges)
    this.renderSuperMeter(ctx);

    // Round Banner
    if (this.introBanner) {
      ctx.fillStyle = NES.INK;
      ctx.fillRect(96, 126, 192, 32);
      ctx.strokeStyle = NES.YELLOW_BRIGHT;
      ctx.strokeRect(96.5, 126.5, 191, 31);
      drawPixelText(ctx, this.introBanner, CX, 135, NES.YELLOW_SPEC, {
        scale: 2,
        align: 'center',
        shadow: NES.RED_DARK,
        bottomColor: NES.YELLOW_GOLD,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 16-Bit North Pole Stadium & Ring Backdrop
  // -------------------------------------------------------------------------
  private renderArenaBackground(ctx: CanvasRenderingContext2D) {
    // Upper Stadium Backdrop
    ctx.fillStyle = NES.ARENA_DEEP;
    ctx.fillRect(0, 48, NATIVE_W, 76);

    // 16-bit Sweeping Diagonal Spotlights in background
    const sway = Math.round(Math.sin(this.animTick * 0.035) * 18);
    for (let row = 0; row < 68; row++) {
      const spread = Math.round(row * 0.65);
      ctx.fillStyle = row % 2 === 0 ? NES.SPOTLIGHT_1 : NES.ARENA_NAVY;
      ctx.fillRect(92 + sway - spread, 48 + row, 14 + spread * 2, 1);
      ctx.fillRect(278 - sway - spread, 48 + row, 14 + spread * 2, 1);
    }

    // Festive Pine Garland + Multi-color Christmas Lights (y=50..60)
    ctx.fillStyle = NES.GRINCH_DEEP;
    ctx.fillRect(0, 50, NATIVE_W, 6);
    ctx.fillStyle = NES.GRINCH_DARK;
    for (let x = 0; x < NATIVE_W; x += 8) {
      ctx.fillRect(x, 54, 6, 3);
    }
    for (let x = 10; x < NATIVE_W - 10; x += 16) {
      const phase = (Math.floor(this.animTick / 14) + Math.floor(x / 16)) % 4;
      ctx.fillStyle =
        phase === 0
          ? NES.RED_BRIGHT
          : phase === 1
            ? NES.GRINCH_SPEC
            : phase === 2
              ? NES.YELLOW_BRIGHT
              : NES.RING_SPEC;
      ctx.fillRect(x, 53, 4, 4);
    }

    // 16-Bit Two-Row Animated Stadium Crowd
    const excited = this.crowdExcitementMs > 0;
    const bounceSpeed = excited ? 4 : 18;
    for (let x = 4; x < NATIVE_W - 4; x += 14) {
      const jump =
        ((Math.floor(this.animTick / bounceSpeed) + x) % 2) * (excited ? 4 : 1);
      // Back row fan
      ctx.fillStyle = NES.CROWD_1;
      ctx.fillRect(x, 70 - jump, 10, 44);
      ctx.fillStyle = NES.CROWD_3;
      ctx.fillRect(x + 2, 63 - jump, 6, 6);
      // Occasional elf hat or scarf in crowd!
      if (x % 28 === 4) {
        ctx.fillStyle = NES.GRINCH_DARK;
        ctx.fillRect(x + 3, 59 - jump, 4, 4);
      } else if (x % 42 === 18) {
        ctx.fillStyle = NES.RED_DARK;
        ctx.fillRect(x + 2, 60 - jump, 6, 3);
      }

      // Front row fan
      const fx = x + 6;
      const fJump =
        ((Math.floor(this.animTick / bounceSpeed) + fx + 1) % 2) * (excited ? 4 : 1);
      ctx.fillStyle = NES.CROWD_2;
      ctx.fillRect(fx, 82 - fJump, 10, 38);
      ctx.fillStyle = NES.SKIN_SHADE;
      ctx.fillRect(fx + 2, 76 - fJump, 6, 6);
      if (excited && (fx + Math.floor(this.animTick / 4)) % 3 === 0) {
        ctx.fillStyle = NES.YELLOW_BRIGHT;
        ctx.fillRect(fx + 1, 70 - fJump, 3, 6);
      }
    }

    // Ring Apron & Layered 16-bit Canvas Mat
    ctx.fillStyle = NES.RING_DARK;
    ctx.fillRect(0, 118, NATIVE_W, 18);
    ctx.fillStyle = NES.RING_MID;
    ctx.fillRect(0, 136, NATIVE_W, 24);
    ctx.fillStyle = NES.RING_BLUE;
    ctx.fillRect(0, 160, NATIVE_W, 128);
    drawDitherRect(ctx, 14, 156, NATIVE_W - 28, 126, NES.RING_BLUE, NES.RING_CYAN, 0.5);
    ctx.fillStyle = NES.RING_CYAN;
    ctx.fillRect(28, 174, NATIVE_W - 56, 104);

    // Center Ring Spotlight Pool + Snowflake Emblem
    drawPixelEllipse(ctx, CX, 198, 96, 26, NES.RING_SPEC);
    drawPixelEllipse(ctx, CX, 198, 84, 21, NES.RING_CYAN);
    ctx.fillStyle = NES.ICE_BLUE;
    ctx.fillRect(CX - 1, 184, 2, 24);
    ctx.fillRect(CX - 12, 195, 24, 2);
    ctx.fillRect(CX - 7, 190, 14, 12);
    ctx.fillStyle = NES.RING_CYAN;
    ctx.fillRect(CX - 5, 192, 10, 8);

    // 16-Bit Shaded Turnbuckles & Corner Posts
    const drawPost = (px: number, padColor: string, padHi: string) => {
      ctx.fillStyle = NES.STEEL_DARK;
      ctx.fillRect(px, 94, 10, 62);
      ctx.fillStyle = NES.GRAY_LIGHT;
      ctx.fillRect(px + 2, 94, 3, 62);
      ctx.fillStyle = NES.YELLOW_GOLD;
      ctx.fillRect(px - 1, 92, 12, 5);
      // Corner pads
      ctx.fillStyle = padColor;
      ctx.fillRect(px - 1, 100, 12, 38);
      ctx.fillStyle = padHi;
      ctx.fillRect(px + 1, 102, 4, 34);
    };
    drawPost(6, NES.RED_MAIN, NES.RED_BRIGHT);
    drawPost(NATIVE_W - 16, NES.GRINCH_GREEN, NES.GRINCH_BRIGHT);

    // 3 Thick Shaded Ring Ropes (Christmas Red, Snow White, Emerald Green!)
    const drawRope = (ry: number, hi: string, mid: string, dark: string) => {
      ctx.fillStyle = hi;
      ctx.fillRect(14, ry, NATIVE_W - 28, 1);
      ctx.fillStyle = mid;
      ctx.fillRect(14, ry + 1, NATIVE_W - 28, 2);
      ctx.fillStyle = dark;
      ctx.fillRect(14, ry + 3, NATIVE_W - 28, 1);
    };
    drawRope(103, NES.RED_SPEC, NES.RED_MAIN, NES.RED_DEEP);
    drawRope(115, NES.ICE_WHITE, NES.ICE_BLUE, NES.ICE_SHADOW);
    drawRope(127, NES.GRINCH_SPEC, NES.GRINCH_GREEN, NES.GRINCH_DEEP);
  }

  // -------------------------------------------------------------------------
  // 16-Bit Beveled Super Punch-Out!! Style HUD
  // -------------------------------------------------------------------------
  private renderHud(ctx: CanvasRenderingContext2D) {
    // Brushed metallic dark bar (y: 0..48)
    ctx.fillStyle = NES.STEEL_DARK;
    ctx.fillRect(0, 0, NATIVE_W, 48);
    ctx.fillStyle = NES.GRAY_DARK;
    ctx.fillRect(0, 0, NATIVE_W, 2);
    ctx.fillStyle = NES.INK;
    ctx.fillRect(0, 45, NATIVE_W, 2);
    ctx.fillStyle = NES.GRAY_LIGHT;
    ctx.fillRect(0, 47, NATIVE_W, 1);

    // Stars & Hearts
    const starSpr = compileGridSprite('hud16_star', HUD_STAR_GRID, {
      k: NES.INK,
      S: NES.YELLOW_SPEC,
      y: NES.YELLOW_BRIGHT,
      o: NES.YELLOW_GOLD,
      g: NES.BROWN_GOLD,
    });
    ctx.drawImage(starSpr, 10, 6);
    drawPixelText(ctx, `${this.stars}`, 25, 8, NES.YELLOW_BRIGHT, {
      scale: 1,
      shadow: true,
    });

    const heartSpr = compileGridSprite('hud16_heart', HUD_HEART_GRID, {
      k: NES.INK,
      S: NES.RED_SPEC,
      r: this.exhausted ? NES.PINK_MAIN : NES.RED_BRIGHT,
      D: this.exhausted ? NES.PINK_DARK : NES.RED_DARK,
    });
    ctx.drawImage(heartSpr, 10, 24);
    const heartColor = this.exhausted
      ? Math.floor(this.animTick / 8) % 2 === 0
        ? NES.PINK_SPEC
        : NES.PINK_MAIN
      : this.hearts <= 4
        ? NES.HUD_RED_HI
        : NES.WHITE;
    drawPixelText(ctx, `${this.hearts}`, 25, 26, heartColor, {
      scale: 1,
      shadow: true,
    });

    // Player Beveled Health Gauge
    drawPixelText(ctx, this.getDisplayName(), 60, 6, NES.GRINCH_SPEC, {
      scale: 1,
      shadow: true,
    });
    this.drawHealthBar16(
      ctx,
      60,
      16,
      116,
      12,
      this.playerHp / PLAYER_MAX_HP,
      this.playerHpTrail / PLAYER_MAX_HP
    );

    // Boss Beveled Health Gauge
    drawPixelText(ctx, this.bossConfig.shortName, 194, 6, NES.RED_SPEC, {
      scale: 1,
      shadow: true,
    });
    this.drawHealthBar16(
      ctx,
      194,
      16,
      116,
      12,
      this.bossHp / this.bossConfig.maxHp,
      this.bossHpTrail / this.bossConfig.maxHp
    );

    // Knockdown markers (3 slots) + score
    for (let i = 0; i < 3; i++) {
      const px = 60 + i * 9;
      ctx.fillStyle = NES.INK;
      ctx.fillRect(px, 33, 6, 6);
      ctx.fillStyle = i < this.playerKnockdownsRound ? NES.RED_BRIGHT : NES.GRAY_DARK;
      ctx.fillRect(px + 1, 34, 4, 4);
    }
    const bossKdDisplay = Math.min(
      3,
      this.superKnockdowns > 0
        ? Math.max(this.bossKnockdownsRound, this.bossTotalKnockdowns)
        : this.bossKnockdownsRound
    );
    for (let i = 0; i < 3; i++) {
      const bx = 194 + i * 9;
      ctx.fillStyle = NES.INK;
      ctx.fillRect(bx, 33, 6, 6);
      ctx.fillStyle = i < bossKdDisplay ? NES.YELLOW_BRIGHT : NES.GRAY_DARK;
      ctx.fillRect(bx + 1, 34, 4, 4);
    }

    drawPixelText(ctx, `PTS ${formatScore(this.score)}`, 310, 33, NES.GRAY_LIGHT, {
      scale: 1,
      align: 'right',
    });

    // Round & Clock (Right panel)
    drawPixelText(ctx, `ROUND ${this.round}`, 374, 7, NES.WHITE, {
      scale: 1,
      align: 'right',
      shadow: true,
    });
    const totalSec = Math.max(0, Math.ceil(this.roundClockGameSec));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    const clockStr = `${min}:${sec < 10 ? '0' : ''}${sec}`;
    drawPixelText(ctx, clockStr, 374, 21, NES.YELLOW_SPEC, {
      scale: 2,
      align: 'right',
      shadow: NES.INK,
      bottomColor: NES.YELLOW_GOLD,
    });
  }

  private drawHealthBar16(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    pct: number,
    trailPct: number
  ) {
    // Beveled metallic outer border
    ctx.fillStyle = NES.GRAY_LIGHT;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = NES.GRAY_DARK;
    ctx.fillRect(x + 1, y + 1, w - 1, h - 1);
    ctx.fillStyle = NES.INK;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

    const innerW = w - 6;
    const fillW = Math.max(0, Math.round(innerW * Math.max(0, Math.min(1, pct))));
    const trailW = Math.max(fillW, Math.round(innerW * Math.max(0, Math.min(1, trailPct))));

    // Trailing chip damage gauge (16-bit arcade touch!)
    if (trailW > fillW) {
      ctx.fillStyle = NES.RED_BRIGHT;
      ctx.fillRect(x + 3, y + 3, trailW, h - 6);
    }

    // Active shaded fill
    if (fillW > 0) {
      const hi = pct > 0.5 ? NES.HUD_GREEN_HI : pct > 0.25 ? NES.YELLOW_SPEC : NES.HUD_RED_HI;
      const mid = pct > 0.5 ? NES.HUD_GREEN : pct > 0.25 ? NES.HUD_YELLOW : NES.HUD_RED;
      const dark = pct > 0.5 ? NES.HUD_GREEN_DARK : pct > 0.25 ? NES.BROWN_GOLD : NES.RED_DARK;

      ctx.fillStyle = hi;
      ctx.fillRect(x + 3, y + 3, fillW, 2);
      ctx.fillStyle = mid;
      ctx.fillRect(x + 3, y + 5, fillW, h - 10);
      ctx.fillStyle = dark;
      ctx.fillRect(x + 3, y + h - 5, fillW, 2);
    }

    // Segment dividers
    ctx.fillStyle = NES.INK;
    for (let nx = x + 14; nx < x + w - 4; nx += 11) {
      ctx.fillRect(nx, y + 3, 1, h - 6);
    }
  }

  private renderSuperMeter(ctx: CanvasRenderingContext2D) {
    const x = 8;
    const y = 252;
    const w = 112;
    const h = 28;
    const ready = this.superCharge >= PLAYER_MAX_SUPER;
    const gainFlash = this.superGainFlashMs > 0;
    const pulse = Math.floor(this.animTick / 6) % 2 === 0;

    // Beveled 16-bit metallic plate
    ctx.fillStyle = NES.INK;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = ready
      ? pulse
        ? NES.YELLOW_SPEC
        : NES.GRINCH_SPEC
      : gainFlash
        ? NES.RING_SPEC
        : NES.GRAY_LIGHT;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = ready ? NES.YELLOW_GOLD : NES.GRAY_DARK;
    ctx.fillRect(x + 1, y + 1, w - 1, h - 1);
    ctx.fillStyle = ready ? NES.INK : NES.STEEL_DARK;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

    // Label & percentage
    if (ready) {
      drawPixelText(
        ctx,
        '¡PULSA [R]!',
        x + Math.round(w / 2),
        y + 5,
        pulse ? NES.YELLOW_SPEC : NES.GRINCH_SPEC,
        { scale: 1, align: 'center', shadow: NES.INK }
      );
    } else {
      drawPixelText(
        ctx,
        'FURIA [R]',
        x + 5,
        y + 5,
        gainFlash ? NES.GRINCH_SPEC : NES.ICE_BLUE,
        { scale: 1, shadow: NES.INK }
      );
      drawPixelText(
        ctx,
        `${Math.floor(this.superCharge)}%`,
        x + w - 5,
        y + 5,
        NES.WHITE,
        { scale: 1, align: 'right', shadow: NES.INK }
      );
    }

    // Inner beveled 5-segment gauge (each segment = 20% = 1 dodge)
    const gx = x + 5;
    const gy = y + 15;
    const gw = w - 10; // 102
    const gh = 9;
    ctx.fillStyle = ready ? NES.YELLOW_BRIGHT : NES.GRAY_MID;
    ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = NES.INK;
    ctx.fillRect(gx + 1, gy + 1, gw - 2, gh - 2);

    const innerW = gw - 4; // 98
    const pct = Math.max(0, Math.min(1, this.superChargeDisplay / PLAYER_MAX_SUPER));
    const fillW = Math.round(innerW * pct);

    if (fillW > 0) {
      if (ready) {
        // Shimmering animated 16-bit emerald & gold bar when 100% charged
        for (let px = 0; px < fillW; px += 4) {
          const segW = Math.min(4, fillW - px);
          const wave = (Math.floor(px / 4) - Math.floor(this.animTick / 3)) & 3;
          const hi = wave === 0 ? NES.ICE_WHITE : wave === 1 ? NES.YELLOW_SPEC : NES.GRINCH_SPEC;
          const mid = wave <= 1 ? NES.YELLOW_BRIGHT : NES.GRINCH_BRIGHT;
          const dark = wave <= 1 ? NES.YELLOW_GOLD : NES.GRINCH_DARK;
          ctx.fillStyle = hi;
          ctx.fillRect(gx + 2 + px, gy + 2, segW, 1);
          ctx.fillStyle = mid;
          ctx.fillRect(gx + 2 + px, gy + 3, segW, 3);
          ctx.fillStyle = dark;
          ctx.fillRect(gx + 2 + px, gy + 6, segW, 1);
        }
      } else {
        const hi =
          pct >= 0.8 ? NES.YELLOW_SPEC : pct >= 0.5 ? NES.GRINCH_SPEC : NES.RING_SPEC;
        const mid =
          pct >= 0.8 ? NES.YELLOW_BRIGHT : pct >= 0.5 ? NES.GRINCH_BRIGHT : NES.RING_CYAN;
        const dark =
          pct >= 0.8 ? NES.YELLOW_GOLD : pct >= 0.5 ? NES.GRINCH_DARK : NES.RING_BLUE;
        ctx.fillStyle = hi;
        ctx.fillRect(gx + 2, gy + 2, fillW, 1);
        ctx.fillStyle = mid;
        ctx.fillRect(gx + 2, gy + 3, fillW, 3);
        ctx.fillStyle = dark;
        ctx.fillRect(gx + 2, gy + 6, fillW, 1);
      }
    }

    // 4 vertical dividers (5 segments of 20%)
    ctx.fillStyle = NES.INK;
    for (let i = 1; i <= 4; i++) {
      const dx = gx + 2 + Math.round((innerW * i) / 5);
      ctx.fillRect(dx, gy + 2, 1, gh - 4);
    }
  }

  // -------------------------------------------------------------------------
  // 4. 16-Bit Corner Stool Screen with MAX!
  // -------------------------------------------------------------------------
  private renderRoundEnd(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = NES.ARENA_DEEP;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    this.renderHud(ctx);

    const heading = this.roundWonBySuper
      ? `¡ROUND ${this.round} GANADO!`
      : `FIN DEL ROUND ${this.round}`;
    drawPixelText(ctx, heading, CX, this.roundWonBySuper ? 58 : 62, NES.YELLOW_SPEC, {
      scale: 2,
      align: 'center',
      shadow: this.roundWonBySuper ? NES.GRINCH_DEEP : NES.RED_DARK,
      bottomColor: this.roundWonBySuper ? NES.GRINCH_SPEC : NES.YELLOW_GOLD,
    });
    if (this.roundWonBySuper) {
      drawPixelText(
        ctx,
        `¡FURIA GRINCH! CAÍDAS: ${this.bossTotalKnockdowns}/3`,
        CX,
        79,
        NES.GRINCH_SPEC,
        { scale: 1, align: 'center', shadow: NES.INK }
      );
    }

    ctx.fillStyle = NES.RING_DARK;
    ctx.fillRect(32, 96, NATIVE_W - 64, 142);
    drawDitherRect(ctx, 36, 100, NATIVE_W - 72, 134, NES.RING_DARK, NES.RING_BLUE, 0.5);
    ctx.strokeStyle = NES.GRAY_LIGHT;
    ctx.strokeRect(32.5, 96.5, NATIVE_W - 65, 141);

    // Corner stool
    ctx.fillStyle = NES.RED_MAIN;
    ctx.fillRect(82, 212, 42, 7);
    ctx.fillStyle = NES.GRAY_MID;
    ctx.fillRect(88, 219, 5, 14);
    ctx.fillRect(113, 219, 5, 14);

    const grinchSpr = getGrinchSprite('idle', this.animTick, false);
    ctx.drawImage(grinchSpr, 56, 134);

    const maxSpr = getMaxSprite(this.animTick);
    ctx.drawImage(maxSpr, 248, 160, maxSpr.width * 2, maxSpr.height * 2);

    // Max Speech Bubble
    ctx.fillStyle = NES.ICE_WHITE;
    ctx.fillRect(44, 104, 296, 42);
    ctx.strokeStyle = NES.INK;
    ctx.strokeRect(44.5, 104.5, 295, 41);

    const tip = this.bossConfig.maxTips[this.maxTipIndex] ?? this.bossConfig.maxTips[0];
    this.drawWrappedText(ctx, tip, CX, 112, 44, NES.INK);

    if (Math.floor(this.animTick / 16) % 2 === 0) {
      drawPixelText(ctx, `PULSA ENTER PARA ROUND ${this.round + 1}`, CX, 256, NES.WHITE, {
        scale: 1,
        align: 'center',
        shadow: true,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 5. 16-Bit KO / Result Screen
  // -------------------------------------------------------------------------
  private renderKoEnd(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = NES.ARENA_NAVY;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    drawDitherRect(ctx, 0, 0, NATIVE_W, 130, NES.ARENA_DEEP, NES.ARENA_NAVY, 0.5);
    this.drawSnow(ctx);

    const won =
      this.resultType === 'win_ko' ||
      this.resultType === 'win_tko' ||
      this.resultType === 'win_dec';

    const title = won ? '¡VICTORIA!' : '¡DERROTA!';
    drawPixelText(ctx, title, CX, 22, won ? NES.GRINCH_SPEC : NES.RED_BRIGHT, {
      scale: 3,
      align: 'center',
      shadow: NES.INK,
      bottomColor: won ? NES.GRINCH_GREEN : NES.RED_DARK,
    });

    drawPixelText(ctx, this.resultSubtext, CX, 56, NES.YELLOW_BRIGHT, {
      scale: 1,
      align: 'center',
      shadow: true,
    });

    if (won) {
      const grinchFront = getGrinchFrontVictorySprite(this.animTick);
      const maxSpr = getMaxSprite(this.animTick);
      const floorY = 182;
      drawPixelEllipse(ctx, CX, floorY - 1, 24, 5, NES.ARENA_DEEP);
      drawPixelEllipse(ctx, 288, floorY - 1, 16, 4, NES.ARENA_DEEP);
      ctx.drawImage(
        grinchFront,
        CX - Math.round(grinchFront.width / 2),
        floorY - grinchFront.height
      );
      ctx.drawImage(maxSpr, 268, floorY - maxSpr.height, maxSpr.width, maxSpr.height);
    } else {
      const bossSpr = getBossSprite(this.bossConfig.id, 'victory', 'right', this.animTick);
      const floorY = 182;
      drawPixelEllipse(ctx, CX, floorY - 1, Math.round(bossSpr.width * 0.28), 5, NES.ARENA_DEEP);
      ctx.drawImage(bossSpr, Math.round(CX - bossSpr.width / 2), floorY - bossSpr.height + 1);
    }

    const boutScore = this.lastBoutResult?.score ?? Math.max(0, this.score - this.matchStartScore);
    const boutTime = this.lastBoutResult?.timeSec ?? roundTenths(this.matchTimeSec);

    ctx.fillStyle = NES.INK;
    ctx.fillRect(52, 190, NATIVE_W - 104, 62);
    ctx.strokeStyle = NES.GRAY_LIGHT;
    ctx.strokeRect(52.5, 190.5, NATIVE_W - 105, 61);

    drawPixelText(ctx, `RIVAL: ${this.bossConfig.name}`, 66, 198, NES.WHITE, { scale: 1 });
    drawPixelText(
      ctx,
      `PUNTOS COMBATE: ${formatScore(boutScore)} PTS`,
      66,
      211,
      NES.YELLOW_BRIGHT,
      { scale: 1 }
    );
    drawPixelText(
      ctx,
      `TIEMPO COMBATE: ${formatFightTime(boutTime)}`,
      66,
      224,
      NES.RING_SPEC,
      { scale: 1 }
    );
    drawPixelText(
      ctx,
      `DERRIBOS: ${this.bossTotalKnockdowns}`,
      66,
      237,
      NES.GRINCH_BRIGHT,
      { scale: 1 }
    );
    if (this.freePlayMode) {
      drawPixelText(ctx, 'MODO LIBRE', 318, 237, NES.GRAY_LIGHT, {
        scale: 1,
        align: 'right',
      });
    } else {
      const shownTotal = won ? this.score : this.matchStartScore;
      drawPixelText(
        ctx,
        `TOTAL: ${formatScore(shownTotal)}`,
        318,
        237,
        won ? NES.ICE_WHITE : NES.GRAY_LIGHT,
        { scale: 1, align: 'right' }
      );
    }

    const promptText = won
      ? this.freePlayMode
        ? 'PULSA ENTER PARA VOLVER'
        : this.bossIndex + 1 < BOSS_ORDER.length
          ? 'PULSA ENTER: SIGUIENTE RIVAL'
          : 'PULSA ENTER: ¡VER CAMPEÓN!'
      : 'PULSA ENTER: ¡REVANCHA!';

    if (Math.floor(this.animTick / 15) % 2 === 0) {
      drawPixelText(ctx, promptText, CX, 265, NES.YELLOW_BRIGHT, {
        scale: 1,
        align: 'center',
        shadow: true,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 6. 16-Bit Grand Championship Screen
  // -------------------------------------------------------------------------
  private renderCampaignWin(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = NES.ARENA_DEEP;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    drawDitherRect(ctx, 0, 140, NATIVE_W, 148, NES.ARENA_DEEP, NES.ARENA_NAVY, 0.5);
    this.drawSnow(ctx);

    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    drawPixelText(ctx, '¡CAMPEÓN!', CX, 14, NES.YELLOW_SPEC, {
      scale: 3,
      align: 'center',
      shadow: NES.RED_DARK,
      bottomColor: NES.YELLOW_GOLD,
    });
    drawPixelText(ctx, this.getDisplayName(), CX, 42, NES.GRINCH_SPEC, {
      scale: 2,
      align: 'center',
      shadow: NES.GRINCH_DEEP,
      bottomColor: NES.GRINCH_BRIGHT,
    });
    drawPixelText(ctx, '¡CONQUISTÓ EL POLO NORTE!', CX, 62, NES.ICE_WHITE, {
      scale: 1,
      align: 'center',
      shadow: true,
    });

    // Championship Podium & 1st Place Gold Pedestal
    ctx.fillStyle = NES.RING_DARK;
    ctx.fillRect(54, 192, NATIVE_W - 108, 34);
    ctx.fillStyle = NES.RING_BLUE;
    ctx.fillRect(54, 192, NATIVE_W - 108, 14);
    ctx.fillStyle = NES.RING_SPEC;
    ctx.fillRect(54, 192, NATIVE_W - 108, 2);

    // Center raised 1st-place step
    ctx.fillStyle = NES.YELLOW_GOLD;
    ctx.fillRect(132, 178, 120, 14);
    ctx.fillStyle = NES.YELLOW_BRIGHT;
    ctx.fillRect(132, 178, 120, 3);
    drawPixelText(ctx, '1', CX, 183, NES.INK, { scale: 1, align: 'center' });

    // Grinch facing FRONT proudly anchored atop the 1st-place pedestal!
    const grinchFront = getGrinchFrontVictorySprite(this.animTick);
    drawPixelEllipse(ctx, CX, 178, 24, 4, NES.BROWN_GOLD);
    ctx.drawImage(
      grinchFront,
      CX - Math.round(grinchFront.width / 2),
      179 - grinchFront.height
    );

    // Max cheering faithfully anchored on the left podium wing at crisp 2x integer scale!
    const maxSpr = getMaxSprite(this.animTick);
    drawPixelEllipse(ctx, 94, 192, 24, 4, NES.RING_DARK);
    ctx.drawImage(maxSpr, 54, 193 - maxSpr.height * 2, maxSpr.width * 2, maxSpr.height * 2);

    drawPixelText(
      ctx,
      `PUNTUACIÓN FINAL: ${formatScore(this.score)} PTS`,
      CX,
      232,
      NES.YELLOW_SPEC,
      { scale: 1, align: 'center', shadow: true }
    );
    drawPixelText(
      ctx,
      `TIEMPO FINAL: ${formatFightTime(this.totalTimeSec)}`,
      CX,
      244,
      NES.ICE_BLUE,
      { scale: 1, align: 'center', shadow: true }
    );
    drawPixelText(ctx, '¡GUARDADO EN LA CLASIFICACIÓN!', CX, 256, NES.GRINCH_SPEC, {
      scale: 1,
      align: 'center',
      shadow: true,
    });

    if (Math.floor(this.animTick / 16) % 2 === 0) {
      drawPixelText(ctx, 'PULSA ENTER: VER CLASIFICACIÓN', CX, 271, NES.YELLOW_BRIGHT, {
        scale: 1,
        align: 'center',
        shadow: true,
      });
    }
  }

  private drawSnow(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = NES.ICE_WHITE;
    for (const s of this.snowflakes) {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxCharsPerLine: number,
    color: string,
    align: 'center' | 'left' = 'center'
  ) {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > maxCharsPerLine) {
        if (current) lines.push(current);
        current = w;
      } else {
        current = (current + ' ' + w).trim();
      }
    }
    if (current) lines.push(current);

    lines.forEach((line, idx) => {
      drawPixelText(ctx, line, x, y + idx * 10, color, {
        scale: 1,
        align,
      });
    });
  }
}
