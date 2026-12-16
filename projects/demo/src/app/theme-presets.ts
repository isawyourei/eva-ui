import { createEvaTheme, EVA_PRESET_CRIMSON, type EvaThemePreset } from '@isawreirecently/eva-ui';

/** Пресеты демо-сайта поверх встроенных тем: готовый Crimson и две темы, собранные из одного цвета. */
export const DEMO_PRESETS: readonly EvaThemePreset[] = [
  EVA_PRESET_CRIMSON,
  createEvaTheme({ id: 'cyan', label: 'Cyan (из #00c8ff)', accent: '#00c8ff' }),
  createEvaTheme({ id: 'violet', label: 'Violet (из #9b6bff)', accent: '#9b6bff', base: 'modern' }),
];
