import type { EvaSkinTheme } from '../theme/eva-theme';
import { lighten, mixRgba, rgbaCss, type EvaRgba, type EvaTokens } from '../theme/eva-tokens';

/** Набор цветов и шрифтов одной темы. */
export interface EvaWaveformSkin {
  bg: string;
  cross: string;
  crossWidth: number;
  back: string;
  main: readonly [string, string, string];
  dummy: readonly [string, string];
  trim: readonly [string, string];
  strand: number;
  rail: string;
  railHeight: number;
  scale: string;
  font: string;
}

/** Значения из палитр React-кита (original). */
const ORIGINAL_SKIN: EvaWaveformSkin = {
  bg: '#060405',
  cross: 'rgba(244, 232, 220, 0.72)',
  crossWidth: 1.2,
  back: 'rgba(175, 22, 16, 0.42)',
  main: ['rgba(72, 124, 255, 0.9)', 'rgba(216, 78, 180, 0.9)', 'rgba(248, 96, 36, 0.92)'],
  dummy: ['rgba(94, 227, 155, 0.92)', 'rgba(50, 232, 216, 0.85)'],
  trim: ['rgba(240, 110, 52, 0.65)', 'rgba(227, 28, 24, 0.92)'],
  strand: 1,
  rail: '#f4e8dc',
  railHeight: 3,
  scale: '#f4e8dc',
  font: '700 11px "Barlow Condensed", sans-serif',
};

/** Значения из палитр React-кита (modern). */
const MODERN_SKIN: EvaWaveformSkin = {
  bg: 'transparent',
  cross: 'rgba(159, 159, 169, 0.5)',
  crossWidth: 1,
  back: 'rgba(126, 31, 16, 0.5)',
  main: ['rgba(90, 105, 196, 0.85)', 'rgba(232, 68, 31, 0.8)', 'rgba(213, 180, 101, 0.9)'],
  dummy: ['rgba(158, 156, 150, 0.85)', 'rgba(216, 212, 204, 0.8)'],
  trim: ['rgba(130, 107, 58, 0.8)', 'rgba(224, 54, 28, 0.95)'],
  strand: 0.6,
  rail: '#8c2810',
  railHeight: 1,
  scale: '#9f9fa9',
  font: '500 9px {wide}, sans-serif',
};

/** Значения из палитр React-кита (mono). */
const MONO_SKIN: EvaWaveformSkin = {
  bg: 'transparent',
  cross: 'rgba(156, 156, 156, 0.5)',
  crossWidth: 1,
  back: 'rgba(70, 70, 70, 0.6)',
  main: ['rgba(110, 110, 110, 0.9)', 'rgba(170, 170, 170, 0.85)', 'rgba(240, 240, 240, 0.92)'],
  dummy: ['rgba(140, 140, 140, 0.85)', 'rgba(220, 220, 220, 0.8)'],
  trim: ['rgba(138, 138, 138, 0.8)', 'rgba(255, 255, 255, 0.95)'],
  strand: 0.6,
  rail: '#6a6a6a',
  railHeight: 1,
  scale: '#9c9c9c',
  font: '500 9px {wide}, sans-serif',
};

/** Прозрачный цвет с заданной альфой; подходит для `back` и линий сетки. */
const css = (c: EvaRgba, alpha?: number): string => rgbaCss(c, alpha);

/**
 * Скин волны из токенов темы. Геометрия и шрифт — как у original.
 * main: blue / accent / alert (сигнал, фаза и тревожная полоса); dummy: mint (эталон);
 * trim: смесь alert с accent и alert (смещение и тревога); cross, rail и scale — ink.
 */
export function buildWaveformSkin(t: EvaTokens): EvaWaveformSkin {
  return {
    bg: css(t.bg),
    cross: css(t.ink, 0.72),
    crossWidth: ORIGINAL_SKIN.crossWidth,
    back: css(t.accent, 0.42),
    main: [css(t.blue, 0.9), css(lighten(t.accent, 0.15), 0.9), css(t.alert, 0.92)],
    dummy: [css(t.mint, 0.92), css(lighten(t.mint, 0.1), 0.85)],
    trim: [css(mixRgba(t.alert, t.accent, 0.5), 0.65), css(t.alert, 0.92)],
    strand: ORIGINAL_SKIN.strand,
    rail: css(t.ink),
    railHeight: ORIGINAL_SKIN.railHeight,
    scale: css(t.ink),
    font: ORIGINAL_SKIN.font,
  };
}

/**
 * Скин волны для темы. original / modern / mono — статические значения из React-кита;
 * пресеты и пользовательские темы (`custom`) строятся из переданных токенов.
 */
export function waveformSkinFor(theme: EvaSkinTheme, tokens: EvaTokens): EvaWaveformSkin {
  switch (theme) {
    case 'original':
      return ORIGINAL_SKIN;
    case 'modern':
      return MODERN_SKIN;
    case 'mono':
      return MONO_SKIN;
    default:
      return buildWaveformSkin(tokens);
  }
}
