export type BossId = 'elf' | 'reindeer' | 'santa';

export type ScreenMode =
  | 'title'
  | 'vs'
  | 'fight'
  | 'round_end'
  | 'ko_end'
  | 'campaign_win';

export type PunchTarget = 'body' | 'head';
export type Side = 'left' | 'right';

export type PlayerAction =
  | 'idle'
  | 'guard'
  | 'dodge_left'
  | 'dodge_right'
  | 'punch_body_left'
  | 'punch_body_right'
  | 'punch_head_left'
  | 'punch_head_right'
  | 'star_windup'
  | 'star_punch'
  | 'super_windup'
  | 'super_punch'
  | 'hit'
  | 'knocked_down'
  | 'getting_up'
  | 'victory';

export type BossGuardZone = 'high' | 'low' | 'open';

export type BossState =
  | 'idle'
  | 'taunt'
  | 'guard_high'
  | 'guard_low'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'charge_prep'
  | 'charge_rush'
  | 'hit_head_left'
  | 'hit_head_right'
  | 'hit_body'
  | 'stunned'
  | 'knocked_down'
  | 'getting_up'
  | 'ko_down'
  | 'victory';

export interface BossAttackDef {
  id: string;
  name: string;
  targetSide: Side; // Which side the swing comes from (dodge opposite or any)
  telegraphMs: number;
  activeMs: number;
  recoverMs: number;
  damage: number;
  blockable: boolean;
  /** True if punching during windup/charge CANNOT cancel or interrupt this attack */
  uninterruptible?: boolean;
  blockChipHearts: number;
  hitHeartsPenalty: number;
  /** True for special rush moves like Rodolfo's charge */
  isCharge?: boolean;
  /** True for flashing instant uppercuts like Papa Noel's Dynamite Uppercut */
  isFlashUppercut?: boolean;
  /** True if part of a multi-hit combo */
  comboFollowUpId?: string;
  /** Window during windup/arrival where hitting grants instant star or counter */
  counterWindowMs?: number;
  /** Instant knockdown if countered with body punch during arrival */
  instantKnockdownOnCounter?: boolean;
  /** Short Spanish callout shown briefly */
  callout?: string;
}

export interface BossConfig {
  id: BossId;
  order: number;
  name: string;
  shortName: string;
  nickname: string;
  record: string;
  weight: string;
  height: string;
  specialName: string;
  quote: string;
  maxHp: number;
  baseSpeed: number;
  /** Number of knockdowns needed or stamina curve across rounds */
  getupHealthPercents: number[];
  /** Tip from Max el Perro between rounds / on VS screen */
  maxTips: string[];
  attacks: Record<string, BossAttackDef>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: 'spark' | 'sweat' | 'star' | 'snow' | 'smoke';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  punchLeft: boolean;
  punchRight: boolean;
  star: boolean;
  superPunch: boolean;
  start: boolean;
}

export type VirtualButton =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'punchLeft'
  | 'punchRight'
  | 'star'
  | 'superPunch'
  | 'start';

export interface HudSnapshot {
  screen: ScreenMode;
  bossId: BossId;
  bossIndex: number;
  round: number;
  clockSeconds: number;
  playerHp: number;
  playerMaxHp: number;
  bossHp: number;
  bossMaxHp: number;
  hearts: number;
  maxHearts: number;
  stars: number;
  superCharge: number;
  superMax: number;
  exhausted: boolean;
  score: number;
  playerKnockdownsRound: number;
  bossKnockdownsRound: number;
  resultType: 'win_ko' | 'win_tko' | 'win_dec' | 'lose_ko' | 'lose_tko' | 'lose_dec' | null;
  muted: boolean;
  playerName: string;
  freePlayMode: boolean;
}

export interface BoutRecord {
  score: number;
  /** Elapsed active fight time in seconds, rounded to 0.1s */
  timeSec: number;
}

export type CampaignBouts = Record<BossId, BoutRecord>;

export interface CompletedCampaignRun {
  playerName: string;
  bouts: CampaignBouts;
  totalScore: number;
  totalTimeSec: number;
}

export interface LeaderboardEntry extends CompletedCampaignRun {
  id: string;
  createdAt: number;
}

export type LeaderboardSort = 'score' | 'time';

export type StartTarget =
  | { kind: 'championship' }
  | { kind: 'boss'; bossId: BossId }
  | { kind: 'rename' };
