import type { EvaSkinTheme } from '../theme/eva-theme';
import { darken, lighten, mixRgba, rgbaCss, rgbTriple, type EvaTokens } from '../theme/eva-tokens';

/** Цвета и толщины линий для canvas (canvas не читает CSS). */
export interface EvaHexFieldSkin {
  readonly spreadBg: string;
  readonly spreadWire: string;
  readonly bg: readonly [string, string, string];
  readonly wire: readonly [string, string, string, string];
  readonly wireWidth: number;
  readonly wireAlpha: number;
  readonly operation: readonly [string, string, string];
  readonly breach: readonly [string, string, string];
  readonly bloomOperation: readonly [string, number];
  readonly bloomBreach: readonly [string, number];
  readonly rulerWidth: number;
  readonly rulerAlpha: number;
  readonly grille: readonly [number, number];
}

/** Значения из палитр React-кита (original). */
const ORIGINAL_SKIN: EvaHexFieldSkin = {
  spreadBg: '#050506',
  spreadWire: 'rgba(132, 138, 150, 0.5)',
  bg: ['#08051a', '#04080b', '#051408'],
  wire: ['#2f3ac2', '#1f6192', '#1e8e62', '#2ac448'],
  wireWidth: 1.05,
  wireAlpha: 0.72,
  operation: ['rgba(244, 102, 42, 0.94)', 'rgba(186, 58, 30, 0.72)', 'rgba(96, 28, 18, 0.44)'],
  breach: ['rgba(242, 50, 44, 0.95)', 'rgba(164, 30, 26, 0.76)', 'rgba(76, 17, 17, 0.5)'],
  bloomOperation: ['244, 108, 42', 0.22],
  bloomBreach: ['235, 42, 34', 0.24],
  rulerWidth: 1.5,
  rulerAlpha: 0.92,
  grille: [0.2, 0.1],
};

/** Значения из палитр React-кита (modern). */
const MODERN_SKIN: EvaHexFieldSkin = {
  spreadBg: '#18181b',
  spreadWire: 'rgba(161, 161, 170, 0.32)',
  bg: ['#18181b', '#18181b', '#18181b'],
  wire: ['#5a69c4', '#4b58a8', '#3f4a8f', '#353f7a'],
  wireWidth: 1,
  wireAlpha: 0.55,
  operation: ['rgba(213, 180, 101, 0.96)', 'rgba(224, 54, 28, 0.78)', 'rgba(126, 31, 16, 0.55)'],
  breach: ['rgba(224, 54, 28, 0.96)', 'rgba(150, 38, 19, 0.82)', 'rgba(84, 24, 12, 0.7)'],
  bloomOperation: ['213, 180, 101', 0.08],
  bloomBreach: ['224, 54, 28', 0.12],
  rulerWidth: 1,
  rulerAlpha: 0.9,
  grille: [0, 0],
};

/** Значения из палитр React-кита (mono). */
const MONO_SKIN: EvaHexFieldSkin = {
  spreadBg: '#171717',
  spreadWire: 'rgba(150, 150, 150, 0.4)',
  bg: ['#171717', '#171717', '#171717'],
  wire: ['#6a6a6a', '#5c5c5c', '#505050', '#464646'],
  wireWidth: 1,
  wireAlpha: 0.7,
  operation: ['rgba(240, 240, 240, 0.96)', 'rgba(150, 150, 150, 0.78)', 'rgba(78, 78, 78, 0.6)'],
  breach: ['rgba(255, 255, 255, 0.98)', 'rgba(170, 170, 170, 0.84)', 'rgba(88, 88, 88, 0.7)'],
  bloomOperation: ['255, 255, 255', 0.05],
  bloomBreach: ['255, 255, 255', 0.08],
  rulerWidth: 1,
  rulerAlpha: 0.9,
  grille: [0, 0],
};

/**
 * Скин поля из токенов темы. Геометрия (толщины, сетка, линейка) берётся из original,
 * все цвета — из `--eu-*`:
 * accent → линии сети и оперативная заливка, alert → пробоина, bg/surface → фон и градиент.
 * Оттенки получаются смешиванием акцента с фоном, поэтому тёмная тема остаётся читаемой.
 */
export function buildHexFieldSkin(t: EvaTokens): EvaHexFieldSkin {
  const { accent, alert, bg, surface } = t;
  const css = rgbaCss;
  return {
    spreadBg: css(bg),
    spreadWire: css(accent, 0.28),
    bg: [css(mixRgba(bg, accent, 0.14)), css(mixRgba(bg, accent, 0.05)), css(surface)],
    wire: [css(accent), css(mixRgba(accent, bg, 0.2)), css(mixRgba(accent, bg, 0.4)), css(mixRgba(accent, bg, 0.55))],
    wireWidth: ORIGINAL_SKIN.wireWidth,
    wireAlpha: ORIGINAL_SKIN.wireAlpha,
    operation: [css(lighten(accent, 0.08), 0.95), css(accent, 0.74), css(mixRgba(accent, bg, 0.6), 0.46)],
    breach: [css(alert, 0.95), css(alert, 0.76), css(darken(alert, 0.6), 0.5)],
    bloomOperation: [rgbTriple(lighten(accent, 0.08)), 0.2],
    bloomBreach: [rgbTriple(alert), 0.22],
    rulerWidth: ORIGINAL_SKIN.rulerWidth,
    rulerAlpha: ORIGINAL_SKIN.rulerAlpha,
    grille: ORIGINAL_SKIN.grille,
  };
}

/**
 * Скин поля для темы. original / modern / mono — статические значения из React-кита;
 * пресеты и пользовательские темы (`custom`) строятся из переданных токенов.
 */
export function hexFieldSkinFor(theme: EvaSkinTheme, tokens: EvaTokens): EvaHexFieldSkin {
  switch (theme) {
    case 'original':
      return ORIGINAL_SKIN;
    case 'modern':
      return MODERN_SKIN;
    case 'mono':
      return MONO_SKIN;
    default:
      return buildHexFieldSkin(tokens);
  }
}
