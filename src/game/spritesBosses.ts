import { NES } from './palette';
import {
  PaletteMap,
  compileGridSprite,
  drawBentArm,
  drawPixelEllipse,
  getCachedComposedSprite,
  stampGrid,
} from './pixelArt';
import { BossId, BossState, Side } from './types';

// 16-Bit Glossy Opponent Gloves (5-tone red leather + specular highlight + fur cuffs)
const OPP_GLOVE_SMALL = [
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
  '...kkkkkkkkkkkk...',
];

const OPP_GLOVE_WINDUP = [
  '......kkkkkkkkk.......',
  '....kkSSSSSSSSSkk.....',
  '..kkSSRRRRRRRRRRRkk...',
  '.kSSRRRRRRrrrrrrrrrk..',
  '.kSRRRRrrrrrrrrrrrrDk.',
  'kSRRRrrrrrrrrrrrrrDDk.',
  'kRRRrrrrrrrrrrrrrDDDk.',
  'kRrrrrrrrrrrrrrrDDDDk.',
  'krrrrrrrrrrrrrrDDDDDk.',
  '.kDDDDDDDDDDDDDDDDDk..',
  '.kXXXXXXXXXXXXXXXXXk..',
  '..kwwwwwwwwwwwwwwwk...',
  '..kiiiiiiiiiiiiiiik...',
  '...kkkkkkkkkkkkkkk....',
];

const OPP_GLOVE_STRIKE = [
  '........kkkkkkkkkk........',
  '.....kkkSSSSSSSSSSkkk.....',
  '...kkSSRRRRRRRRRRRRRRkk...',
  '..kSSRRRRRRrrrrrrrrrrrrk..',
  '.kSRRRRRrrrrrrrrrrrrrrrDk.',
  'kSRRRRrrrrrrrrrrrrrrrrDDDk',
  'kRRRRrrrrrrrrrrrrrrrrDDDDk',
  'kRRRrrrrrrrrrrrrrrrrDDDDDk',
  'kRRrrrrrrrrrrrrrrrrDDDDDDk',
  'kRrrrrrrrrrrrrrrrrDDDDDDDk',
  'krrrrrrrrrrrrrrrrDDDDDDDDk',
  '.kDDDDDDDDDDDDDDDDDDDDDDk.',
  '..kXXXXXXXXXXXXXXXXXXXXk..',
  '..kwwwwwwwwwwwwwwwwwwwwk..',
  '...kiiiiiiiiiiiiiiiiiik...',
  '....kkkkkkkkkkkkkkkkkk....',
];

// ============================================================================
// 1. PIPÍN EL ELFO (16-Bit Remodel — Nimble Workshop Striker, 90x98)
// ============================================================================
const ELF_PAL: PaletteMap = {
  k: NES.INK,
  L: NES.GRINCH_SPEC,
  G: NES.GRINCH_BRIGHT,
  g: NES.GRINCH_GREEN,
  d: NES.GRINCH_DARK,
  e: NES.GRINCH_DEEP,
  Q: NES.SKIN_SPEC,
  S: NES.SKIN_LIGHT,
  s: NES.SKIN_BASE,
  h: NES.SKIN_SHADE,
  z: NES.SKIN_DEEP,
  p: NES.CHEEK_ROSY,
  J: NES.RED_SPEC,
  R: NES.RED_BRIGHT,
  r: NES.RED_MAIN,
  D: NES.RED_DARK,
  X: NES.RED_DEEP,
  w: NES.ICE_WHITE,
  i: NES.ICE_BLUE,
  I: NES.ICE_SHADOW,
  Y: NES.YELLOW_SPEC,
  y: NES.YELLOW_BRIGHT,
  o: NES.YELLOW_GOLD,
  O: NES.BROWN_GOLD,
};

// 16-bit Elf Head + Slouchy Bell Hat + Pointed Ears (44x27)
const ELF_HEAD_IDLE = [
  '......................kkk...................',
  '.....................kYYok..................',
  '....................kYyyoOk.................',
  '....................kkoOokk.................',
  '...................kkLGGggkk................',
  '..................kLLGGGggggk...............',
  '.................kLLGGGGgggggk..............',
  '................kLGGGGggggggddk.............',
  '...............kGGGGggggggggdddk............',
  '..............kGGGGgggggggggddddk...........',
  '.............krrrrrrrrrrrrrrrrrrrk..........',
  '............kSRRRwwwwwrrrrwwwwwrDDk.........',
  '...........kSRRRwwiiiwwrrwwiiiwwrDDk........',
  '...........krrrrwwwwwwwrrwwwwwwwrDDk........',
  '....kkk....kSSSSSSSSSSSSSSSSSSSSSSSk....kkk.',
  '...kQSSk...kSSkkkSSSSSSSSSSSSSkkkSSk...kSSQk',
  '..kQSSssk..kSSkwkkSSSSSSSSSSSkkwkSSk..kssSSk',
  '.kSSsshhsk.kSSkskkSSSSShhSSSSSkskSSk.kshhSSk',
  '.kSsshhhskkkSSpppssssshhhhssssspppSSkkkshhSk',
  '..ksshhssskkSSpppSSSSSshhhSSSSSpppSSkksshhk.',
  '...kksssssskSSSSSSSSSSkkkkSSSSSSSSSSksssskk.',
  '.....ksssssskSSSSSSkwwwwwwwwkSSSSSSkssssk...',
  '......ksssssskSSSSkwwiiiiiiwwkSSSSkssssk....',
  '.......ksssssskSSSSkkkkkkkkkkSSSSkssssk.....',
  '........kssssssskSSSSSSSSSSSSSSksssssk......',
  '.........ksssshhhkSSSSSSSSSSSSkhhhssk.......',
  '..........kkkkkkkkkkkkkkkkkkkkkkkkkk........',
];

const ELF_HEAD_HIT = [
  '......................kkk...................',
  '.....................kYYok..................',
  '....................kYyyoOk.................',
  '....................kkoOokk.................',
  '...................kkLGGggkk................',
  '..................kLLGGGggggk...............',
  '.................kLLGGGGgggggk..............',
  '................kLGGGGggggggddk.............',
  '...............kGGGGggggggggdddk............',
  '..............kGGGGgggggggggddddk...........',
  '.............krrrrrrrrrrrrrrrrrrrk..........',
  '............kSRRRwwwwwrrrrwwwwwrDDk.........',
  '...........kSRRRwwiiiwwrrwwiiiwwrDDk........',
  '...........krrrrwwwwwwwrrwwwwwwwrDDk........',
  '....kkk....kSSSSSSSSSSSSSSSSSSSSSSSk....kkk.',
  '...kQSSk...kSkkkkSSSSSSSSSSSSSkkkkSk...kSSQk',
  '..kQSSssk..kSkwwwwkSSSSSSSSSSkwwwwkSk..kssSk',
  '.kSSsshhsk.kSkwkwkSSSSShhSSSSSkwkwkSk.kshhSk',
  '.kSsshhhskkkSSpppssssshhhhssssspppSSkkkshhSk',
  '..ksshhssskkSSpppSSSSSshhhSSSSSpppSSkksshhk.',
  '...kksssssskSSSSSSSSSSkkkkSSSSSSSSSSksssskk.',
  '.....ksssssskSSSSSkkrrrrrrrrkkSSSSkssssk....',
  '......ksssssskSSSkrrDDDDDDDDrrkSSkssssk.....',
  '.......ksssssskSSSkkkkkkkkkkkkSSkssssk......',
  '........kssssssskSSSSSSSSSSSSSSksssssk......',
  '.........ksssshhhkSSSSSSSSSSSSkhhhssk.......',
  '..........kkkkkkkkkkkkkkkkkkkkkkkkkk........',
];

const ELF_HEAD_STUN = [
  '...................kkLGGggkk................',
  '..................kLLGGGggggk...............',
  '.................kLLGGGGgggggk..............',
  '................kLGGGGggggggddk.............',
  '...............kGGGGggggggggdddk............',
  '..............kGGGGgggggggggddddk...........',
  '.............krrrrrrrrrrrrrrrrrrrk..........',
  '............kSRRRwwwwwrrrrwwwwwrDDk.........',
  '...........kSRRRwwiiiwwrrwwiiiwwrDDk........',
  '....kkk....kSSSSSSSSSSSSSSSSSSSSSSSk....kkk.',
  '...kQSSk...kSSkkkSSSSSSSSSSSSSkkkSSk...kSSQk',
  '..kQSSssk..kSSkskkSSSSSSSSSSSkkskSSk..kssSSk',
  '.kSSsshhsk.kSSkkkSSSSSShhSSSSSkkkSSk.kshhSSk',
  '.kSsshhhskkkSSpppssssshhhhssssspppSSkkkshhSk',
  '..ksshhssskkSSpppSSSSSshhhSSSSSpppSSkksshhk.',
  '...kksssssskSSSSSSSSSSkkkkSSSSSSSSSSksssskk.',
  '.....ksssssskSSSSSkkrrrrrrrrkkSSSSkssssk....',
  '......ksssssskSSSkrrDDDDDDDDrrkSSkssssk.....',
  '.......ksssssskSSSkkkkkkkkkkkkSSkssssk......',
  '........kssssssskSSSSSSSSSSSSSSksssssk......',
  '..........kkkkkkkkkkkkkkkkkkkkkkkkkk........',
];

// 16-bit Elf Festive Tunic + Gold Buttons + Candy-Cane Tights + Curled Boots (40x41)
const ELF_TORSO_LEGS = [
  '..........kkkkkkkkkkkkkkkkkkkk..........',
  '........kkLLGGGGGGGGggggggggddkk........',
  '.......kLLGGGGGGGGggggggggggddddk.......',
  '......kLGGGGgJRRrgggggggrRRJgddddk......',
  '.....kLGGGGggRRRRgggggggRRRRgdddddk.....',
  '.....kGGGGgggDDDDggYyoggDDDDgdddddk.....',
  '.....kGGGGgggggggggOoOgggggggdddddk.....',
  '......kGGGgggggggggggggggggggddddk......',
  '......kGGGgggggggggYyogggggggddddk......',
  '.......kGGgggggggggOoOggggggddddk.......',
  '.......kGGggggggggggggggggggddddk.......',
  '........kGggkoooooooooooooookddk........',
  '........kGggkoYYYYYYYYYYYYookddk........',
  '........kGggkoOOOOooooOOOOookddk........',
  '........krrrrrrrrrrrrrrrrrrrrrrk........',
  '.......kJRRRRrrrrrrrrrrrrrrrrrDDk.......',
  '.......kRRRRrrrrrrrrrrrrrrrrrrDDk.......',
  '.......krrrrrrrrrrrrrrrrrrrrrrDDk.......',
  '.......krrrrrrrrrrrrrrrrrrrrrrDDk.......',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwk.......',
  '.......kiiiiiiiiiiiiiiiiiiiiiiiik.......',
  '.......krrrrrrrrrrk..krrrrrrrrrrk.......',
  '.......kJRRrrrrrDDk..kJRRrrrrrDDk.......',
  '.......kwwwwwwwwwk....kwwwwwwwwwk.......',
  '.......kiiiiiiiiik....kiiiiiiiiik.......',
  '.......krrrrrrrrrk....krrrrrrrrrk.......',
  '.......kJRRrrrrrDk....kJRRrrrrrDk.......',
  '.......kwwwwwwwwwk....kwwwwwwwwwk.......',
  '.......kiiiiiiiiik....kiiiiiiiiik.......',
  '.......krrrrrrrrrk....krrrrrrrrrk.......',
  '.......kJRRrrrrrDk....kJRRrrrrrDk.......',
  '.......kwwwwwwwwwk....kwwwwwwwwwk.......',
  '.......kiiiiiiiiik....kiiiiiiiiik.......',
  '.......krrrrrrrrrk....krrrrrrrrrk.......',
  '.......kwwwwwwwwwk....kwwwwwwwwwk.......',
  '......kLGGgggggggk....kgggggggdddk......',
  '......kGGggggggggk....kgggggggdddk......',
  '.....kYYyggggggggk....kgggggggyYYok.....',
  '....kYoOgggggggggk....kgggggggoOoOdk....',
  '....kkoOggdddddddk....kdddddddooOokk....',
  '.....kkkkkkkkkkkkk....kkkkkkkkkkkkk.....',
];

const ELF_DOWN = [
  '........kkkkkkkk..............................................',
  '......kkLLGGGGggkk............................................',
  '.....krrrrrrwwwwrrkk........kkkkkkkkkk........................',
  '....kSSSSSSSSSSSSSSk.....kkkLLGGGGGGGGkkk.....................',
  '....kSSkkSSkkSSSSSSk...kkLGGGGgggkoooookdk....................',
  '.....kSShhppSSSSSSk...kGGGGgggggkoYYYYookrrrrrrrrrrrrk........',
  '.....kSSSSSSSSSSSk....krrrrrrrrrkoOOOOookwwwwwwwwrrrrk........',
  '......kkkkkkkkkkk.....kJRRrrrrrrrrrrrrrrrrkwwwwwwrrrrk........',
  '.............kJRRRRrrrrkrrrrrrrrrkwwwwwwwwkGGGGGGggggk........',
  '............kRRRRrrrrrrkwwwwwwwwwkGGGGGGGGkyyokddddddk........',
  '.............kwwwwwwwwk.kkkkkkkkkkoOkkkkkk.kkkkkkkkkkk........',
  '..............kkkkkkkk........................................',
];

const ELF_PORTRAIT = [
  '.....................kkk....................',
  '....................kYYok...................',
  '...................kYyyoOk..................',
  '..................kkLGGggkk.................',
  '.................kLLGGGggggk................',
  '................kLGGGGggggddk...............',
  '...............kGGGGggggggdddk..............',
  '..............krrrrrrrrrrrrrrrk.............',
  '.............kSRRRwwwwwrwwwwwDDk............',
  '............kSRRRwwiiiwwwiiiwwDDk...........',
  '....kkk.....kSSSSSSSSSSSSSSSSSSSk.....kkk...',
  '...kQSSk....kSSkkkSSSSSSSSSkkkSSk....kSSQk..',
  '..kQSSssk...kSSkwkkSSSSSSSkkwkSSk...kssSSk..',
  '..kSSsshhsk.kSSkskkSSShhSSSkskSSk..kshhSSk..',
  '...kSShhhskkkSSpppssshhhhssspppSSkkkshhhk...',
  '....ksshhssskSSpppSSShhhhSSSpppSSksshhkk....',
  '.....kkssssskSSSSSSSkkkkkkSSSSSSkssskk......',
  '.......kssssskSSSSkwwwwwwwwkSSSSksssk.......',
  '........kssssskSSSSkkkkkkkkSSSSksssk........',
  '.........kssssssSSSSSSSSSSSSSSssssk.........',
  '.........kLGGggkJRRrgggggrRRJkgdddk.........',
  '........kLLGGGGgkRRrgggggrRRkgdddddk........',
  '.......kLGGGGggggggkYyoggkgggggdddddk.......',
  '.......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.......',
];

// ============================================================================
// 2. RODOLFO EL RENO (16-Bit Remodel — Heavyweight Sleigh Charger, 104x110)
// ============================================================================
const REINDEER_PAL: PaletteMap = {
  k: NES.INK,
  A: NES.ANTLER_HI,
  a: NES.ANTLER_LIGHT,
  m: NES.ANTLER_MID,
  M: NES.ANTLER_DARK,
  T: NES.FUR_TAN_HI,
  t: NES.FUR_TAN,
  c: NES.FUR_TAN_SHADE,
  b: NES.FUR_LIGHT,
  B: NES.FUR_BROWN,
  d: NES.FUR_DARK,
  S: NES.RED_SPEC,
  R: NES.RED_BRIGHT,
  r: NES.RED_MAIN,
  D: NES.RED_DARK,
  X: NES.RED_DEEP,
  w: NES.ICE_WHITE,
  i: NES.ICE_BLUE,
  Y: NES.YELLOW_SPEC,
  y: NES.YELLOW_BRIGHT,
  o: NES.YELLOW_GOLD,
  O: NES.BROWN_GOLD,
};

// 16-bit Branching Antlers + Snout + Glowing Red Nose (52x27)
const REINDEER_HEAD_IDLE = [
  '..kk........kk........................kk........kk..',
  '.kAamk.....kmak......................kAamk.....kmak.',
  '..kAamk...kmak........................kAamk...kmak..',
  '...kAamk.kmak..........................kAamk.kmak...',
  '....kAamkmak............................kAamkmak....',
  '....kAAammk...kkkkkkkkkkkkkkkkkkkkkkkk...kAAammk....',
  '.....kAAamkkbbbbbBBBBBBBBBBBBBBBBbbbbbkk.kAAamk.....',
  '......kAAmkkbbbbbbbbbbbbbbbbbbbbbbbbbbkkkmAAmk......',
  '.......kmmkbbbbbbbkkkkkbbbbbbkkkkkbbbbbbkmmmk.......',
  '.......kbbkbbbbbkkwwkkkbbbbbbkkkwwkkbbbbkbbk........',
  '........kkbbbbbbkwkbbbbbbbbbbbbbbkwkbbbbkk..........',
  '........kbbbbbbbkkkbbbbbbbbbbbbbbkkkbbbbbk..........',
  '.......kbbBBBBbbbbbbTTTTTTTTTTTTbbbbbbBBBBk.........',
  '......kbbBBBBbbbbbTTTTTTTTTTTTTTTTbbbbbBBBBk........',
  '.......kBBBBbbbbbTTTTTTSSSSSSSTTTTTbbbbbBBBk........',
  '........kBBBBbbbTTTTTTSSRRRRRRSSTTTTbbbBBBk.........',
  '.........kBBBbbbTTTTTTSRRRRrrrrSTTTTbbbBBk..........',
  '.........kBBBbbbTTTTTTTRRrrrrDDTTTTTbbbBBk..........',
  '..........kBBbbbbTTTTTTTDDDDDDTTTTTbbbbBk...........',
  '..........kBBbbbtTTTTTTTTTTTTTTTTTTtbbBBk...........',
  '...........kBbbtTTkkkkkkkkkkkkkkkkTTtbbk............',
  '...........kBbbtTTkwwwwwwwwwwwwwwkTTtbbk............',
  '............kbbtTTkiiiiiiiiiiiiiikTTtbk.............',
  '.............kctTTkkkkkkkkkkkkkkkkTTtck.............',
  '..............kctTTTTTTTTTTTTTTTTTTtck..............',
  '...............kkcccccccccccccccccckk...............',
  '.................kkkkkkkkkkkkkkkkkk.................',
];

const REINDEER_HEAD_HIT = [
  '..kk........kk........................kk........kk..',
  '.kAamk.....kmak......................kAamk.....kmak.',
  '..kAamk...kmak........................kAamk...kmak..',
  '...kAamk.kmak..........................kAamk.kmak...',
  '....kAamkmak............................kAamkmak....',
  '....kAAammk...kkkkkkkkkkkkkkkkkkkkkkkk...kAAammk....',
  '.....kAAamkkbbbbbBBBBBBBBBBBBBBBBbbbbbkk.kAAamk.....',
  '......kAAmkkbbbbbbbbbbbbbbbbbbbbbbbbbbkkkmAAmk......',
  '.......kmmkbbbbbbkkkkkbbbbbbbbkkkkkbbbbbkmAAmk......',
  '.......kbbkbbbbbkkwwwwkbbbbbbkwwwwkkbbbbkbbk........',
  '........kkbbbbbbkkwkwkkbbbbbbkkwkwkkbbbbkk..........',
  '........kbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbk..........',
  '.......kbbBBBBbbbbbbTTTTTTTTTTTTbbbbbbBBBBk.........',
  '......kbbBBBBbbbbbTTTTTTTTTTTTTTTTbbbbbBBBBk........',
  '.......kBBBBbbbbbTTTTTTSSSSSSSTTTTTbbbbbBBBk........',
  '........kBBBBbbbTTTTTTSSRRRRRRSSTTTTbbbBBBk.........',
  '.........kBBBbbbTTTTTTSRRRRrrrrSTTTTbbbBBk..........',
  '.........kBBBbbbTTTTTTTDDDDDDDDTTTTTbbbBBk..........',
  '..........kBBbbbtTTTTTTTTTTTTTTTTTTtbbBBk...........',
  '...........kBbbtTTkkkkkkkkkkkkkkkkTTtbbk............',
  '...........kBbbtTTkrrrrrrrrrrrrrrkTTtbbk............',
  '............kbbtTTkkkkkkkkkkkkkkkkTTtbk.............',
  '.............kctTTTTTTTTTTTTTTTTTTTTtck.............',
  '..............kkccccccccccccccccccckk...............',
  '................kkkkkkkkkkkkkkkkkkk.................',
];

// 16-bit Towering Muscular Reindeer Chest + Sleigh-Bell Belt + Hoof Boots (46x44)
const REINDEER_TORSO_LEGS = [
  '........kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk........',
  '......kkbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbkk......',
  '....kkbbbbBBBBbbbbTTTTTTTTTTbbbbBBBBbbbbkk....',
  '...kbbbBBBBBBbbbTTTTTTTTTTTTTTbbbBBBBBBbbbk...',
  '..kbbbBBBBBBbbbTTTTTccTTccTTTTTbbbBBBBBBbbbk..',
  '.kbbbBBBBBBbbbTTTTTTcTTTTcTTTTTTbbbBBBBBBbbbk.',
  '.kbbBBBBBBbbbbTTTTTTcTTTTcTTTTTTbbbbBBBBBBbbk.',
  '..kBBBBBBBbbbbTTTTTTTccccTTTTTTTbbbbBBBBBBBk..',
  '..kBBBBBBBbbbbTTTTTTTcTTcTTTTTTTbbbbBBBBBBBk..',
  '...kBBBBBBbbbbbTTTTTTccccTTTTTTbbbbbBBBBBBk...',
  '...kBBBBBBbbbbbTTTTTTcTTcTTTTTTbbbbbBBBBBBk...',
  '....kBBBBBBbbbbbTTTTTccccTTTTTbbbbbBBBBBBk....',
  '....kBBBBBBbbbbbbTTTTTTTTTTTTbbbbbbBBBBBBk....',
  '.....kBBBBBbbbbbbbTTTTTTTTTTbbbbbbbBBBBBk.....',
  '.....kkoooooooooooooooooooooooooooooooook.....',
  '....koYYYYYYoooooooYYYYYYYYoooooooYYYYYYok....',
  '....koOOOOOOooooooOOOOOOOOOOooooooOOOOOOok....',
  '.....kkoooooooooooooooooooooooooooooooook.....',
  '.....krrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrk.....',
  '.....kSSRRRRRRRRrrrrrrrrrrrrrrrrrrrrrrDDk.....',
  '.....kSRRRRRrrrrrrrrrrrrrrrrrrrrrrrrrrDDk.....',
  '.....krrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrDDk.....',
  '.....krrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrDDk.....',
  '.....kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.....',
  '.....kiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiik.....',
  '.....krrrrrrrrrrrrrrk....krrrrrrrrrrrrrrk.....',
  '.....kDDDDDDDDDDDDDDk....kDDDDDDDDDDDDDDk.....',
  '......kkkkkkkkkkkkkk......kkkkkkkkkkkkkk......',
  '......kbbbbbbBBBBBBk......kBBBBBBbbbbbbk......',
  '......kbbbbbbBBBBBBk......kBBBBBBbbbbbbk......',
  '......kbbbbbbBBBBBBk......kBBBBBBbbbbbbk......',
  '......kbbbbbbBBBBBBk......kBBBBBBbbbbbbk......',
  '......kbbbbbbBBBBBBk......kBBBBBBbbbbbbk......',
  '......kbbbbbbBBBBBBk......kBBBBBBbbbbbbk......',
  '......kBBBBBBdddddk........kdddddBBBBBBk......',
  '......kBBBBBBdddddk........kdddddBBBBBBk......',
  '......kBBBBBBdddddk........kdddddBBBBBBk......',
  '......kwwwwwwwwwwwk........kwwwwwwwwwwwk......',
  '......kiiiiiiiiiiik........kiiiiiiiiiiik......',
  '.....kddddddddddddk........kddddddddddddk.....',
  '.....kdddddBddddddk........kddddddBdddddk.....',
  '.....kddddddddddddk........kddddddddddddk.....',
  '.....kddddddddddddk........kddddddddddddk.....',
  '.....kkkkkkkkkkkkkk........kkkkkkkkkkkkkk.....',
];

const REINDEER_DOWN = [
  '...kk....kk........................................................',
  '..kAamkkAmak........kkkkkkkkkkkkkkk................................',
  '...kAAamAAk.......kkbbbbbbbbbbbbbbbkk..............................',
  '....kAAamk.......kbbbTTTTTTTTTTTTTTbbbk............................',
  '.....kbbbbbbbbbbbbbbTTTSSRRRRRSSTTTTbbbbkrrrrrrrrrrrrk.............',
  '.....kbbbkkbbbkkbbbbTTTSRRRRrrrSTTTTbTTTkSSRRRRRRRRrrk.............',
  '......kbbbbbbbbbbbbbTTTDDDDDDDDTTTTTkoYYokwwwwwwwwwwwk.............',
  '.......kkkkkkkkkkkkkkkkkbbbbbbbbbbbbkoOOokrrrrrrrrrrk..............',
  '.................kSSRRRRrrrrrrrrrrrrrrrddkddddddddddk..............',
  '................kSRRRRRrrrrrrrrrrrrrdddddkddddddddddk..............',
  '.................kwwwwwwwwwwwwwwwwwwwwwwk.kkkkkkkkkkk..............',
  '..................kkkkkkkkkkkkkkkkkkkkkk...........................',
];

const REINDEER_PORTRAIT = [
  '..kk.......kk............kk.......kk..',
  '.kAamk....kmak..........kAamk....kmak.',
  '..kAamk..kmak............kAamk..kmak..',
  '...kAAmmAAk...............kAAmmAAk....',
  '....kAAamk..kkkkkkkkkkkkkk..kAAamk....',
  '.....kAAmkkbbbbbBBBBBBbbbbbkkAAmk.....',
  '......kmmkbbbbbbbbbbbbbbbbbbkmmk......',
  '......kbbkbbbbkkkkbbkkkkbbbbkbbk......',
  '.......kkbbbbkwwkkbbkkwwkbbbbkk.......',
  '.......kbbbbbkkkkkkkkkkkkbbbbbk.......',
  '.......kbBBbbbbTTTTTTTTTbbbbBBk.......',
  '......kbBBbbbbTTTTTTTTTTTbbbbBBk......',
  '......kbBBbbbTTTSSRRRRSSTTTbbbBBk.....',
  '.......kBBbbbTTTSRRRRrrSTTTbbbBk......',
  '.......kBBbbbTTTTDDDDDDTTTTbbbBk......',
  '........kBbbbtTTTTTTTTTTTTtbbBk.......',
  '........kBbbbtTkwwwwwwwwkTtbbBk.......',
  '.........kbbbtTkkkkkkkkkkTtbbbk.......',
  '.........kkcctTTTTTTTTTTTTtcckk.......',
  '.......kkbbbbbbbbTTTTTTbbbbbbbbkk.....',
  '.....kkbbbBBBBbbbTTTTTTbbbBBBBbbbkk...',
  '....kbbbbBBBBbbbbkoYYokbbbbBBBBbbbbk..',
  '....kBBBBBBBBbbbbkoOOokbbbbBBBBBBBBk..',
  '....kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
];

// ============================================================================
// 3. PAPÁ NOEL (16-Bit Remodel — North Pole World Champion, 112x118)
// ============================================================================
const SANTA_PAL: PaletteMap = {
  k: NES.INK,
  w: NES.ICE_WHITE,
  i: NES.ICE_BLUE,
  I: NES.ICE_SHADOW,
  B: NES.ICE_DEEP,
  Q: NES.SKIN_SPEC,
  S: NES.SKIN_LIGHT,
  s: NES.SKIN_BASE,
  h: NES.SKIN_SHADE,
  z: NES.SKIN_DEEP,
  p: NES.CHEEK_ROSY,
  J: NES.RED_SPEC,
  R: NES.RED_BRIGHT,
  r: NES.RED_MAIN,
  D: NES.RED_DARK,
  X: NES.RED_DEEP,
  Y: NES.YELLOW_SPEC,
  y: NES.YELLOW_BRIGHT,
  o: NES.YELLOW_GOLD,
  O: NES.BROWN_GOLD,
  l: NES.GRAY_LIGHT,
  m: NES.GRAY_MID,
  n: NES.GRAY_DARK,
  d: NES.STEEL_DARK,
};

// 16-bit Towering Santa Head + Plush Hat + Stern Brows + Sculpted Beard (48x30)
const SANTA_HEAD_IDLE = [
  '..................kkkkkkkkkk....................',
  '.................kwwwwwwwwwwk...................',
  '................kwwiiiiiiiiwwk..................',
  '...............kwwiiIIIIIIIIiwk.................',
  '..............kkkrrrrrrrrrrrrrkk................',
  '............kkJSSRRRRRRRRRRRRrrrkk..............',
  '..........kkJSRRRRRrrrrrrrrrrrrrDDkk............',
  '.........kSSRRRRrrrrrrrrrrrrrrrrrDDDk...........',
  '........kRRRRrrrrrrrrrrrrrrrrrrrrrDDDk..........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '......kwwwwiiiiiiiiiiiiiiiiiiiiiiiiwwwwk........',
  '......kwwIIIIIIIIIIIIIIIIIIIIIIIIIIIIwwk........',
  '.......kSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSk.........',
  '.......kSSwwwwwwkkkSSSSSSSSkkkwwwwwwSSk.........',
  '.......kSSwwiiiikwkSSSSSSSSkwkiiiiwwSSk.........',
  '.......kSSSkkkkkkskSSSSSSSSkskkkkkkSSSk.........',
  '.......kSSSSpppppsshhhhhhhhsspppppSSSSk.........',
  '......kSSppwwwwwwwwkkkkkkkkwwwwwwwwppSSk........',
  '.....kSSwwwwwiiiiiiiiwwwwiiiiiiiiwwwwwSSk.......',
  '.....kwwwwwwwwwwwwwwkJRRrkwwwwwwwwwwwwwwk.......',
  '.....kwwwwwwwwwwiiiikrrrrkiiiiwwwwwwwwwwk.......',
  '......kwwwwwwwwwwwwwwkkkkwwwwwwwwwwwwwwk........',
  '......kwwwiiiiiiiiiiwwwwwwiiiiiiiiiiwwwk........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '.......kwwwiiiiiiiiiiiiiiiiiiiiiiiiwwwk.........',
  '........kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk..........',
  '.........kwwIIIIIIIIIIIIIIIIIIIIIIwwk...........',
  '..........kwwIIIIIIIIIIIIIIIIIIIIwwk............',
  '...........kkwwBBBBBBBBBBBBBBBBwwkk.............',
  '.............kkkkkkkkkkkkkkkkkkkk...............',
];

const SANTA_HEAD_FLASH = [
  '..................kkkkkkkkkk....................',
  '.................kwwwwwwwwwwk...................',
  '................kwwiiiiiiiiwwk..................',
  '...............kwwiiIIIIIIIIiwk.................',
  '..............kkkrrrrrrrrrrrrrkk................',
  '............kkJSSRRRRRRRRRRRRrrrkk..............',
  '..........kkJSRRRRRrrrrrrrrrrrrrDDkk............',
  '.........kSSRRRRrrrrrrrrrrrrrrrrrDDDk...........',
  '........kRRRRrrrrrrrrrrrrrrrrrrrrrDDDk..........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '......kwwwwiiiiiiiiiiiiiiiiiiiiiiiiwwwwk........',
  '......kwwIIIIIIIIIIIIIIIIIIIIIIIIIIIIwwk........',
  '.......kSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSk.........',
  '.......kSSYYYYYYkkkSSSSSSSSkkkYYYYYYSSk.........',
  '.......kSSYYyyyykykSSSSSSSSkykyyyyYYSSk.........',
  '.......kSSSkkkkkkskSSSSSSSSkskkkkkkSSSk.........',
  '.......kSSSSpppppsshhhhhhhhsspppppSSSSk.........',
  '......kSSppwwwwwwwwkkkkkkkkwwwwwwwwppSSk........',
  '.....kSSwwwwwiiiiiiiiwwwwiiiiiiiiwwwwwSSk.......',
  '.....kwwwwwwwwwwwwwwkYyyykwwwwwwwwwwwwwwk.......',
  '.....kwwwwwwwwwwiiiikooooikiiiwwwwwwwwwwk.......',
  '......kwwwwwwwwwwwwwwkkkkwwwwwwwwwwwwwwk........',
  '......kwwwiiiiiiiiiiwwwwwwiiiiiiiiiiwwwk........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '.......kwwwiiiiiiiiiiiiiiiiiiiiiiiiwwwk.........',
  '........kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk..........',
  '.........kwwIIIIIIIIIIIIIIIIIIIIIIwwk...........',
  '..........kwwIIIIIIIIIIIIIIIIIIIIwwk............',
  '...........kkwwBBBBBBBBBBBBBBBBwwkk.............',
  '.............kkkkkkkkkkkkkkkkkkkk...............',
];

const SANTA_HEAD_HIT = [
  '..................kkkkkkkkkk....................',
  '.................kwwwwwwwwwwk...................',
  '................kwwiiiiiiiiwwk..................',
  '...............kwwiiIIIIIIIIiwk.................',
  '..............kkkrrrrrrrrrrrrrkk................',
  '............kkJSSRRRRRRRRRRRRrrrkk..............',
  '..........kkJSRRRRRrrrrrrrrrrrrrDDkk............',
  '.........kSSRRRRrrrrrrrrrrrrrrrrrDDDk...........',
  '........kRRRRrrrrrrrrrrrrrrrrrrrrrDDDk..........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '......kwwwwiiiiiiiiiiiiiiiiiiiiiiiiwwwwk........',
  '......kwwIIIIIIIIIIIIIIIIIIIIIIIIIIIIwwk........',
  '.......kSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSk.........',
  '.......kSSkkkkkkSSSSSSSSSSSSSSkkkkkkSSk.........',
  '.......kSSkwwwwkSSSSSSSSSSSSSSkwwwwkSSk.........',
  '.......kSSSkwkwkSSSSSSSSSSSSSSkwkwkSSSk.........',
  '.......kSSSSppppssshhhhhhhhsssppppSSSSk.........',
  '......kSSppwwwwwwwwkkkkkkkkwwwwwwwwppSSk........',
  '.....kSSwwwwwiiiiiiiiwwwwiiiiiiiiwwwwwSSk.......',
  '.....kwwwwwwwwwwwwwwkrrrrrkwwwwwwwwwwwwwk.......',
  '.....kwwwwwwwwwwiiiikDDDDDkiiiwwwwwwwwwwk.......',
  '......kwwwwwwwwwwwwwwkkkkkwwwwwwwwwwwwwk........',
  '......kwwwiiiiiiiiiiwwwwwwiiiiiiiiiiwwwk........',
  '.......kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.........',
  '.......kwwwiiiiiiiiiiiiiiiiiiiiiiiiwwwk.........',
  '........kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk..........',
  '.........kwwIIIIIIIIIIIIIIIIIIIIIIwwk...........',
  '..........kwwIIIIIIIIIIIIIIIIIIIIwwk............',
  '...........kkwwBBBBBBBBBBBBBBBBwwkk.............',
  '.............kkkkkkkkkkkkkkkkkkkk...............',
];

// 16-bit Broad-Shouldered Champion Santa Torso, Velvet Coat, Gold-Buckled Belt & Heavy Boots (52x42)
const SANTA_TORSO_LEGS = [
  '.......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.......',
  '.....kkJSSRRRRRRRRrrrrrrwwwwwwrrrrrrDDDDDDDDDkk.....',
  '....kJSSRRRRRRRRrrrrrrrwwwwwwwwrrrrrrrDDDDDDDDDk....',
  '...kSSRRRRRRRRrrrrrrrrwwiiiiiiwwrrrrrrrrDDDDDDDDk...',
  '..kSSRRRRRRRrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrDDDDDDDk..',
  '.kSRRRRRRRrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrrDDDDDDDk.',
  '.kRRRRRRrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrrrDDDDDDk.',
  '..kRRRRRrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrrrDDDDDk..',
  '..kRRRRRrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrrrDDDDDk..',
  '...kRRRRrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrrDDDDDk...',
  '...kRRRRrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrrDDDDDk...',
  '....kRRRrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrDDDDDk....',
  '....krrrrrrrrrrrrrrrrrwwiiiiiiwwrrrrrrrrrrDDDDDk....',
  '.....kddddddddddddkkkkkoooooooookkkkkdddddddddk.....',
  '.....kddddddddddddkYYYYYYYYYYYYYYYYYkdddddddddk.....',
  '.....kdddlllllddddkYYkOOOOOOOOOOOkYYkddddlllllk.....',
  '.....kddddddddddddkYYkOsssssssssOkYYkdddddddddk.....',
  '.....kddddddddddddkYYYYYYYYYYYYYYYYYkdddddddddk.....',
  '.....kddddddddddddkkkkkoooooooookkkkkdddddddddk.....',
  '.....kwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwk.....',
  '.....kiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiik.....',
  '.....kIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIk.....',
  '.....krrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrDk.....',
  '.....kJSSRRRRrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrDDk.....',
  '.....kSRRRRRRrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrDDk.....',
  '.....krrrrrrrrrrrrrrrrrrrrk..krrrrrrrrrrrrrrDDk.....',
  '.....krrrrrrrrrrrrrrrrrrrk....krrrrrrrrrrrrrDDk.....',
  '.....kDDDDDDDDDDDDDDDDDDk......kDDDDDDDDDDDDDDk.....',
  '......kkkkkkkkkkkkkkkkkk........kkkkkkkkkkkkkk......',
  '.......kSSSSSSSShhhhhhk..........khhhhhhSSSSSk......',
  '.......kSSSSSSShhhhhhhk..........khhhhhhhSSSSk......',
  '.......kssssssshhhhhhhk..........khhhhhhhssssk......',
  '.......kssssssshhhhhhhk..........khhhhhhhssssk......',
  '.......kwwwwwwwwwwwwwwk..........kwwwwwwwwwwwk......',
  '.......kiiiiiiiiiiiiiik..........kiiiiiiiiiiik......',
  '.......kIIIIIIIIIIIIIIk..........kIIIIIIIIIIIk......',
  '......kdddddllllldddddk..........kdddddlllldddk.....',
  '......kdddddddddddddddk..........kddddddddddddk.....',
  '......kdddddddddddddddk..........kddddddddddddk.....',
  '......knnnnnnnnnnnnnnnk..........knnnnnnnnnnnnk.....',
  '......knnnnnnnnnnnnnnnk..........knnnnnnnnnnnnk.....',
  '......kkkkkkkkkkkkkkkkk..........kkkkkkkkkkkkkk.....',
];

const SANTA_DOWN = [
  '.......kkkkkkk....................................................',
  '......kwwwwwwwk.............kkkkkkkkkkkkkkkk......................',
  '......kRRRRrrrrkk........kkkJSSRRRRRRRRrrrrrkkk...................',
  '.....kSRRRRrrrrrrk.....kkSSRRRRrrrrrrrrrrrrrrrDDk.................',
  '.....kwwwwwwwwwwwwk...kRRRRRwwwwwrrrrrrrrrrrrrDDDk................',
  '.....kSSkkSSkkSSSSk...kRRRRRwwwwwkddkoyyyyyokrrrrrrrrrrrk.........',
  '.....kSSwwwwwwwwSSk...kRRRRRwwwwwkddkoyOOOoykwwwwwwwwwwwk.........',
  '......kwwwwwwwwwwk.....kwwwwwwwwwwwwwwwwwwwwkrrrrrrrrrrk..........',
  '.......kwwiiiiwwk.......krrrrrrrrrrrrrrDDDDDkddddddddddk..........',
  '........kkkkkkkk.........kkkkkkkkkkkkkkkkkkk.kkkkkkkkkkk..........',
];

const SANTA_PORTRAIT = [
  '..................kkkkkkkkkk....................',
  '.................kwwwwwwwwwwk...................',
  '................kwwiiiiiiiiwwk..................',
  '..............kkkrrrrrrrrrrrrrkk................',
  '............kkJSSRRRRRRRRRRRRrrrkk..............',
  '..........kkJSRRRRRrrrrrrrrrrrrrDDkk............',
  '.........kSSRRRRrrrrrrrrrrrrrrrrrDDDk...........',
  '........kwwwwwwwwwwwwwwwwwwwwwwwwwwwwk..........',
  '.......kwwiiiiiiiiiiiiiiiiiiiiiiiiiiwwk.........',
  '.......kSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSk.........',
  '.......kSSwwwwwwkkkSSSSSSSSkkkwwwwwwSSk.........',
  '.......kSSwwiiiikwkSSSSSSSSkwkiiiiwwSSk.........',
  '.......kSSSkkkkkkskSSSSSSSSkskkkkkkSSSk.........',
  '.......kSSSSpppppsshhhhhhhhsspppppSSSSk.........',
  '......kSSppwwwwwwwwkkkkkkkkwwwwwwwwppSSk........',
  '.....kSSwwwwwiiiiiiiiwwwwiiiiiiiiwwwwwSSk.......',
  '.....kwwwwwwwwwwwwwwkJRRrkwwwwwwwwwwwwwwk.......',
  '......kwwwwwwwwwwiiiikrrrkiiiiwwwwwwwwwk........',
  '.......kwwwwwwwwwwwwwwkkkwwwwwwwwwwwwwk.........',
  '........kwwwiiiiiiiiiiiiiiiiiiiiiiwwwk..........',
  '.......kkwwwwwwwwwwwwwwwwwwwwwwwwwwwwkk.........',
  '....kkkJSSRRRRrrrrrrwwwwwwrrrrrrDDDDDDDkkk......',
  '...kJSSRRRRrrrrrrrrrwwwwwwrrrrrrrrrDDDDDDDk.....',
  '..kSRRRRrrrrrrrrrrrrwwwwwwrrrrrrrrrrrDDDDDDk....',
  '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk....',
];

// ============================================================================
// Unified 16-Bit Boss Sprite Compositor (flush boots & bent boxing arms!)
// ============================================================================
export function getBossSprite(
  bossId: BossId,
  state: BossState,
  attackSide: Side,
  animTick: number,
  options?: {
    flashWhite?: boolean;
    flashGold?: boolean;
    flashCrimson?: boolean;
    noseBright?: boolean;
  }
): HTMLCanvasElement {
  const bob = Math.floor(animTick / 14) % 2;
  const flashKey = options?.flashCrimson
    ? 'fc'
    : options?.flashWhite
      ? 'fw'
      : options?.flashGold
        ? 'fg'
        : 'n';
  const noseKey = options?.noseBright ? 'nb' : 'nn';
  const key = `boss16_v3_${bossId}_${state}_${attackSide}_${bob}_${flashKey}_${noseKey}`;

  if (state === 'knocked_down' || state === 'ko_down') {
    return getCachedComposedSprite(
      key,
      74,
      24,
      (ctx) => {
        if (bossId === 'elf') stampGrid(ctx, ELF_DOWN, ELF_PAL, 6, 4);
        else if (bossId === 'reindeer') stampGrid(ctx, REINDEER_DOWN, REINDEER_PAL, 4, 4);
        else stampGrid(ctx, SANTA_DOWN, SANTA_PAL, 4, 4);
      },
      { outline: true, outlineColor: NES.INK }
    );
  }

  const pal =
    bossId === 'elf'
      ? ELF_PAL
      : bossId === 'reindeer'
        ? {
            ...REINDEER_PAL,
            S: options?.noseBright ? NES.YELLOW_SPEC : NES.RED_SPEC,
            R: options?.noseBright ? NES.YELLOW_BRIGHT : NES.RED_BRIGHT,
            r: options?.noseBright ? NES.WHITE : NES.RED_MAIN,
          }
        : SANTA_PAL;

  // Flush dimensions:
  // Elf:      ty=55 (+41=96) in h=98  | headY=30 (+27=57)
  // Reindeer: ty=64 (+44=108) in h=110 | headY=40 (+27=67)
  // Santa:    ty=74 (+42=116) in h=118 | headY=48 (+30=78)
  const w = bossId === 'elf' ? 90 : bossId === 'reindeer' ? 104 : 112;
  const h = bossId === 'elf' ? 98 : bossId === 'reindeer' ? 110 : 118;

  const finalizeOpts = {
    outline: true,
    outlineColor: options?.flashCrimson ? NES.YELLOW_BRIGHT : NES.INK,
    flashWhite: options?.flashWhite,
    flashGold: options?.flashGold,
    flashCrimson: options?.flashCrimson,
  };

  return getCachedComposedSprite(
    key,
    w,
    h,
    (ctx) => {
      const cx = Math.floor(w / 2);

      let headXOffset = 0;
      let headYOffset = bob;
      let torsoYOffset = bob;
      let torsoXOffset = 0;

      const baseTorsoY = bossId === 'elf' ? 55 : bossId === 'reindeer' ? 64 : 74;
      const baseHeadY = bossId === 'elf' ? 30 : bossId === 'reindeer' ? 40 : 48;
      const shoulderOffsetY = 6;
      const shoulderSpread = bossId === 'santa' ? 19 : bossId === 'reindeer' ? 16 : 13;

      const baseGloveY = baseTorsoY - 12;

      let leftGlovePos = {
        x: cx - 35,
        y: baseGloveY + bob,
        kind: 'small' as 'small' | 'windup' | 'strike',
      };
      let rightGlovePos = {
        x: cx + 17,
        y: baseGloveY + bob,
        kind: 'small' as 'small' | 'windup' | 'strike',
      };
      let leftElbow = { x: cx - shoulderSpread - 13, y: baseTorsoY + 14 + bob };
      let rightElbow = { x: cx + shoulderSpread + 13, y: baseTorsoY + 14 + bob };

      if (state === 'guard_high') {
        leftGlovePos = { x: cx - 22, y: baseGloveY - 10 + bob, kind: 'small' };
        rightGlovePos = { x: cx + 4, y: baseGloveY - 10 + bob, kind: 'small' };
        leftElbow = { x: cx - shoulderSpread - 11, y: baseTorsoY + 11 + bob };
        rightElbow = { x: cx + shoulderSpread + 11, y: baseTorsoY + 11 + bob };
      } else if (state === 'guard_low') {
        leftGlovePos = { x: cx - 21, y: baseGloveY + 14 + bob, kind: 'small' };
        rightGlovePos = { x: cx + 3, y: baseGloveY + 14 + bob, kind: 'small' };
        leftElbow = { x: cx - shoulderSpread - 11, y: baseTorsoY + 17 + bob };
        rightElbow = { x: cx + shoulderSpread + 11, y: baseTorsoY + 17 + bob };
      } else if (state === 'taunt') {
        headYOffset -= 1;
        leftGlovePos = { x: cx - 38, y: baseGloveY - 6 + bob, kind: 'small' };
        rightGlovePos = { x: cx + 20, y: baseGloveY - 6 + bob, kind: 'small' };
        leftElbow = { x: cx - shoulderSpread - 14, y: baseTorsoY + 12 + bob };
        rightElbow = { x: cx + shoulderSpread + 14, y: baseTorsoY + 12 + bob };
      } else if (state === 'windup') {
        if (attackSide === 'left') {
          torsoXOffset = -3;
          headXOffset = -3;
          leftGlovePos = { x: cx - 44, y: baseGloveY - 4, kind: 'windup' };
          leftElbow = { x: cx - shoulderSpread - 18, y: baseTorsoY + 12 };
          rightGlovePos = { x: cx + 14, y: baseGloveY + 4, kind: 'small' };
          rightElbow = { x: cx + shoulderSpread + 12, y: baseTorsoY + 14 };
        } else {
          torsoXOffset = 3;
          headXOffset = 3;
          rightGlovePos = { x: cx + 22, y: baseGloveY - 4, kind: 'windup' };
          rightElbow = { x: cx + shoulderSpread + 18, y: baseTorsoY + 12 };
          leftGlovePos = { x: cx - 32, y: baseGloveY + 4, kind: 'small' };
          leftElbow = { x: cx - shoulderSpread - 12, y: baseTorsoY + 14 };
        }
      } else if (state === 'attack') {
        if (attackSide === 'left') {
          torsoXOffset = 3;
          headXOffset = 2;
          leftGlovePos = { x: cx - 26, y: baseGloveY + 18, kind: 'strike' };
          leftElbow = { x: cx - shoulderSpread - 15, y: baseTorsoY + 16 };
          rightGlovePos = { x: cx + 17, y: baseGloveY + 5, kind: 'small' };
        } else {
          torsoXOffset = -3;
          headXOffset = -2;
          rightGlovePos = { x: cx, y: baseGloveY + 18, kind: 'strike' };
          rightElbow = { x: cx + shoulderSpread + 15, y: baseTorsoY + 16 };
          leftGlovePos = { x: cx - 35, y: baseGloveY + 5, kind: 'small' };
        }
      } else if (state === 'recover') {
        headYOffset += 2;
        leftGlovePos = { x: cx - 36, y: baseGloveY + 14, kind: 'small' };
        rightGlovePos = { x: cx + 18, y: baseGloveY + 14, kind: 'small' };
        leftElbow = { x: cx - shoulderSpread - 12, y: baseTorsoY + 20 };
        rightElbow = { x: cx + shoulderSpread + 12, y: baseTorsoY + 20 };
      } else if (state === 'charge_prep') {
        headYOffset += 4;
        torsoYOffset += 2;
        leftGlovePos = {
          x: cx - 41,
          y: baseGloveY + 8 + (animTick % 4 < 2 ? 0 : 3),
          kind: 'windup',
        };
        rightGlovePos = {
          x: cx + 19,
          y: baseGloveY + 8 + (animTick % 4 < 2 ? 3 : 0),
          kind: 'windup',
        };
        leftElbow = { x: cx - shoulderSpread - 17, y: baseTorsoY + 18 };
        rightElbow = { x: cx + shoulderSpread + 17, y: baseTorsoY + 18 };
      } else if (state === 'charge_rush') {
        headYOffset += 6;
        torsoYOffset += 2;
        leftGlovePos = { x: cx - 34, y: baseGloveY + 18, kind: 'strike' };
        rightGlovePos = { x: cx + 8, y: baseGloveY + 18, kind: 'strike' };
        leftElbow = { x: cx - shoulderSpread - 14, y: baseTorsoY + 18 };
        rightElbow = { x: cx + shoulderSpread + 14, y: baseTorsoY + 18 };
      } else if (state === 'hit_head_left') {
        headXOffset = -8;
        headYOffset -= 1;
        leftGlovePos = { x: cx - 40, y: baseGloveY + 6, kind: 'small' };
        rightGlovePos = { x: cx + 22, y: baseGloveY - 2, kind: 'small' };
      } else if (state === 'hit_head_right') {
        headXOffset = 8;
        headYOffset -= 1;
        leftGlovePos = { x: cx - 40, y: baseGloveY - 2, kind: 'small' };
        rightGlovePos = { x: cx + 22, y: baseGloveY + 6, kind: 'small' };
      } else if (state === 'hit_body') {
        headYOffset += 9;
        torsoYOffset += 2;
        leftGlovePos = { x: cx - 22, y: baseGloveY + 16, kind: 'small' };
        rightGlovePos = { x: cx + 4, y: baseGloveY + 16, kind: 'small' };
      } else if (state === 'stunned' || state === 'getting_up') {
        headYOffset += 3;
        headXOffset = bob === 0 ? -3 : 3;
        leftGlovePos = { x: cx - 38, y: baseGloveY + 15, kind: 'small' };
        rightGlovePos = { x: cx + 20, y: baseGloveY + 15, kind: 'small' };
      } else if (state === 'victory') {
        // Natural bent-arm boxing victory pose — fists raised right around head/shoulder height!
        const pumpL = bob === 0 ? 0 : 4;
        const pumpR = bob === 0 ? 4 : 0;
        leftGlovePos = { x: cx - shoulderSpread - 23, y: baseTorsoY - 28 + pumpL, kind: 'windup' };
        rightGlovePos = { x: cx + shoulderSpread + 3, y: baseTorsoY - 28 + pumpR, kind: 'windup' };
        leftElbow = { x: cx - shoulderSpread - 17, y: baseTorsoY + 2 + pumpL };
        rightElbow = { x: cx + shoulderSpread + 17, y: baseTorsoY + 2 + pumpR };
      }

      const clampedTorsoY = Math.min(baseTorsoY + 2, baseTorsoY + torsoYOffset);

      // Draw Torso + Legs (boots always anchored flush at bottom!)
      if (bossId === 'elf') {
        stampGrid(ctx, ELF_TORSO_LEGS, pal, cx - 20 + torsoXOffset, clampedTorsoY);
      } else if (bossId === 'reindeer') {
        stampGrid(ctx, REINDEER_TORSO_LEGS, pal, cx - 23 + torsoXOffset, clampedTorsoY);
      } else {
        stampGrid(ctx, SANTA_TORSO_LEGS, pal, cx - 26 + torsoXOffset, clampedTorsoY);
      }

      // Draw Head
      const isHurt =
        state === 'hit_head_left' ||
        state === 'hit_head_right' ||
        state === 'hit_body';

      if (bossId === 'elf') {
        const headGrid = isHurt
          ? ELF_HEAD_HIT
          : state === 'stunned'
            ? ELF_HEAD_STUN
            : ELF_HEAD_IDLE;
        stampGrid(ctx, headGrid, pal, cx - 22 + headXOffset, baseHeadY + headYOffset);
      } else if (bossId === 'reindeer') {
        const headGrid = isHurt ? REINDEER_HEAD_HIT : REINDEER_HEAD_IDLE;
        stampGrid(ctx, headGrid, pal, cx - 26 + headXOffset, baseHeadY + headYOffset);

        if (options?.noseBright) {
          drawPixelEllipse(ctx, cx + headXOffset, baseHeadY + 15 + headYOffset, 7, 5, NES.YELLOW_BRIGHT);
          drawPixelEllipse(ctx, cx + headXOffset, baseHeadY + 15 + headYOffset, 4, 3, NES.ICE_WHITE);
        }
      } else {
        const headGrid = isHurt
          ? SANTA_HEAD_HIT
          : options?.flashGold
            ? SANTA_HEAD_FLASH
            : SANTA_HEAD_IDLE;
        stampGrid(ctx, headGrid, pal, cx - 24 + headXOffset, baseHeadY + headYOffset);
      }

      // Draw Bent 16-Bit Arms & Gloves
      const armPal =
        bossId === 'elf'
          ? {
              hi: NES.GRINCH_BRIGHT,
              base: NES.GRINCH_GREEN,
              shade: NES.GRINCH_DARK,
              outline: NES.INK,
            }
          : bossId === 'reindeer'
            ? {
                hi: NES.FUR_LIGHT,
                base: NES.FUR_BROWN,
                shade: NES.FUR_DARK,
                outline: NES.INK,
              }
            : {
                hi: NES.RED_BRIGHT,
                base: NES.RED_MAIN,
                shade: NES.RED_DARK,
                outline: NES.INK,
              };

      const drawArmAndGlove = (
        gx: number,
        gy: number,
        elbow: { x: number; y: number },
        kind: 'small' | 'windup' | 'strike',
        side: Side
      ) => {
        const shoulderX =
          side === 'left'
            ? cx - shoulderSpread + torsoXOffset
            : cx + shoulderSpread + torsoXOffset;
        const shoulderY = clampedTorsoY + shoulderOffsetY;

        const gloveCenterX = gx + (kind === 'strike' ? 13 : kind === 'windup' ? 11 : 9);
        const gloveCenterY = gy + (kind === 'strike' ? 8 : 7);

        drawBentArm(
          ctx,
          shoulderX,
          shoulderY,
          elbow.x,
          elbow.y,
          gloveCenterX,
          gloveCenterY,
          bossId === 'santa' ? 5 : 4,
          armPal
        );

        const gloveGrid =
          kind === 'strike'
            ? OPP_GLOVE_STRIKE
            : kind === 'windup'
              ? OPP_GLOVE_WINDUP
              : OPP_GLOVE_SMALL;

        const glovePal: PaletteMap = {
          k: NES.INK,
          S: options?.flashGold ? NES.YELLOW_SPEC : NES.RED_SPEC,
          R: options?.flashGold ? NES.YELLOW_BRIGHT : NES.RED_BRIGHT,
          r: options?.flashGold ? NES.YELLOW_GOLD : NES.RED_MAIN,
          D: options?.flashGold ? NES.BROWN_GOLD : NES.RED_DARK,
          X: options?.flashGold ? NES.GOLD_DEEP : NES.RED_DEEP,
          w: NES.ICE_WHITE,
          i: NES.ICE_BLUE,
        };
        stampGrid(ctx, gloveGrid, glovePal, gx, gy, side === 'right');
      };

      drawArmAndGlove(leftGlovePos.x, leftGlovePos.y, leftElbow, leftGlovePos.kind, 'left');
      drawArmAndGlove(rightGlovePos.x, rightGlovePos.y, rightElbow, rightGlovePos.kind, 'right');
    },
    finalizeOpts
  );
}

export function getBossPortrait(bossId: BossId): HTMLCanvasElement {
  if (bossId === 'elf') {
    return compileGridSprite('portrait16_elf', ELF_PORTRAIT, ELF_PAL);
  }
  if (bossId === 'reindeer') {
    return compileGridSprite('portrait16_reindeer_v2', REINDEER_PORTRAIT, REINDEER_PAL);
  }
  return compileGridSprite('portrait16_santa', SANTA_PORTRAIT, SANTA_PAL);
}
