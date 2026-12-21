import { NES } from './palette';

export type PaletteMap = Record<string, string>;

const spriteCache = new Map<string, HTMLCanvasElement>();

export function clearSpriteCache() {
  spriteCache.clear();
}

export function createPixelBuffer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/**
 * Stamps a string-grid pixel sprite onto a target 2D canvas context at integer coordinates.
 */
export function stampGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: PaletteMap,
  ox = 0,
  oy = 0,
  flipX = false
) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      const px = flipX ? ox + (w - 1 - x) : ox + x;
      const py = oy + y;
      ctx.fillStyle = color;
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

/**
 * Stamps a horizontal half-grid mirrored cleanly to create wide symmetric 16-bit sprites.
 */
export function stampMirroredGrid(
  ctx: CanvasRenderingContext2D,
  halfGrid: string[],
  palette: PaletteMap,
  ox = 0,
  oy = 0,
  centerOverlap = false
) {
  const h = halfGrid.length;
  const halfW = halfGrid[0]?.length ?? 0;
  const totalW = centerOverlap ? halfW * 2 - 1 : halfW * 2;
  for (let y = 0; y < h; y++) {
    const row = halfGrid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, oy + y, 1, 1);
      const rx = ox + (totalW - 1 - x);
      if (rx !== ox + x) {
        ctx.fillRect(rx, oy + y, 1, 1);
      }
    }
  }
}

/**
 * 16-bit Bayer 2x2 pixel-dithered rectangle for SNES spotlight/sky/floor blends.
 */
export function drawDitherRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
  density: 0.25 | 0.5 | 0.75 = 0.5
) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  for (let py = 0; py < ih; py++) {
    for (let px = 0; px < iw; px++) {
      const m = ((px & 1) << 1) | (py & 1);
      let useB = false;
      if (density === 0.25) useB = m === 0;
      else if (density === 0.5) useB = ((px + py) & 1) === 0;
      else useB = m !== 3;
      ctx.fillStyle = useB ? colorB : colorA;
      ctx.fillRect(ix + px, iy + py, 1, 1);
    }
  }
}

/**
 * Crisp integer pixel ellipse (for 16-bit ground shadows and spotlight pools).
 */
export function drawPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
) {
  ctx.fillStyle = color;
  for (let dy = -ry; dy <= ry; dy++) {
    const t = 1 - (dy * dy) / (ry * ry + 0.001);
    if (t < 0) continue;
    const halfW = Math.round(rx * Math.sqrt(t));
    ctx.fillRect(Math.round(cx - halfW), Math.round(cy + dy), halfW * 2, 1);
  }
}

/**
 * Draws a 16-bit shaded forearm/limb capsule connecting (x0, y0) to (x1, y1)
 * with specular top/left highlight, base fill, and deep shadow edge.
 */
export function drawShadedArm(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  colors: { hi: string; base: string; shade: string; outline: string }
) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const drawPass = (r: number, col: string, ox = 0, oy = 0) => {
    ctx.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.round(x0 + (x1 - x0) * t + ox);
      const cy = Math.round(y0 + (y1 - y0) * t + oy);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r + 0.35) {
            ctx.fillRect(cx + dx, cy + dy, 1, 1);
          }
        }
      }
    }
  };
  drawPass(radius + 1, colors.outline);
  drawPass(radius, colors.shade);
  drawPass(Math.max(1, radius - 1), colors.base, -1, -1);
  drawPass(Math.max(1, Math.floor(radius * 0.45)), colors.hi, -1, -1);
}

/**
 * Draws a 2-segment bent boxing arm (shoulder -> elbow -> glove wrist) with seamless
 * shading and 16-bit ink outline, avoiding stiff straight/stretched stick arms.
 */
export function drawBentArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  gx: number,
  gy: number,
  radius: number,
  colors: { hi: string; base: string; shade: string; outline: string }
) {
  const drawSeg = (x0: number, y0: number, x1: number, y1: number, r: number, col: string, ox = 0, oy = 0) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    ctx.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.round(x0 + (x1 - x0) * t + ox);
      const cy = Math.round(y0 + (y1 - y0) * t + oy);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r + 0.35) {
            ctx.fillRect(cx + dx, cy + dy, 1, 1);
          }
        }
      }
    }
  };

  const pass = (r: number, col: string, ox = 0, oy = 0) => {
    drawSeg(sx, sy, ex, ey, r, col, ox, oy);
    drawSeg(ex, ey, gx, gy, Math.max(1, r - 1), col, ox, oy);
  };

  pass(radius + 1, colors.outline);
  pass(radius, colors.shade);
  pass(Math.max(1, radius - 1), colors.base, -1, -1);
  pass(Math.max(1, Math.floor(radius * 0.45)), colors.hi, -1, -1);
}

/**
 * Compiles a raw string grid into a cached offscreen canvas.
 */
export function compileGridSprite(
  cacheKey: string,
  grid: string[],
  palette: PaletteMap,
  flipX = false
): HTMLCanvasElement {
  const fullKey = `${cacheKey}_${flipX ? 'f' : 'n'}`;
  const existing = spriteCache.get(fullKey);
  if (existing) return existing;

  const h = grid.length;
  const w = grid.reduce((m, r) => Math.max(m, r.length), 0);
  const { canvas, ctx } = createPixelBuffer(w, h);
  stampGrid(ctx, grid, palette, 0, 0, flipX);
  spriteCache.set(fullKey, canvas);
  return canvas;
}

/**
 * Applies a crisp 1px 16-bit colored/ink outline around non-transparent pixels,
 * optional palette swap (for exhausted pink mode), or telegraph flashes.
 */
export function finalizeSpriteBuffer(
  canvas: HTMLCanvasElement,
  options?: {
    outline?: boolean;
    outlineColor?: string;
    swapColors?: Record<string, string>;
    flashWhite?: boolean;
    flashGold?: boolean;
    flashCrimson?: boolean;
  }
): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  const swapRgb: Array<{ from: [number, number, number]; to: [number, number, number] }> = [];
  if (options?.swapColors) {
    for (const [k, v] of Object.entries(options.swapColors)) {
      swapRgb.push({ from: hexToRgb(k), to: hexToRgb(v) });
    }
  }

  // Color swap / flash pass
  if (
    swapRgb.length > 0 ||
    options?.flashWhite ||
    options?.flashGold ||
    options?.flashCrimson
  ) {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      if (options?.flashWhite) {
        if (r > 32 || g > 32 || b > 32) {
          data[i] = Math.min(255, r + 150);
          data[i + 1] = Math.min(255, g + 150);
          data[i + 2] = Math.min(255, b + 150);
        }
        continue;
      }
      if (options?.flashCrimson) {
        if (r > 28 || g > 28 || b > 28) {
          data[i] = Math.min(255, Math.round(r * 0.55 + 175));
          data[i + 1] = Math.round(g * 0.35 + 22);
          data[i + 2] = Math.round(b * 0.35 + 32);
        }
        continue;
      }
      if (options?.flashGold) {
        if (r > 32 || g > 32 || b > 32) {
          data[i] = 255;
          data[i + 1] = Math.min(255, Math.round(g * 0.65 + 165));
          data[i + 2] = 64;
        }
        continue;
      }

      for (const pair of swapRgb) {
        if (
          Math.abs(r - pair.from[0]) <= 4 &&
          Math.abs(g - pair.from[1]) <= 4 &&
          Math.abs(b - pair.from[2]) <= 4
        ) {
          data[i] = pair.to[0];
          data[i + 1] = pair.to[1];
          data[i + 2] = pair.to[2];
          break;
        }
      }
    }
  }

  // Crisp 1px 16-bit ink outline around opaque pixels
  if (options?.outline) {
    const [or, og, ob] = hexToRgb(options.outlineColor ?? NES.INK);
    const copy = new Uint8ClampedArray(data);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (copy[idx + 3] > 0) continue;
        let touchesOpaque = false;
        const dirs = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const nIdx = (ny * w + nx) * 4;
            if (copy[nIdx + 3] > 0) {
              touchesOpaque = true;
              break;
            }
          }
        }
        if (touchesOpaque) {
          data[idx] = or;
          data[idx + 1] = og;
          data[idx + 2] = ob;
          data[idx + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function getCachedComposedSprite(
  key: string,
  width: number,
  height: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
  finalizeOpts?: Parameters<typeof finalizeSpriteBuffer>[1]
): HTMLCanvasElement {
  const existing = spriteCache.get(key);
  if (existing) return existing;
  const { canvas, ctx } = createPixelBuffer(width, height);
  drawFn(ctx);
  finalizeSpriteBuffer(canvas, finalizeOpts);
  spriteCache.set(key, canvas);
  return canvas;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ============================================================================
// Crisp 5x7 Pixel Bitmap Font (supports Spanish + 16-bit 2-tone gradient text!)
// ============================================================================
const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  Ñ: ['01110', '00000', '10001', '11001', '10101', '10011', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  Á: ['00110', '01110', '10001', '11111', '10001', '10001', '10001'],
  É: ['00110', '11111', '10000', '11110', '10000', '10000', '11111'],
  Í: ['00110', '01110', '00100', '00100', '00100', '00100', '01110'],
  Ó: ['00110', '01110', '10001', '10001', '10001', '10001', '01110'],
  Ú: ['00110', '10001', '10001', '10001', '10001', '10001', '01110'],
  Ü: ['01010', '00000', '10001', '10001', '10001', '10001', '01110'],
  '←': ['00100', '01000', '11111', '01000', '00100', '00000', '00000'],
  '→': ['00100', '00010', '11111', '00010', '00100', '00000', '00000'],
  '↑': ['00100', '01110', '10101', '00100', '00100', '00100', '00000'],
  '↓': ['00100', '00100', '00100', '00100', '10101', '01110', '00100'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00100', '00100'],
  ',': ['00000', '00000', '00000', '00000', '00000', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '¡': ['00100', '00000', '00100', '00100', '00100', '00100', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '¿': ['00100', '00000', '00100', '01100', '10000', '10001', '01110'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  "'": ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '*': ['00000', '00100', '10101', '01110', '10101', '00100', '00000'],
  '@': ['01110', '10001', '10111', '10101', '10111', '10000', '01110'],
  '★': ['00100', '00100', '11111', '01110', '01010', '10001', '00000'],
  '♥': ['01010', '11111', '11111', '11111', '01110', '00100', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function normalizeForPixelFont(text: string): string {
  const raw = text.toUpperCase();
  let out = '';
  for (const ch of raw) {
    if (FONT_5X7[ch]) {
      out += ch;
      continue;
    }
    const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (base.length === 1 && FONT_5X7[base]) {
      out += base;
    } else {
      out += '?';
    }
  }
  return out;
}

export function measurePixelText(text: string, scale = 1, spacing = 1): number {
  if (!text) return 0;
  const len = normalizeForPixelFont(text).length;
  return len * (5 * scale + spacing) - spacing;
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string = NES.WHITE,
  options?: {
    scale?: number;
    align?: 'left' | 'center' | 'right';
    shadow?: string | boolean;
    spacing?: number;
    bottomColor?: string;
  }
) {
  const scale = options?.scale ?? 1;
  const spacing = options?.spacing ?? scale;
  const upper = normalizeForPixelFont(text);
  const totalW = upper.length * (5 * scale + spacing) - spacing;

  let startX = Math.round(x);
  if (options?.align === 'center') startX = Math.round(x - totalW / 2);
  else if (options?.align === 'right') startX = Math.round(x - totalW);
  const startY = Math.round(y);

  const renderPass = (ox: number, oy: number, fillTop: string, fillBottom?: string) => {
    let cx = startX + ox;
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i];
      const glyph = FONT_5X7[ch] ?? FONT_5X7[' '];
      for (let row = 0; row < 7; row++) {
        ctx.fillStyle = fillBottom && row >= 4 ? fillBottom : fillTop;
        const bits = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (bits[col] === '1') {
            ctx.fillRect(cx + col * scale, startY + oy + row * scale, scale, scale);
          }
        }
      }
      cx += 5 * scale + spacing;
    }
  };

  if (options?.shadow) {
    const shadowColor = typeof options.shadow === 'string' ? options.shadow : NES.BLACK;
    renderPass(scale, scale, shadowColor);
  }
  renderPass(0, 0, color, options?.bottomColor);
}

// 16-bit Shaded HUD Star & Heart Icons (11x11)
export const HUD_STAR_GRID = [
  '.....k.....',
  '....kSk....',
  '....kyk....',
  'kkkkyyykkkk',
  'kSSyyyyyook',
  '.kSyyyyyyk.',
  '..kyyygyk..',
  '.kyyookyok.',
  '.kyk...kyk.',
  'kkk.....kkk',
];

export const HUD_HEART_GRID = [
  '.kkk...kkk.',
  'kSSrk.krrrk',
  'kSrrrkrrrrk',
  'krrrrrrrrDk',
  'krrrrrrrDDk',
  '.krrrrrDDk.',
  '..krrrDDk..',
  '...krDDk...',
  '....kDk....',
  '.....k.....',
];
