import type { EvaSkinTheme } from '../theme/eva-theme';
import { lighten, mixRgba, type EvaRgba, type EvaTokens } from '../theme/eva-tokens';
import type { TopoTone } from './topo-map-model';

/** Палитра картографических изолиний (hex-строки `#rrggbb`). */
export interface TopoCartoSkin {
  readonly bedDark: string;
  readonly bedMid: string;
  readonly bedBright: string;
  readonly lineMicro: string;
  readonly linePrimary: string;
  readonly lineIndex: string;
  readonly lineVein: string;
  readonly glow: string;
  readonly regTick: string;
  /** Оттенок плёночного зерна, каналы 0..1. */
  readonly grainTint: readonly [number, number, number];
  /** `[вес жил, вес свечения, амплитуда зерна, запас]`. */
  readonly params: readonly [number, number, number, number];
}

/** Цвета 3D-карты: WebGL не читает CSS, поэтому всё приходит готовыми hex-строками. */
export interface TopoSkin {
  readonly bg: string;
  readonly floorTint: string;
  readonly lineLow: string;
  readonly lineHigh: string;
  readonly lineMajor: string;
  readonly gridMajor: string;
  readonly gridTick: string;
  readonly frame: string;
  readonly heatLow: string;
  readonly heatMid: string;
  readonly heatHigh: string;
  readonly stackGrid: string;
  readonly carto: TopoCartoSkin;
  readonly tones: Readonly<Record<TopoTone, string>>;
}

/** Значения из палитры React-кита (original). */
const ORIGINAL_SKIN: TopoSkin = {
  bg: '#020503',
  floorTint: '#0b2814',
  lineLow: '#29d960',
  lineHigh: '#8cffb3',
  lineMajor: '#62ff96',
  gridMajor: '#238044',
  gridTick: '#a8ffc5',
  frame: '#3be072',
  heatLow: '#421104',
  heatMid: '#d95614',
  heatHigh: '#ffb648',
  stackGrid: '#e8ca82',
  carto: {
    bedDark: '#020b04',
    bedMid: '#083b17',
    bedBright: '#24b84d',
    lineMicro: '#1aad47',
    linePrimary: '#38f070',
    lineIndex: '#8affad',
    lineVein: '#9effb8',
    glow: '#1f6b33',
    regTick: '#e0ffea',
    grainTint: [0.35, 1.0, 0.45],
    params: [1.0, 1.0, 0.05, 0.0],
  },
  tones: { red: '#ff2d20', blue: '#1da8ff', yellow: '#ffd028', amber: '#f08724', mint: '#52ff8e' },
};

/** Значения из палитры React-кита (modern). */
const MODERN_SKIN: TopoSkin = {
  bg: '#121215',
  floorTint: '#141d36',
  lineLow: '#3a66cc',
  lineHigh: '#6da0ff',
  lineMajor: '#5e92ff',
  gridMajor: '#2e4680',
  gridTick: '#d5b465',
  frame: '#4b6cb8',
  heatLow: '#291810',
  heatMid: '#a85624',
  heatHigh: '#e3be68',
  stackGrid: '#c7b17b',
  carto: {
    bedDark: '#070a14',
    bedMid: '#0d1834',
    bedBright: '#182f6b',
    lineMicro: '#21418f',
    linePrimary: '#3162db',
    lineIndex: '#5e92ff',
    lineVein: '#294fb0',
    glow: '#183a94',
    regTick: '#d5b465',
    grainTint: [0.35, 0.58, 1.0],
    params: [0.68, 0.38, 0.02, 0.0],
  },
  tones: { red: '#e84125', blue: '#4f7bf5', yellow: '#e8c44a', amber: '#d5b465', mint: '#74c9a0' },
};

/** Значения из палитры React-кита (mono). */
const MONO_SKIN: TopoSkin = {
  bg: '#121212',
  floorTint: '#1e1e1e',
  lineLow: '#7c7c7c',
  lineHigh: '#f4f4f5',
  lineMajor: '#d4d4d4',
  gridMajor: '#636363',
  gridTick: '#e5e5e5',
  frame: '#737373',
  heatLow: '#1e1e1e',
  heatMid: '#666666',
  heatHigh: '#ececec',
  stackGrid: '#bcbcbc',
  carto: {
    bedDark: '#0b0b0c',
    bedMid: '#1e1e20',
    bedBright: '#4e4e52',
    lineMicro: '#59595e',
    linePrimary: '#b4b4b8',
    lineIndex: '#f4f4f6',
    lineVein: '#cfcfd4',
    glow: '#38383c',
    regTick: '#e5e5e5',
    grainTint: [1.0, 1.0, 1.0],
    params: [0.72, 0.42, 0.024, 0.0],
  },
  tones: { red: '#ffffff', blue: '#b8b8b8', yellow: '#dcdcdc', amber: '#cccccc', mint: '#a3a3a3' },
};

/** Жёлтого токена в теме нет: тон `yellow` берётся фиксированным. */
const YELLOW: EvaRgba = [245, 200, 46, 1];

/** `#rrggbb` из RGBA (альфа отбрасывается). */
export function topoRgbaToHex(c: EvaRgba): string {
  const h = (v: number): string => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`;
}

/**
 * Контрастный к акценту цвет для маркеров: оттенок повёрнут на 180° (комплементарный),
 * насыщенность и яркость подняты, чтобы он читался на фоне изолиний акцентного цвета.
 * Для почти серого акцента поворачивать нечего — берётся светлый оттенок акцента.
 */
export function topoContrastColor(accent: EvaRgba): EvaRgba {
  const r = accent[0] / 255;
  const g = accent[1] / 255;
  const b = accent[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.12) return lighten(accent, 0.55);
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = (h * 60 + 360 + 180) % 360;
  const sat = Math.max(s, 0.75);
  const lum = Math.min(0.66, Math.max(0.56, l));
  const c = (1 - Math.abs(2 * lum - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lum - c / 2;
  const [r1, g1, b1] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255), 1];
}

/**
 * Скин 3D-карты из токенов темы `--eu-*`: фон и «ложе» — смесь `bg` с акцентом,
 * изолинии и рамка — акцент и его оттенки, тона зон — `alert` / `blue` / `mint`.
 * Тон `amber` (по умолчанию у маркеров) — токен `--eu-marker`, а если он не задан, контрастный к акценту,
 * чтобы маркер не сливался с рельефом.
 * Подходит для любого пресета и пользовательской темы.
 */
export function buildTopoSkin(t: EvaTokens): TopoSkin {
  const { accent, alert, bg, blue, mint } = t;
  const hex = topoRgbaToHex;
  const mix = (k: number): string => hex(mixRgba(bg, accent, k));
  const light = (k: number): string => hex(lighten(accent, k));
  const grain = lighten(accent, 0.45);
  return {
    bg: hex(mixRgba(bg, [0, 0, 0, 1], 0.35)),
    floorTint: mix(0.2),
    lineLow: mix(0.72),
    lineHigh: light(0.3),
    lineMajor: light(0.15),
    gridMajor: mix(0.45),
    gridTick: light(0.5),
    frame: hex(accent),
    heatLow: mix(0.18),
    heatMid: hex(accent),
    heatHigh: light(0.4),
    stackGrid: light(0.3),
    carto: {
      bedDark: mix(0.04),
      bedMid: mix(0.26),
      bedBright: mix(0.58),
      lineMicro: mix(0.64),
      linePrimary: hex(accent),
      lineIndex: light(0.38),
      lineVein: light(0.22),
      glow: mix(0.42),
      regTick: light(0.7),
      grainTint: [grain[0] / 255, grain[1] / 255, grain[2] / 255],
      params: [1.0, 1.0, 0.05, 0.0],
    },
    tones: { red: hex(alert), blue: hex(blue), yellow: hex(YELLOW), amber: hex(t.marker ?? topoContrastColor(accent)), mint: hex(mint) },
  };
}

/**
 * Скин карты для темы. original / modern / mono — статические значения из React-кита;
 * пресеты и пользовательские темы (`custom`) строятся из переданных токенов.
 */
export function topoSkinFor(theme: EvaSkinTheme, tokens: EvaTokens): TopoSkin {
  switch (theme) {
    case 'original':
      return ORIGINAL_SKIN;
    case 'modern':
      return MODERN_SKIN;
    case 'mono':
      return MONO_SKIN;
    default:
      return buildTopoSkin(tokens);
  }
}
