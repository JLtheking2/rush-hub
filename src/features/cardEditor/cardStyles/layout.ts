import { Deck, Rarity } from '@cardEditor/card/types';
import { fontStacks } from '@utils/fonts';

/** [left, top, width, height] in 421 × 614 units */
export type Rect = [number, number, number, number];

export interface TextSpec {
  at: Rect;
  size: number;
  family: string;
  weight?: number;
  /** Vertical nudge (units) to convert canvas-baseline tops into DOM line boxes */
  dy?: number;
}

export const art: Rect = [22, 61, 376, 380];
export const attribute: Rect = [345, 22, 54, 54];
export const levelBadge: Rect = [24, 370, 63, 68];

export const name: TextSpec = {
  at: [28, 4, 310, 48],
  size: 46,
  family: fontStacks.name,
  dy: 9,
};

/**
 * Rarity name styles, from the "S10 Proxy Template DX" PSD (Card Name › TCG).
 * `stops` run bottom → top as [0..1 of the ink height, colour]; Photoshop
 * aligns its gradient to the glyph bounds, so `nameInkBand` (fractions of the
 * em box measured from the top) says where the small-caps ink really sits.
 * Stroke / shadow sizes are the PSD's 813-px values × 0.518.
 */
export interface NameGradientStyle {
  kind: 'gradient';
  stops: [number, string][];
  /** Outside stroke (drawn centred under the fill, so 2× the visible width) */
  stroke?: { width: number; color: string };
  /** Drop shadow + glow, in units */
  shadows?: { x: number; y: number; blur: number; color: string }[];
}

/**
 * Photoshop-style effect stack from the "S11 v0.8.1" PSD (Card Name › TCG ›
 * RLT Rarity): a dark fill with a blended pattern, a blended colour overlay
 * and an inner-shadow rim, rendered in `FitText`. Sizes in units (PSD × 0.518).
 */
export interface NameLayeredStyle {
  kind: 'layered';
  /** Keys the SVG rim filter */
  id: string;
  fill: string;
  /** The shatter tile; `color-dodge` over the inverted tile is Photoshop's Divide */
  pattern?: {
    blend: 'luminosity' | 'color-dodge';
    inverted: boolean;
    opacity: number;
  };
  overlay?: { color: string; opacity: number; blend?: 'overlay' | 'screen' };
  /** Outside stroke + drop shadow / glow drawn under the text, as on the gradient styles */
  stroke?: { width: number; color: string };
  shadows?: { x: number; y: number; blur: number; color: string }[];
  /** Inner shadow, `plus-lighter` (Linear Dodge) over the text. Angle = light direction */
  rim?: {
    color: string;
    opacity: number;
    angle: number;
    distance: number;
    size: number;
  };
}
export type NameRarityStyle = NameGradientStyle | NameLayeredStyle;

/** The PSD's "Padrão 2" shatter tile (763 × 1024) at 7% scale, in units */
export const shatterTile = { w: 27.7, h: 37.1 };
export const nameInkBand: [number, number] = [0.22, 0.82];

/** The anime styles' stroke + drop shadow + glow, shared so every name reads on light frames */
const animeShadow = {
  stroke: { width: 2, color: 'rgba(0,0,0,0.54)' },
  shadows: [
    { x: 1, y: 1.8, blur: 0.5, color: 'rgba(0,0,0,0.48)' },
    { x: 0, y: 0, blur: 4, color: 'rgba(0,0,0,0.33)' },
  ],
};
const animeEffects = { kind: 'gradient' as const, ...animeShadow };

/** The RLT "Ultra" layer: dark gold fill with a bright top-left inner-shadow rim */
const rltUltra: NameLayeredStyle = {
  kind: 'layered',
  id: 'rlt-ultra',
  ...animeShadow,
  fill: '#4c3508',
  rim: { color: '#ffe6a9', opacity: 1, angle: 120, distance: 1.04, size: 0.52 },
};

/**
 * Vault/Pool cards (Common rarity): Vault a flat white name with the anime
 * effects so it reads on light frames, Pool the RLT Ultra look
 */
export const nameDeckStyles: Partial<Record<Deck, NameRarityStyle>> = {
  vault: {
    ...animeEffects,
    stops: [
      [0, '#ffffff'],
      [1, '#ffffff'],
    ],
  },
  pool: rltUltra,
};

export const nameRarityStyles: Partial<Record<Rarity, NameRarityStyle>> = {
  // RLT "Gold Secret"
  ultra: {
    kind: 'layered',
    id: 'ultra',
    ...animeShadow,
    fill: '#4c3508',
    pattern: { blend: 'color-dodge', inverted: true, opacity: 1 },
    overlay: { color: '#fff6ae', opacity: 0.7 },
    rim: {
      color: '#ffe6a9',
      opacity: 0.2,
      angle: 120,
      distance: 0.52,
      size: 1.55,
    },
  },
  // RLT "Secret W/ Pattern"
  platinum: {
    kind: 'layered',
    id: 'platinum',
    ...animeShadow,
    fill: '#131513',
    pattern: { blend: 'luminosity', inverted: false, opacity: 1 },
    overlay: { color: '#d0d0d0', opacity: 0.5, blend: 'screen' },
    rim: {
      color: '#d4ffff',
      opacity: 0.5,
      angle: 120,
      distance: 0.52,
      size: 1.55,
    },
  },
  secret: {
    // Not in the PSD (plain gradient there); the anime effects are added on request
    ...animeEffects,
    stops: [
      [0, '#7a71a6'],
      [1, '#a8c1e6'],
    ],
  },
  red: {
    ...animeEffects,
    stops: [
      [0, '#d81961'],
      [0.217, '#b81654'],
      [0.274, '#9e1348'],
      [0.328, '#95093e'],
      [0.375, '#95093e'],
      [0.452, '#ba3264'],
      [0.533, '#ff5e99'],
      [0.62, '#ffa0c3'],
      [0.689, '#ffa0c3'],
      [0.773, '#ff5e99'],
      [0.87, '#d81961'],
      [1, '#b81654'],
    ],
  },
  silver: {
    ...animeEffects,
    stops: [
      [0, '#cecbb8'],
      [0.217, '#b0ad9b'],
      [0.274, '#94917e'],
      [0.328, '#797768'],
      [0.375, '#797768'],
      [0.452, '#d9d9d9'],
      [0.607, '#ffffff'],
      [0.699, '#ffffff'],
      [0.867, '#d6d7c7'],
      [1, '#c9cbb6'],
    ],
  },
  gold: {
    ...animeEffects,
    stops: [
      [0, '#eee317'],
      [0.217, '#dbbe15'],
      [0.274, '#d0920c'],
      [0.328, '#b57f0b'],
      [0.375, '#d0920c'],
      [0.452, '#ffff6b'],
      [0.607, '#ffffff'],
      [0.699, '#ffffff'],
      [0.867, '#e5dd2d'],
      [1, '#e3da23'],
    ],
  },
};

/** CSS gradient for a rarity name, stops remapped into the ink band */
export const rarityGradientCss = (
  stops: NameGradientStyle['stops'],
): string => {
  const [top, bottom] = nameInkBand;
  const from = 1 - bottom;
  const span = bottom - top;
  const list = stops
    .map(([p, c]) => `${c} ${((from + p * span) * 100).toFixed(2)}%`)
    .join(', ');
  return `linear-gradient(to top, ${list})`;
};

export const levelNumber: TextSpec = {
  at: [32, 392, 45, 32],
  size: 28,
  family: fontStacks.numerals,
  weight: 700,
  dy: 5,
};
export const levelStrokeWidth = 3;

export const atk: TextSpec = {
  at: [146, 411, 75, 30],
  size: 19.25,
  family: fontStacks.numerals,
  weight: 700,
  // Centres the digits on the grey bar (rows 410–439), not the NCM label boxes
  dy: 4.5,
};
export const def: TextSpec = { ...atk, at: [276, 411, 75, 30] };
export const statStroke = { width: 3, color: '#000' };

export const monsterTypeLine: TextSpec = {
  at: [36, 443, 350, 30],
  size: 16,
  family: fontStacks.typeLine,
  // Centres the capitals on the bracket images (rows 445.5–460.5)
  dy: 0.5,
};
export const backrowTypeLine: TextSpec = {
  at: [38, 443, 330, 20],
  size: 16,
  family: fontStacks.typeLine,
  dy: 0.5,
};
/**
 * Bracket images (left, top, width, height). The frame's type strip spans
 * rows 441–465 (centre 453); the small-caps text is visually bottom-heavy, so
 * the line is centred at 452.5.
 */
export const monsterBracket = { left: 30, top: 445.5, w: 5, h: 15 };
export const backrowBracket = { left: 30, top: 445.5, w: 5, h: 15 };
export const backrowIcon = { top: 443, size: 20 };

export const effect: TextSpec = {
  at: [30, 466, 360, 103],
  size: 18,
  family: fontStacks.effect,
  dy: 1,
};

export const serial: TextSpec = {
  at: [23, 577, 133, 16],
  size: 12,
  family: fontStacks.stoneSerif,
  dy: 2,
};
export const setId: TextSpec = {
  at: [264, 576, 131, 16],
  size: 12,
  family: fontStacks.stoneSerif,
  dy: 2,
};

/** Normal-template flavour text (italic) */
export const flavorFamily = fontStacks.flavor;
/** Amiri sits higher in its line box than Matrix Book */
export const flavorDy = 5;
