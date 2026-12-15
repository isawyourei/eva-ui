/** Встроенные темы EVA-UI (структура и палитра из оригинального кита). */
export type EvaTheme = 'original' | 'modern' | 'mono';

/**
 * Тема для скинов canvas-компонентов: встроенная или `custom` (любой пресет, собранный из токенов).
 * Для `custom` скин строится из `--eu-*`, а не берётся из статической таблицы.
 */
export type EvaSkinTheme = EvaTheme | 'custom';

/** Описание темы для переключателя в интерфейсе. */
export interface EvaThemeOption {
  readonly id: EvaTheme;
  readonly label: string;
}

/** Список встроенных тем в порядке показа. */
export const EVA_THEMES: readonly EvaThemeOption[] = [
  { id: 'original', label: 'Original' },
  { id: 'modern', label: 'Modern' },
  { id: 'mono', label: 'Mono' },
];

/** Тема по умолчанию. */
export const EVA_DEFAULT_THEME: EvaTheme = 'original';

/** Проверяет, что строка — идентификатор встроенной темы. */
export function isEvaTheme(value: unknown): value is EvaTheme {
  return EVA_THEMES.some((t) => t.id === value);
}

/**
 * Значение атрибута `data-theme` для CSS EVA-UI.
 * Original в исходных стилях называется `amber`.
 */
export function evaDataTheme(theme: EvaTheme): string {
  return theme === 'original' ? 'amber' : theme;
}

/** Нужен ли атрибут `data-fui` (плоский стиль Modern и Mono). */
export function evaIsFui(theme: EvaTheme): boolean {
  return theme === 'modern' || theme === 'mono';
}
