import { NES } from './palette';
import {
  PaletteMap,
  compileGridSprite,
  drawBentArm,
  getCachedComposedSprite,
  stampGrid,
} from './pixelArt';
import { PlayerAction } from './types';

// 16-bit 5-Tone Grinch, Max & Boxing Gear Palette
const GRINCH_PAL: PaletteMap = {
  k: NES.INK,
  L: NES.GRINCH_SPEC,
  G: NES.GRINCH_BRIGHT,
  g: NES.GRINCH_GREEN,
  d: NES.GRINCH_DARK,
  e: NES.GRINCH_DEEP,
  S: NES.RED_SPEC,
  R: NES.RED_BRIGHT,
  r: NES.RED_MAIN,
  D: NES.RED_DARK,
  X: NES.RED_DEEP,
  w: NES.ICE_WHITE,
  i: NES.ICE_BLUE,
  I: NES.ICE_SHADOW,
  l: NES.GRAY_LIGHT,
  m: NES.GRAY_MID,
  s: NES.GRAY_DARK,
  n: NES.STEEL_DARK,
  Y: NES.YELLOW_SPEC,
  y: NES.YELLOW_BRIGHT,
  o: NES.YELLOW_GOLD,
  O: NES.BROWN_GOLD,
  T: NES.FUR_TAN_HI,
  t: NES.FUR_TAN,
  c: NES.FUR_TAN_SHADE,
  b: NES.FUR_LIGHT,
  B: NES.FUR_BROWN,
  f: NES.FUR_DARK,
  A: NES.ANTLER_HI,
  a: NES.ANTLER_LIGHT,
  M: NES.ANTLER_MID,
  p: NES.CHEEK_ROSY,
};

const EXHAUSTED_SWAP: Record<string, string> = {
  [NES.GRINCH_SPEC]: NES.PINK_SPEC,
  [NES.GRINCH_BRIGHT]: NES.PINK_BRIGHT,
  [NES.GRINCH_GREEN]: NES.PINK_MAIN,
  [NES.GRINCH_DARK]: NES.PINK_DARK,
  [NES.GRINCH_DEEP]: NES.PINK_DEEP,
};

// 16-Bit Rear Grinch Head (30x18) - spiky wild fur crown + cheek tufts
const GRINCH_HEAD_REAR = [
  '............k...k.............',
  '...........kLk.kGk............',
  '.........kkLLGkGGGkk..........',
  '........kLLGGGGGGGGgk.........',
  '.......kLLGGGGGGGGgggk........',
  '......kLGGGggggggggggGk.......',
  '.....kGGGGggggddddggggGk......',
  '....kGGGGggggdddddddgggGk.....',
  '..kkLGGGgggddddddddddgggGkk...',
  '.kLLGGGgggddddddddddddgggGGk..',
  'kLGGggggddddddddddddddddgggGk.',
  '.kkggggddddddddddddddddddggkk.',
  '..kgggdddddddeeeeeeeddddddgk..',
  '...kkddddddeeeeeeeeeeedddkk...',
  '....kddddeeeeeeeeeeeeeeddk....',
  '.....keeeeeeeeeeeeeeeeeek.....',
  '......kkkkkkkkkkkkkkkkkk......',
];

// 16-Bit Rear Muscular Grinch Torso, Fur-Trimmed Trunks & Grounded Boots (44x50)
const GRINCH_TORSO_IDLE = [
  '............kkkkkkkkkkkkkkkkkkkk............',
  '........kkkkLLGGGGGGGGggggggggggkkkk........',
  '......kkLLGGGGGGGGggggggggggggggddddkk......',
  '.....kLLGGGGgggggggggggggggggggggdddddk.....',
  '....kLGGGgggggggggggggggggggggggggdddddk....',
  '...kGGGgggggggggggddddggddddgggggggdddddk...',
  '..kGGGggggggggggdddddddddddddggggggddddddk..',
  '.kLGGggggggggggdddddddddddddddgggggdddddddk.',
  '.kGGggggggggggddddddddddddddddgggggdddddddk.',
  '..kGGgggggggggddddddddddddddddggggdddddddk..',
  '...kGGggggggggddddddddddddddgggggdddddddk...',
  '....kGgggggggggddddddddddddddggggddddddk....',
  '....kggggggggggdddddddddddddggggdddddddk....',
  '.....kddddddddddeeeeeeeeeeedddddddedddk.....',
  '......kddddddddeeeeeeeeeeeeddddddeeedk......',
  '......kdddddddeeeeeeeeeeeeeeddddeeeedk......',
  '.......kdddddeeeeeeeeeeeeeeeeddeeeedk.......',
  '.......keeeeeeeeeeeeeeeeeeeeeeeeeeek........',
  '........kwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '.......kwwwwwiiiiiiiiiiiiiiiiiwwwwk.........',
  '.......kwiIIIIIIIIIIIIIIIIIIIIiiwwk.........',
  '.......krrrrrrrrrrrrrrrrrrrrrrrrrrk.........',
  '.......kSSRRrrrrrrrrrrrrrrrrrrrrDDk.........',
  '.......kSRrrrrrrrrrrrrrrrrrrrrrDDDk.........',
  '.......krrrrrrrrrrrrrrrrrrrrrrrDDDk.........',
  '.......krrrrrrrrrrDDDDrrrrrrrrDDDDk.........',
  '.......krrrrrrrrrrDDDDrrrrrrrrDDDDk.........',
  '.......krrrrrrrrrk....krrrrrrrDDDDk.........',
  '.......kDDDDDDDDk......kDDDDDDDDDDk.........',
  '........kkkkkkkk........kkkkkkkkkk..........',
  '.......kLGGggggdk......kddgggggdddk.........',
  '.......kGGggggddk......kddggggddddk.........',
  '.......kGggggdddk......kddddddedddk.........',
  '.......kggggddddk......kddddddeeddk.........',
  '......kGGgggddddk......kddddddeeddk.........',
  '......kGgggdddddk......kdddddeeeedk.........',
  '......kgggdddddk........kddddeeeedk.........',
  '......kggddddedk........kddddeeeedk.........',
  '......kddddeeedk........kddddeeeedk.........',
  '......kwwwwwwwwk........kwwwwwwwwk..........',
  '......kiiiiiiiik........kiiiiiiiik..........',
  '......kIIIIIIIIk........kIIIIIIIIk..........',
  '.....krrrrrrrrrrk......krrrrrrrrrrk.........',
  '.....kSRrrrrrrrDk......krrrrrrDDDDk.........',
  '.....krrrrrrrrrDk......krrrrrDDDDDk.........',
  '.....kDDDDDDDDDDk......kDDDDDDDDDDk.........',
  '.....kssssssssssk......kssssssssssk.........',
  '.....knnnnnnnnnnk......knnnnnnnnnnk.........',
  '.....kkkkkkkkkkkk......kkkkkkkkkkkk.........',
];

// 16-bit Glossy Rear Boxing Glove (18x15)
const GLOVE_REAR = [
  '.....kkkkkkkk.....',
  '...kkSSSSSSSSkk...',
  '..kSSRRRRRRRRRRk..',
  '.kSRRRRRrrrrrrrrk.',
  'kSRRRrrrrrrrrrrrDk',
  'kRRRrrrrrrrrrrrDDk',
  'kRrrrrrrrrrrrrDDDk',
  'krrrrrrrrrrrrDDDDk',
  'krrrrrrrrrrrDDDDDk',
  '.kDDDDDDDDDDDDDDk.',
  '..kXXXXXXXXXXXXk..',
  '..kwwwwwwwwwwwwk..',
  '..kiiiiiiiiiiiik..',
  '..kIIIIIIIIIIIIk..',
  '...kkkkkkkkkkkk...',
];

// 16-bit Foreshortened Strike Glove (22x16)
const GLOVE_PUNCH_OUT = [
  '......kkkkkkkkkk......',
  '....kkSSSSSSSSSSkk....',
  '..kkSSRRRRRRRRRRRRkk..',
  '.kSSRRRRRRRRrrrrrrrrk.',
  '.kSRRRRRrrrrrrrrrrrrDk',
  'kSRRRrrrrrrrrrrrrrrDDk',
  'kRRRrrrrrrrrrrrrrrDDDk',
  'kRrrrrrrrrrrrrrrrDDDDk',
  'krrrrrrrrrrrrrrrDDDDDk',
  'krrrrrrrrrrrrrrDDDDDDk',
  '.kDDDDDDDDDDDDDDDDDDk.',
  '.kXXXXXXXXXXXXXXXXXXk.',
  '..kwwwwwwwwwwwwwwwwk..',
  '..kiiiiiiiiiiiiiiiik..',
  '...kIIIIIIIIIIIIIIk...',
  '....kkkkkkkkkkkkkk....',
];

// 16-bit Knocked Down Grinch (70x19)
const GRINCH_DOWN_GRID = [
  '.................kkkkkkkkkkkkkkk......................................',
  '.............kkkkLLGGGGGGGGgggggkkkk..................................',
  '...........kkLLGGGGggggdddddddddddddgkk............kkkkkkkk...........',
  '.........kkLGGGGgggddddddddddddddddddddk........kkkSSSSSSSSkkk........',
  '........kLGGGgggdddddddddddddddddddddddk......kkSSRRRRRRRRRRRRkk......',
  '.......kkkkkkkkkkkddddddddddddddwwwwwwwwkkkkkkSRRRrrrrrrrrrrrrrDk.....',
  '.....kkSSRRRRrrrrrkddddddddddddwwwwwwwwwwrrrrrrrrrrrrrrrrrrrrrDDDk....',
  '....kSSRRRRrrrrDDDkdddddddddddwwiiiiiiirrrrrrrrrrDDDDDDDDDDDDDDDDk....',
  '....kwwwwwwwwwwDDDDkkkkkkkkkkkkrrrrrrrrrrrrrrrrrrDDDDkwwwwwwwwwwk.....',
  '.....kkkkkkkkkkkkkkkkkkkkkkkkkrrrrrrrrrrrrrrrrrrrDDDDkiiiiiiiiiik.....',
  '......................krrrrrrrrrrrrrrDDDDDDDDDDDDDDDDkkkkkkkkkkkk.....',
  '.....................kLLGGgddddddkkkkDDDDDDDDDDDkkk...................',
  '....................kGGGgddddeeedk.....kLLGGgddddddk..................',
  '...................kGGggddddeeeedk.....kGGggddddeeedk.................',
  '...................kwwwwwwwwwwwwk......kwwwwwwwwwwwwk.................',
  '...................kiiiiiiiiiiiik......kiiiiiiiiiiiik.................',
  '..................krrrrrrrrrDDDDk.....krrrrrrrrrDDDDk.................',
  '..................ksssssssssssssk.....ksssssssssssssk.................',
  '..................kkkkkkkkkkkkkkk.....kkkkkkkkkkkkkkk.................',
];

const SUPER_GLOVE_PAL: PaletteMap = {
  ...GRINCH_PAL,
  S: NES.ICE_WHITE,
  R: NES.YELLOW_SPEC,
  r: NES.YELLOW_BRIGHT,
  D: NES.YELLOW_GOLD,
  X: NES.BROWN_GOLD,
};

export function getGrinchSprite(
  action: PlayerAction,
  animTick: number,
  exhausted: boolean
): HTMLCanvasElement {
  const isSuper = action === 'super_windup' || action === 'super_punch';
  const bobFrame = Math.floor(animTick / (isSuper ? 3 : 12)) % 2;
  const key = `grinch16_v3_${action}_${bobFrame}_${exhausted && !isSuper ? 'ex' : 'ok'}`;

  const finalizeOpts = {
    outline: true,
    outlineColor: isSuper
      ? bobFrame === 0
        ? NES.YELLOW_SPEC
        : NES.GRINCH_SPEC
      : NES.INK,
    swapColors: exhausted && !isSuper ? EXHAUSTED_SWAP : undefined,
    flashGold: action === 'super_windup' && bobFrame === 0,
  };

  if (action === 'knocked_down') {
    return getCachedComposedSprite(
      key,
      74,
      24,
      (ctx) => {
        stampGrid(ctx, GRINCH_DOWN_GRID, GRINCH_PAL, 2, 2);
      },
      finalizeOpts
    );
  }

  // Height = 90. Torso (49 rows) at y=39 -> boots reach row 88 (+1px outline = row 89, flush at bottom!)
  return getCachedComposedSprite(
    key,
    92,
    90,
    (ctx) => {
      let headX = 31;
      let headY = bobFrame === 0 ? 23 : 24;
      let torsoX = 24;
      let torsoY = bobFrame === 0 ? 39 : 40;

      let leftGloveX = 8;
      let leftGloveY = bobFrame === 0 ? 24 : 25;
      let rightGloveX = 66;
      let rightGloveY = bobFrame === 0 ? 23 : 24;
      let leftElbow = { x: 10, y: 48 };
      let rightElbow = { x: 82, y: 48 };

      let showPunchLeft = false;
      let showPunchRight = false;
      let punchX = 0;
      let punchY = 0;

      switch (action) {
        case 'guard':
          headY += 2;
          torsoY += 2;
          leftGloveX = 24;
          leftGloveY = 17;
          rightGloveX = 50;
          rightGloveY = 17;
          leftElbow = { x: 17, y: 44 };
          rightElbow = { x: 75, y: 44 };
          break;
        case 'dodge_left':
          headX -= 13;
          headY += 3;
          torsoX -= 8;
          torsoY += 2;
          leftGloveX = 2;
          leftGloveY = 27;
          rightGloveX = 48;
          rightGloveY = 25;
          leftElbow = { x: 6, y: 50 };
          rightElbow = { x: 68, y: 46 };
          break;
        case 'dodge_right':
          headX += 13;
          headY += 3;
          torsoX += 8;
          torsoY += 2;
          leftGloveX = 26;
          leftGloveY = 25;
          rightGloveX = 72;
          rightGloveY = 27;
          leftElbow = { x: 24, y: 46 };
          rightElbow = { x: 86, y: 50 };
          break;
        case 'punch_body_left':
          headX += 2;
          torsoX += 2;
          showPunchLeft = true;
          punchX = 21;
          punchY = 4;
          rightGloveX = 64;
          rightGloveY = 30;
          rightElbow = { x: 80, y: 50 };
          break;
        case 'punch_body_right':
          headX -= 2;
          torsoX -= 2;
          showPunchRight = true;
          punchX = 49;
          punchY = 4;
          leftGloveX = 10;
          leftGloveY = 30;
          leftElbow = { x: 12, y: 50 };
          break;
        case 'punch_head_left':
          headX += 4;
          headY -= 2;
          torsoX += 2;
          showPunchLeft = true;
          punchX = 27;
          punchY = 0;
          rightGloveX = 63;
          rightGloveY = 31;
          rightElbow = { x: 80, y: 50 };
          break;
        case 'punch_head_right':
          headX -= 4;
          headY -= 2;
          torsoX -= 2;
          showPunchRight = true;
          punchX = 43;
          punchY = 0;
          leftGloveX = 11;
          leftGloveY = 31;
          leftElbow = { x: 12, y: 50 };
          break;
        case 'star_windup':
          headY += 4;
          torsoY += 3;
          leftGloveX = 10;
          leftGloveY = 42;
          rightGloveX = 64;
          rightGloveY = 42;
          leftElbow = { x: 12, y: 54 };
          rightElbow = { x: 80, y: 54 };
          break;
        case 'star_punch':
          headY -= 5;
          torsoY -= 2;
          showPunchRight = true;
          punchX = 35;
          punchY = 0;
          leftGloveX = 12;
          leftGloveY = 32;
          leftElbow = { x: 12, y: 52 };
          break;
        case 'super_windup':
          headY = 28;
          torsoY = 40;
          leftGloveX = 7 + (bobFrame === 0 ? 0 : 2);
          leftGloveY = 44;
          rightGloveX = 67 - (bobFrame === 0 ? 0 : 2);
          rightGloveY = 44;
          leftElbow = { x: 10, y: 56 };
          rightElbow = { x: 82, y: 56 };
          break;
        case 'super_punch':
          // Keep torsoY anchored so boots stay flush on the ring mat while unleashing the uppercut
          headX -= 2;
          headY = 20;
          torsoY = 39;
          showPunchRight = true;
          punchX = 35;
          punchY = 0;
          leftGloveX = 8;
          leftGloveY = 34;
          leftElbow = { x: 10, y: 53 };
          break;
        case 'hit':
          headY += 5;
          headX -= 3;
          torsoY += 2;
          leftGloveX = 4;
          leftGloveY = 34;
          rightGloveX = 70;
          rightGloveY = 34;
          leftElbow = { x: 8, y: 54 };
          rightElbow = { x: 84, y: 54 };
          break;
        case 'getting_up':
          headY += 7;
          torsoY += 4;
          leftGloveX = 14;
          leftGloveY = 46;
          rightGloveX = 60;
          rightGloveY = 46;
          leftElbow = { x: 12, y: 58 };
          rightElbow = { x: 80, y: 58 };
          break;
        case 'victory':
          headY -= 1;
          leftGloveX = 6;
          leftGloveY = 12 + (bobFrame === 0 ? 0 : 3);
          rightGloveX = 68;
          rightGloveY = 12 + (bobFrame === 0 ? 0 : 3);
          leftElbow = { x: 11, y: 38 };
          rightElbow = { x: 81, y: 38 };
          break;
        default:
          break;
      }

      const clampedTorsoY = Math.min(40, torsoY);
      const glovePal = isSuper ? SUPER_GLOVE_PAL : GRINCH_PAL;
      const armColors = isSuper
        ? {
            hi: NES.YELLOW_SPEC,
            base: NES.GRINCH_SPEC,
            shade: NES.GRINCH_GREEN,
            outline: NES.INK,
          }
        : {
            hi: NES.GRINCH_BRIGHT,
            base: NES.GRINCH_GREEN,
            shade: NES.GRINCH_DARK,
            outline: NES.INK,
          };

      if (showPunchLeft) {
        drawBentArm(
          ctx,
          torsoX + 8,
          clampedTorsoY + 10,
          torsoX + 4,
          clampedTorsoY + 2,
          punchX + 11,
          punchY + 12,
          5,
          armColors
        );
        stampGrid(ctx, GLOVE_PUNCH_OUT, glovePal, punchX, punchY);
      }
      if (showPunchRight) {
        drawBentArm(
          ctx,
          torsoX + 36,
          clampedTorsoY + 10,
          torsoX + 40,
          clampedTorsoY + 2,
          punchX + 11,
          punchY + 12,
          action === 'super_punch' ? 6 : 5,
          armColors
        );
        stampGrid(ctx, GLOVE_PUNCH_OUT, glovePal, punchX, punchY);
      }

      stampGrid(ctx, GRINCH_TORSO_IDLE, GRINCH_PAL, torsoX, clampedTorsoY);
      stampGrid(ctx, GRINCH_HEAD_REAR, GRINCH_PAL, headX, headY);

      if (!showPunchLeft) {
        drawBentArm(
          ctx,
          torsoX + 6,
          clampedTorsoY + 9,
          leftElbow.x,
          leftElbow.y,
          leftGloveX + 9,
          leftGloveY + 11,
          4,
          armColors
        );
        stampGrid(ctx, GLOVE_REAR, glovePal, leftGloveX, leftGloveY);
      }
      if (!showPunchRight) {
        drawBentArm(
          ctx,
          torsoX + 38,
          clampedTorsoY + 9,
          rightElbow.x,
          rightElbow.y,
          rightGloveX + 9,
          rightGloveY + 11,
          4,
          armColors
        );
        stampGrid(ctx, GLOVE_REAR, glovePal, rightGloveX, rightGloveY);
      }
    },
    finalizeOpts
  );
}

// ============================================================================
// 16-Bit Full-Body FRONT-FACING Victory Grinch (exact center symmetry!)
// ============================================================================
const GRINCH_FRONT_HEAD = [
  '..............k..k..............',
  '.............kLkkLk.............',
  '...........kkLLGGLLkk...........',
  '.........kkLLGGGGGGLLkk.........',
  '........kLGGGGggggGGGGLk........',
  '.......kLGGggggggggggGGLk.......',
  '......kLGGggkggggggkggGGLk......',
  '.....kLGGggggkkggkkggggGGLk.....',
  '.....kGGgkkkkkkggkkkkkkgGGk.....',
  '.....kGGgkYYYYkggkYYYYkgGGk.....',
  '.....kGGgkYkkYkggkYkkYkgGGk.....',
  '....kLLGGgkkkkggggkkkkgGGLLk....',
  '...kLLGGGgggggkkkkgggggGGGLLk...',
  '...kGGgggkggggkddkggggkgggGGk...',
  '....kGggggkkkkkkkkkkkkggggGk....',
  '.....kGGgggddddddddddgggGGk.....',
  '......kkddddggggggggddddkk......',
  '........kkkkddddddddkkkk........',
];

// Full heroic 42-row front body, exact horizontal symmetry aligned with GRINCH_FRONT_HEAD!
const GRINCH_FRONT_BODY = [
  '........kkkkkkkkkkkkkkkk........',
  '......kkLLGGGGGGGGGGGGLLkk......',
  '.....kLGGGGGGggddggGGGGGGLk.....',
  '....kLGGGGgggddddddgggGGGGLk....',
  '....kGGGGggggddggddggggGGGGk....',
  '.....kGGGggggggggggggggGGDk.....',
  '.....kGGGggggggddggggggGGDk.....',
  '......kGGgggggddddgggggGDk......',
  '......kGGggggggddggggggGDk......',
  '......kGGggggggggggggggGDk......',
  '.......kGggggggddggggggDk.......',
  '.......kGggggggggggggggDk.......',
  '.......kwwwwwwwwwwwwwwwwk.......',
  '......kwwiiiiiiiiiiiiiiwwk......',
  '......kwiIIIIIIIIIIIIIIiwk......',
  '......krrrrrkooooookrrrrrk......',
  '......kSSRRrkYYYYYYkrrRRDk......',
  '......kSRrrrkYOssOYkrrrDDk......',
  '......krrrrrkooooookrrrrDk......',
  '......krrrrrrrrrrrrrrrrDDk......',
  '......krrrrrrrk..krrrrrDDk......',
  '......kDDDDDDDk..kDDDDDDDk......',
  '.......kkkkkkk....kkkkkkk.......',
  '.......kLGGggk....kggGGLk.......',
  '.......kGGgggk....kgggGGk.......',
  '.......kGggggk....kggggDk.......',
  '.......kggggdk....kddddDk.......',
  '.......kggggdk....kddddDk.......',
  '.......kggdddk....kddddDk.......',
  '.......kggdddk....kddddDk.......',
  '.......kdddeek....keeddDk.......',
  '.......kdddeek....keeddDk.......',
  '.......kwwwwwwk..kwwwwwwk.......',
  '.......kiiiiiik..kiiiiiik.......',
  '.......kIIIIIIk..kIIIIIIk.......',
  '......krrrrrrrk..krrrrrrrk......',
  '......kSRrrrrDk..krrrrRRDk......',
  '......kSRrrrrDk..krrrrRRDk......',
  '......krrrrrrDk..krrrrrDDk......',
  '......ksssssssk..ksssssssk......',
  '......knnnnnnnk..knnnnnnnk......',
  '......kkkkkkkkk..kkkkkkkkk......',
];

const FRONT_VICTORY_GLOVE = [
  '.....kkkkkkkk.....',
  '...kkSSSSSSSSkk...',
  '..kSSRRRRRRRRRRk..',
  '.kSRRRRRrrrrrrrrk.',
  'kSRRRrrrrrkkkkrrDk',
  'kRRRrrrrrkDDDDkDDk',
  'kRrrrrrrrrkkkkDDDk',
  'krrrrrrrrrrrrDDDDk',
  '.kDDDDDDDDDDDDDDk.',
  '..kwwwwwwwwwwwwk..',
  '..kiiiiiiiiiiiik..',
  '...kkkkkkkkkkkk...',
];

export function getGrinchFrontVictorySprite(animTick: number): HTMLCanvasElement {
  const bob = Math.floor(animTick / 12) % 2;
  const key = `grinch16_front_win_v3_${bob}`;
  // Buffer height = 74: bodyY=31 + 42 rows = 73, + 1px bottom outline = 74 (ZERO empty rows!)
  return getCachedComposedSprite(
    key,
    88,
    74,
    (ctx) => {
      const cx = 44;
      const bodyY = 31;
      const headY = 14 + bob;
      const leftGloveY = 4 + (bob === 0 ? 0 : 3);
      const rightGloveY = 4 + (bob === 0 ? 3 : 0);

      const armColors = {
        hi: NES.GRINCH_BRIGHT,
        base: NES.GRINCH_GREEN,
        shade: NES.GRINCH_DARK,
        outline: NES.INK,
      };

      // Bent raised celebration arms (shoulder -> outward elbow -> raised fist)
      drawBentArm(ctx, cx - 12, bodyY + 5, cx - 30, bodyY - 2, 13, leftGloveY + 9, 4, armColors);
      drawBentArm(ctx, cx + 12, bodyY + 5, cx + 30, bodyY - 2, 75, rightGloveY + 9, 4, armColors);

      // Front muscular torso + championship belt trunks + boots flush at bottom edge!
      stampGrid(ctx, GRINCH_FRONT_BODY, GRINCH_PAL, cx - 16, bodyY);
      stampGrid(ctx, GRINCH_FRONT_HEAD, GRINCH_PAL, cx - 16, headY);

      stampGrid(ctx, FRONT_VICTORY_GLOVE, GRINCH_PAL, 4, leftGloveY);
      stampGrid(ctx, FRONT_VICTORY_GLOVE, GRINCH_PAL, 66, rightGloveY, true);
    },
    { outline: true, outlineColor: NES.INK }
  );
}

// ============================================================================
// 16-Bit Remodeled Grinch Front Portrait (44x36, exact center symmetry!)
// ============================================================================
const GRINCH_PORTRAIT_GRID = [
  '...................kkkkkk...................',
  '..................kwwwwwwk..................',
  '.................kwwiiiiwwk.................',
  '.................kwiIIIIiwk.................',
  '..............kkkrrrrrrrrrrkkk..............',
  '............kkSSRRRRRRRRRRRRSSkk............',
  '..........kkSRRRRrrrrrrrrrrRRRRSkk..........',
  '.........kRRRRrrrrrrrrrrrrrrrrRRRRk.........',
  '........kwwwwwwwwwwwwwwwwwwwwwwwwwwk........',
  '.......kwwiiiiiiiiiiiiiiiiiiiiiiiiwwk.......',
  '.......kwIIIIIIIIIIIIIIIIIIIIIIIIIIwk.......',
  '......kLLGGGGGGGGGGGGGGGGGGGGGGGGGGLLk......',
  '.....kLGGGggggggggggggggggggggggggGGGLk.....',
  '....kLGGggkkggggggggggggggggggggkkggGGLk....',
  '...kLGGggggkkkggggggggggggggggkkkggggGGLk...',
  '...kGGgggggggkkkkggggggggggkkkkgggggggGGk...',
  '...kGGgggggkkkkkkkggkggkggkkkkkkkgggggGGk...',
  '...kGGgggggkYYYYYYkggggggkYYYYYYkgggggGGk...',
  '...kGGgggggkYYkkYYkggggggkYYkkYYkgggggGGk...',
  '....kGgggggkYYYYYYkggggggkYYYYYYkgggggGk....',
  '....kGggggggkkkkkkggggggggkkkkkkggggggGk....',
  '...kLGGgggggggggggggkkkkgggggggggggggGGLk...',
  '...kGGgggggggggggggkddddkgggggggggggggGGk...',
  '...kGGggggggggggggggkddkggggggggggggggGGk...',
  '....kGggkggggggggggggkkggggggggggggkggGk....',
  '....kGGggkkkggggggggggggggggggggkkkggGGk....',
  '.....kGggggkkkkkkkkkkkkkkkkkkkkkkggggGk.....',
  '......kGGgggggddddddddddddddddgggggGGk......',
  '......kkddddggggggggggggggggggggddddkk......',
  '........kkkkddddddddddddddddddddkkkk........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.......',
  '......kwwiiiiiiiiiiiiiiiiiiiiiiiiiiwwk......',
  '.....kSSRRRRRRRRrrrrrrrrrrrrRRRRRRRRSSk.....',
  '....kSSRRRrrrrrrwwwwwwwwwwwwrrrrrrRRRSSk....',
  '...kSSRRrrrrrrrrwwwwwwwwwwwwrrrrrrrrRRSSk...',
  '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
];

export function getGrinchPortrait(): HTMLCanvasElement {
  return compileGridSprite('grinch16_portrait_v2', GRINCH_PORTRAIT_GRID, GRINCH_PAL);
}

// ============================================================================
// 16-Bit REDESIGNED Max el Perro (Cute Scruffy Seated Hound w/ Ribbon Antler, 40x36)
// ============================================================================
const MAX_CORNER_GRID_0 = [
  '..............kk.....kkk................',
  '.............kAak...kMaMk...............',
  '..............kaak..kaMk................',
  '...............kaakkaMk.................',
  '..............kSSrrrrSSk................',
  '..............krrRRRRrrk................',
  '...........kkkkbbbbbbbbkkkk.............',
  '..........kbbbTTTTTTTTTTbbbk............',
  '.........kbbTTbbbbbbbbbbTTbbk...........',
  '........kBbbTbbkkkbbkkkbbTbBBk..........',
  '.......kBBbbTbbkwkbbkwkbbTbBBBk.........',
  '.......kBbbTTbbkkkbbkkkbbTTbBBk.........',
  '......kBBbTTbbbTTTTTTTTbbTTbBBk.........',
  '......kBbbTbbbTTTTTTTTTTbbTbBBk.........',
  '......kBbkbbbTTTTkkkTTTTTbbkBBk.........',
  '.......kk.kbbTTTknnnkTTTTbk.kk..........',
  '..........kbbTTTknnnkTTTTbk.............',
  '...........kbbTTTkkkTTTTbk..............',
  '............kbbTTkppkTTbk...............',
  '.............kkbbbbbbbkk................',
  '.............kSRRRRRRRrDk...............',
  '............kbbbbYyyobbbbk..............',
  '...........kTbbbbboobbbbbBk.............',
  '..........kTbbbbTTTTbbbbbBBk............',
  '.........kbbbbbTTTTTTbbbbbBBk...........',
  '.........kbbbbTTTTTTTTbbbbBBk...........',
  '........kbbbbbTTTTTTTTbbbbBBk.kk........',
  '........kbbbbbTTTTTTTTbbbbBBkkTbk.......',
  '........kBbbbbTTTTTTTTbbbBBBkTbbk.......',
  '.........kBBbbTTTTTTTTbbBBBBkBbk........',
  '.........kbbbbkTTTTTTkbbbbBkkbk.........',
  '........kTTbbbk......kbbbTTk.k..........',
  '........kTTTTbk......kbbTTTk............',
  '........kkkkkkk......kkkkkkk............',
];

const MAX_CORNER_GRID_1 = [
  '..............kk.....kkk................',
  '.............kAak...kMaMk...............',
  '..............kaak..kaMk................',
  '...............kaakkaMk.................',
  '..............kSSrrrrSSk................',
  '..............krrRRRRrrk................',
  '...........kkkkbbbbbbbbkkkk.............',
  '..........kbbbTTTTTTTTTTbbbk............',
  '.........kbbTTbbbbbbbbbbTTbbk...........',
  '........kBbbTbbkkkbbkkkbbTbBBk..........',
  '.......kBBbbTbbkwkbbkwkbbTbBBBk.........',
  '.......kBbbTTbbkkkbbkkkbbTTbBBk.........',
  '......kBBbTTbbbTTTTTTTTbbTTbBBk.........',
  '......kBbbTbbbTTTTTTTTTTbbTbBBk.........',
  '......kBbkbbbTTTTkkkTTTTTbbkBBk.........',
  '.......kk.kbbTTTknnnkTTTTbk.kk..........',
  '..........kbbTTTknnnkTTTTbk.............',
  '...........kbbTTTkkkTTTTbk..............',
  '............kbbTTkppkTTbk...............',
  '.............kkbbbbbbbkk................',
  '.............kSRRRRRRRrDk...............',
  '............kbbbbYyyobbbbk..............',
  '...........kTbbbbboobbbbbBk.............',
  '..........kTbbbbTTTTbbbbbBBk............',
  '.........kbbbbbTTTTTTbbbbbBBk...........',
  '.........kbbbbTTTTTTTTbbbbBBk...........',
  '........kbbbbbTTTTTTTTbbbbBBk...kk......',
  '........kbbbbbTTTTTTTTbbbbBBk..kTbk.....',
  '........kBbbbbTTTTTTTTbbbBBBk.kTbbk.....',
  '.........kBBbbTTTTTTTTbbBBBBkkBbbk......',
  '.........kbbbbkTTTTTTkbbbbBkkbbk........',
  '........kTTbbbk......kbbbTTk.kk.........',
  '........kTTTTbk......kbbTTTk............',
  '........kkkkkkk......kkkkkkk............',
];

export function getMaxSprite(animTick = 0): HTMLCanvasElement {
  const wag = Math.floor(animTick / 10) % 2;
  return compileGridSprite(
    `max16_v2_${wag}`,
    wag === 0 ? MAX_CORNER_GRID_0 : MAX_CORNER_GRID_1,
    GRINCH_PAL
  );
}

// ============================================================================
// 16-Bit Remodeled North Pole Boxing Referee (44x58 flush at feet!)
// ============================================================================
const REF_PAL: PaletteMap = {
  k: NES.INK,
  w: NES.ICE_WHITE,
  i: NES.ICE_BLUE,
  I: NES.ICE_SHADOW,
  S: NES.SKIN_LIGHT,
  s: NES.SKIN_BASE,
  h: NES.SKIN_SHADE,
  p: NES.CHEEK_ROSY,
  r: NES.RED_MAIN,
  R: NES.RED_BRIGHT,
  D: NES.RED_DARK,
  b: NES.RING_BLUE,
  B: NES.RING_DARK,
  n: NES.STEEL_DARK,
  l: NES.GRAY_LIGHT,
  y: NES.YELLOW_BRIGHT,
};

const REF_BODY_GRID = [
  '.........kkkkkkkkkkkkkk.........',
  '.......kkSRRRRRRRRRRRRRkk.......',
  '......kSSRRRRRRRRRRRRrrrDk......',
  '......kRRRRrrrrrrrrrrrrDDk......',
  '.....kwwwwwwwwwwwwwwwwwwwwk.....',
  '.....kwiIIIIIIIIIIIIIIIIiwk.....',
  '......kSSSSSSSSSSSSSSSSSSk......',
  '......kSSSkwkSSSSSSSkwkSSk......',
  '......kSSskskssssssskskSSk......',
  '......kSSpppssshhssspppSSk......',
  '.......ksswwwwwwwwwwwwssk.......',
  '.......ksswwiiiiiiiiwwssk.......',
  '........ksssskkkkkkssssk........',
  '.........kssshhhhhhsssk.........',
  '..........kSRRRkkRRRDk..........',
  '.......kkwwkkwwkkwwkkwwkk.......',
  '......kwwkkwwkkwwkkwwkkwwk......',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kwwkkrrkkwwkkrrkkwwkkw.....',
  '.....kkkkkkkkkkkkkkkkkkkkkk.....',
  '......kbbbbbbbbbbbbbbbbbbk......',
  '......kbbBBBBbbbbbbBBBBbbk......',
  '......kbbBBBBbbbbbbBBBBbbk......',
  '......kbbbbbbbk..kbbbbbbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kbbBBBBk....kBBBBbbk......',
  '......kssssssk....kssssssk......',
  '.....knnnllnnk....knnllnnnk.....',
  '.....knnnnnnnk....knnnnnnnk.....',
  '.....kkkkkkkkk....kkkkkkkkk.....',
];

export function getRefereeSprite(armUp: boolean, animTick: number): HTMLCanvasElement {
  const step = Math.floor(animTick / 8) % 2;
  const key = `ref16_v2_${armUp ? 'up' : 'idle'}_${step}`;
  return getCachedComposedSprite(
    key,
    44,
    58,
    (ctx) => {
      stampGrid(ctx, REF_BODY_GRID, REF_PAL, 8, 12);
      const armPal = {
        hi: NES.ICE_WHITE,
        base: NES.RED_MAIN,
        shade: NES.RED_DARK,
        outline: NES.INK,
      };
      if (armUp) {
        drawBentArm(ctx, 13, 29, 6, 20, 5, 9, 3, armPal);
        ctx.fillStyle = NES.INK;
        ctx.fillRect(2, 4, 7, 7);
        ctx.fillStyle = NES.SKIN_LIGHT;
        ctx.fillRect(3, 5, 5, 5);
      } else {
        drawBentArm(ctx, 13, 29, 7, 35, 8, 41 + step, 3, armPal);
        ctx.fillStyle = NES.INK;
        ctx.fillRect(5, 41 + step, 6, 6);
        ctx.fillStyle = NES.SKIN_BASE;
        ctx.fillRect(6, 42 + step, 4, 4);
      }
    },
    { outline: true }
  );
}
