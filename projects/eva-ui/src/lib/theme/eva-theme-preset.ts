import type { EvaTheme } from './eva-theme';
import { darken, lighten, mixRgba, normalizeEvaColor, rgbaCss, withAlpha, type EvaRgba } from './eva-tokens';

/** Имена токенов цвета без префикса `--eu-`. */
export type EvaThemeVarName =
  | 'bg'
  | 'surface'
  | 'surface-2'
  | 'accent'
  | 'accent-hover'
  | 'accent-ink'
  | 'border'
  | 'border-soft'
  | 'ink'
  | 'muted'
  | 'mint'
  | 'alert'
  | 'alert-lift'
  | 'blue'
  | 'warn'
  | 'marker'
  | 'glow'
  | 'alert-glow';

/**
 * Готовый пресет темы: набор CSS-переменных `--eu-*`, который накладывается поверх встроенной темы `base`.
 * Создаётся функцией {@link createEvaTheme}.
 */
export interface EvaThemePreset {
  /** Уникальный идентификатор (запоминается в localStorage). */
  readonly id: string;
  /** Название для переключателей. */
  readonly label: string;
  /** Встроенная тема, чью структуру (формы, шрифты, плоский стиль) наследует пресет. */
  readonly base: EvaTheme;
  /** CSS-переменные с префиксом `--eu-`, например `{ '--eu-accent': '#f34161' }`. */
  readonly vars: Readonly<Record<string, string>>;
}

/** Входные данные {@link createEvaTheme}: достаточно акцента, остальное выводится из него. */
export interface EvaThemeInput {
  /** Идентификатор пресета. */
  readonly id: string;
  /** Название (по умолчанию равно `id`). */
  readonly label?: string;
  /** Основной цвет интерфейса (любая CSS-строка цвета). */
  readonly accent: string;
  /** Фон (по умолчанию — почти чёрный с лёгким оттенком акцента). */
  readonly bg?: string;
  /** Цвет текста (по умолчанию — светлый с оттенком акцента). */
  readonly ink?: string;
  /** Цвет «успех / норма». */
  readonly mint?: string;
  /** Цвет тревоги. */
  readonly alert?: string;
  /** Второй ряд данных на графиках. */
  readonly blue?: string;
  /** Цвет предупреждения. */
  readonly warn?: string;
  /** Цвет маркеров на картах; по умолчанию скин берёт цвет, контрастный к акценту. */
  readonly marker?: string;
  /** Встроенная тема-основа (по умолчанию `original`). */
  readonly base?: EvaTheme;
  /** Точечные переопределения любых токенов (значение — готовая CSS-строка). */
  readonly vars?: Partial<Record<EvaThemeVarName, string>>;
}

const BLACK: EvaRgba = [0, 0, 0, 1];
const WHITE: EvaRgba = [255, 255, 255, 1];
const DEFAULT_MINT = '#5ee39b';
const DEFAULT_ALERT = '#e31c18';
const DEFAULT_BLUE = '#4c96ff';
const DEFAULT_WARN = '#d5b465';

/** Разбирает цвет или возвращает запасной; `null` не допускается. */
function colorOr(value: string | undefined, fallback: string): EvaRgba {
  const parsed = value === undefined ? null : normalizeEvaColor(value);
  return parsed ?? (normalizeEvaColor(fallback) as EvaRgba);
}

/** Воспринимаемая яркость 0..1 (для выбора цвета текста на акценте). */
function luma(c: EvaRgba): number {
  return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
}

/**
 * Строит пресет темы из акцента (и, при желании, фона и других цветов).
 * Все производные токены — поверхности, рамки, приглушённый текст, свечение, цвет текста на акценте —
 * вычисляются от заданных цветов, поэтому достаточно `accent`.
 *
 * Бросает ошибку, если `accent` не распознан как цвет.
 *
 * @example
 * const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' });
 * inject(EvaThemeService).setPreset(brand);
 */
export function createEvaTheme(input: EvaThemeInput): EvaThemePreset {
  const accent = normalizeEvaColor(input.accent);
  if (!accent) throw new Error(`createEvaTheme: не удалось разобрать цвет акцента «${input.accent}»`);

  const bg = input.bg ? colorOr(input.bg, '#060405') : mixRgba(BLACK, accent, 0.04);
  const ink = input.ink ? colorOr(input.ink, '#f4e8dc') : mixRgba(WHITE, accent, 0.08);
  const alert = colorOr(input.alert, DEFAULT_ALERT);
  const mint = colorOr(input.mint, DEFAULT_MINT);
  const blue = colorOr(input.blue, DEFAULT_BLUE);
  const warn = colorOr(input.warn, DEFAULT_WARN);

  const computed: Record<Exclude<EvaThemeVarName, 'marker'>, string> = {
    bg: rgbaCss(bg),
    surface: rgbaCss(mixRgba(bg, accent, 0.035)),
    'surface-2': rgbaCss(mixRgba(bg, accent, 0.07)),
    accent: rgbaCss(accent),
    'accent-hover': rgbaCss(lighten(accent, 0.18)),
    'accent-ink': luma(accent) > 0.55 ? rgbaCss(bg) : rgbaCss(WHITE),
    border: rgbaCss(withAlpha(accent, 0.5)),
    'border-soft': rgbaCss(withAlpha(accent, 0.24)),
    ink: rgbaCss(ink),
    muted: rgbaCss(withAlpha(ink, 0.62)),
    mint: rgbaCss(mint),
    alert: rgbaCss(alert),
    'alert-lift': rgbaCss(darken(alert, 0.7)),
    blue: rgbaCss(blue),
    warn: rgbaCss(warn),
    glow: `0 0 12px ${rgbaCss(withAlpha(accent, 0.42))}`,
    'alert-glow': `0 0 14px ${rgbaCss(withAlpha(alert, 0.55))}`,
  };

  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(computed)) {
    vars[`--eu-${name}`] = input.vars?.[name as EvaThemeVarName] ?? value;
  }
  // необязательный токен: без него скин карты сам подберёт контрастный к акценту цвет
  const marker = input.vars?.marker ?? (input.marker ? rgbaCss(colorOr(input.marker, '#ffffff')) : undefined);
  if (marker) vars['--eu-marker'] = marker;

  return { id: input.id, label: input.label ?? input.id, base: input.base ?? 'original', vars };
}

/**
 * Пресет «Crimson»: чёрно-малиновая палитра на структуре Original.
 * Служит примером того, как собирается собственная тема.
 */
export const EVA_PRESET_CRIMSON: EvaThemePreset = createEvaTheme({
  id: 'crimson',
  label: 'Crimson',
  accent: '#f34161',
  bg: '#050505',
  ink: '#ececf1',
  alert: '#ff6a3d',
  marker: '#ffffff',
  vars: {
    surface: '#0e0e10',
    'surface-2': '#171717',
    'accent-hover': '#ff5a78',
    'accent-ink': '#ffffff',
    'border-soft': 'rgba(255, 255, 255, 0.1)',
    'alert-lift': '#3a1208',
    glow: '0 0 14px rgba(243, 65, 97, 0.32)',
    'alert-glow': '0 0 14px rgba(255, 106, 61, 0.55)',
  },
});
