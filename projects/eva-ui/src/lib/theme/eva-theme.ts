/** Доступные темы EVA-UI. `crimson` — фирменная палитра REI, остальные — из оригинала. */
export type EvaTheme = 'crimson' | 'original' | 'modern' | 'mono';

/** Описание темы для переключателя в интерфейсе. */
export interface EvaThemeOption {
  readonly id: EvaTheme;
  readonly label: string;
}

/** Список тем в порядке показа. */
export const EVA_THEMES: readonly EvaThemeOption[] = [
  { id: 'crimson', label: 'Crimson' },
  { id: 'original', label: 'Original' },
  { id: 'modern', label: 'Modern' },
  { id: 'mono', label: 'Mono' },
];

/** Тема по умолчанию. */
export const EVA_DEFAULT_THEME: EvaTheme = 'crimson';

/** Проверяет, что строка — допустимый идентификатор темы. */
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
