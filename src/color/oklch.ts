import type { OKLCH, RGB } from '../types';

const DEG = Math.PI / 180;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function hexToRgb(hex: string): RGB {
  const normalized = hex.replace('#', '').trim();
  if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(normalized)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const value =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized;

  const int = parseInt(value, 16);
  return {
    r: ((int >> 16) & 255) / 255,
    g: ((int >> 8) & 255) / 255,
    b: (int & 255) / 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toByte = (channel: number) =>
    clamp(Math.round(channel * 255), 0, 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

function linearize(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function delinearize(channel: number): number {
  return channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function rgbToOklab({ r, g, b }: RGB): { L: number; a: number; b: number } {
  const lr = linearize(r);
  const lg = linearize(g);
  const lb = linearize(b);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);

  return {
    L: 0.2104542553 * lRoot + 0.793617785 * mRoot - 0.0040720468 * sRoot,
    a: 1.9779984951 * lRoot - 2.428592205 * mRoot + 0.4505937099 * sRoot,
    b: 0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.808675766 * sRoot,
  };
}

function oklabToRgb(L: number, a: number, b: number): RGB {
  const lRoot = L + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = L - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = L - 0.0894841775 * a - 1.291485548 * b;

  const l = lRoot ** 3;
  const m = mRoot ** 3;
  const s = sRoot ** 3;

  return {
    r: delinearize(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: delinearize(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: delinearize(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

export function rgbToOklch(rgb: RGB): OKLCH {
  const lab = rgbToOklab(rgb);
  const c = Math.sqrt(lab.a ** 2 + lab.b ** 2);
  let h = (Math.atan2(lab.b, lab.a) / DEG + 360) % 360;
  if (c < 0.0001) h = 0;
  return { l: lab.L, c, h };
}

export function oklchToRgb({ l, c, h }: OKLCH): RGB {
  const hue = h * DEG;
  const a = c * Math.cos(hue);
  const b = c * Math.sin(hue);
  return oklabToRgb(l, a, b);
}

export function rgbToFigmaColor(rgb: RGB): RGB {
  return { r: rgb.r, g: rgb.g, b: rgb.b };
}

// Tailwind-inspired perceptual targets. Fixed targets make independently
// generated palettes align at every step. Extreme source colors are clamped
// around their preserved 500 anchor to keep the scale monotonic.
const LIGHTNESS_TARGETS: Record<number, number> = {
  50: 0.985,
  100: 0.965,
  200: 0.925,
  300: 0.865,
  400: 0.705,
  500: 0.56,
  600: 0.45,
  700: 0.37,
  800: 0.275,
  900: 0.205,
  950: 0.13,
};

const CHROMA_MULTIPLIERS: Record<number, number> = {
  50: 0.10,
  100: 0.20,
  200: 0.40,
  300: 0.65,
  400: 0.85,
  500: 1,
  600: 0.95,
  700: 0.85,
  800: 0.70,
  900: 0.55,
  950: 0.35,
};

function lightnessForStep(step: number, anchor: number): number {
  const target = LIGHTNESS_TARGETS[step];
  const separation = (Math.abs(step - 500) / 100) * 0.004;
  if (step < 500) return Math.min(1, Math.max(anchor + separation, target));
  if (step > 500) return Math.max(0, Math.min(anchor - separation, target));
  return anchor;
}

function inSrgbGamut({ r, g, b }: RGB): boolean {
  const epsilon = 1e-7;
  return [r, g, b].every((channel) => channel >= -epsilon && channel <= 1 + epsilon);
}

/**
 * Maps an OKLCH color into sRGB by reducing chroma while preserving its
 * perceptual lightness and hue. This avoids the hue shifts caused by clipping
 * each RGB channel independently.
 */
function oklchToSrgb(color: OKLCH): RGB {
  const direct = oklchToRgb(color);
  if (inSrgbGamut(direct)) return direct;

  let low = 0;
  let high = Math.max(0, color.c);
  let best = oklchToRgb({ ...color, c: 0 });

  for (let index = 0; index < 24; index += 1) {
    const chroma = (low + high) / 2;
    const candidate = oklchToRgb({ ...color, c: chroma });
    if (inSrgbGamut(candidate)) {
      low = chroma;
      best = candidate;
    } else {
      high = chroma;
    }
  }

  return best;
}

export function oklchToHex(color: OKLCH): string {
  return rgbToHex(oklchToSrgb(color));
}

function chromaForStep(step: number, baseChroma: number): number {
  return baseChroma * CHROMA_MULTIPLIERS[step];
}

export function generateScaleFromBase(baseHex: string, baseStep = 500): Record<number, string> {
  const baseOklch = rgbToOklch(hexToRgb(baseHex));
  const scale: Record<number, string> = {};

  for (const step of Object.keys(LIGHTNESS_TARGETS).map(Number)) {
    if (step === baseStep) {
      scale[step] = baseHex.toUpperCase();
      continue;
    }

    const targetL = lightnessForStep(step, baseOklch.l);
    const rgb = oklchToSrgb({
      l: targetL,
      c: chromaForStep(step, baseOklch.c),
      h: baseOklch.h,
    });
    scale[step] = rgbToHex(rgb);
  }

  return scale;
}

export function generateAnchoredScale(baseHex: string): Record<number, string> {
  const base = rgbToOklch(hexToRgb(baseHex));
  const chroma = base.c < 0.005 ? 0 : base.c;
  // Warm colors drift slightly toward yellow in tints and red in shades.
  // Cool colors move toward cyan in tints and away from cyan in shades.
  const warm = base.h < 125 || base.h > 330;
  const shift = warm ? 8 : base.h > 185 && base.h < 300 ? -8 : 0;
  const anchors = [
    { l: 0.13, c: chroma * 0.35, offset: -shift },
    { l: 0.56, c: chroma, offset: 0 },
    { l: 0.985, c: chroma * 0.08, offset: shift },
  ];
  return Object.fromEntries(Object.entries(LIGHTNESS_TARGETS).map(([step, l]) => {
    const index = l < anchors[1].l ? 0 : 1;
    const from = anchors[index];
    const to = anchors[index + 1];
    const progress = (l - from.l) / (to.l - from.l);
    const c = from.c + (to.c - from.c) * progress;
    const h = (base.h + from.offset + (to.offset - from.offset) * progress + 360) % 360;
    return [step, oklchToHex({ l, c, h })];
  }));
}

export function generateNeutralScale(neutralHex: string): Record<number, string> {
  const base = rgbToOklch(hexToRgb(neutralHex));
  const scale: Record<number, string> = {};

  for (const step of Object.keys(LIGHTNESS_TARGETS).map(Number)) {
    if (step === 500) {
      scale[step] = neutralHex.toUpperCase();
      continue;
    }
    const targetL = lightnessForStep(step, base.l);
    const neutralChroma = Math.min(base.c, 0.035);
    const chroma = neutralChroma * CHROMA_MULTIPLIERS[step];
    const rgb = oklchToSrgb({ l: targetL, c: chroma, h: base.h });
    scale[step] = rgbToHex(rgb);
  }

  return scale;
}

// A restrained neutral ramp that borrows only the primary color's hue. Fixed
// lightness and low chroma keep the palette useful for UI foundations while
// giving light and dark surfaces the same subtle brand character.
const BRAND_NEUTRAL_CHROMA: Record<number, number> = {
  50: 0.003,
  100: 0.006,
  200: 0.010,
  300: 0.014,
  400: 0.018,
  500: 0.022,
  600: 0.020,
  700: 0.018,
  800: 0.015,
  900: 0.012,
  950: 0.008,
};

export function generateBrandNeutralScale(primaryHex: string): Record<number, string> {
  const primary = rgbToOklch(hexToRgb(primaryHex));
  const scale: Record<number, string> = {};

  for (const step of Object.keys(LIGHTNESS_TARGETS).map(Number)) {
    scale[step] = oklchToHex({
      l: LIGHTNESS_TARGETS[step],
      c: BRAND_NEUTRAL_CHROMA[step],
      h: primary.h,
    });
  }

  return scale;
}

export function generateFixedHueScale(hue: number, chroma = 0.14): Record<number, string> {
  const scale: Record<number, string> = {};

  for (const step of Object.keys(LIGHTNESS_TARGETS).map(Number)) {
    const targetL = LIGHTNESS_TARGETS[step];
    const rgb = oklchToSrgb({
      l: targetL,
      c: chromaForStep(step, chroma),
      h: hue,
    });
    scale[step] = rgbToHex(rgb);
  }

  return scale;
}

export function hexToFigmaColor(hex: string): RGB {
  return rgbToFigmaColor(hexToRgb(hex));
}
