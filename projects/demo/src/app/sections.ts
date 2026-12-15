import type { Type } from '@angular/core';

/** Описание раздела демо-сайта: адрес `#/id`, заголовок и ленивая загрузка компонента. */
export interface DemoSection {
  /** Идентификатор в хэше: `#/id`. */
  readonly id: string;
  /** Название в боковом меню. */
  readonly title: string;
  /** Короткий список компонентов раздела (подсказка в меню и во введении). */
  readonly hint: string;
  /** Динамический импорт компонента раздела (отдельный lazy-чанк). */
  readonly load: () => Promise<Type<unknown>>;
}

/** Все разделы в порядке показа. */
export const SECTIONS: readonly DemoSection[] = [
  {
    id: 'intro',
    title: 'Введение',
    hint: 'установка, стили, EvaShell, provideEvaTheme',
    load: () => import('./sections/intro-section.component').then((m) => m.IntroSectionComponent),
  },
  {
    id: 'themes',
    title: 'Темы',
    hint: 'встроенные темы, пресеты, редактор, токены',
    load: () => import('./sections/themes-section.component').then((m) => m.ThemesSectionComponent),
  },
  {
    id: 'forms',
    title: 'Кнопки и формы',
    hint: 'button, badge, alert, input, field, switch, checkbox, radio, select, slider…',
    load: () => import('./sections/forms-section.component').then((m) => m.FormsSectionComponent),
  },
  {
    id: 'overlays',
    title: 'Оверлеи',
    hint: 'dialog, alert-dialog, tooltip, popover, toast',
    load: () => import('./sections/overlays-section.component').then((m) => m.OverlaysSectionComponent),
  },
  {
    id: 'content',
    title: 'Навигация и контент',
    hint: 'tabs, accordion, collapsible, card, table, progress, meter',
    load: () => import('./sections/content-section.component').then((m) => m.ContentSectionComponent),
  },
  {
    id: 'data',
    title: 'Данные',
    hint: 'stat-tile, status-plate, level-bars, графики, countdown',
    load: () => import('./sections/data-section.component').then((m) => m.DataSectionComponent),
  },
  {
    id: 'sync',
    title: 'Синхронизация',
    hint: 'scope, phase-plot, offset-strips, EvaSyncModel',
    load: () => import('./sections/sync-section.component').then((m) => m.SyncSectionComponent),
  },
  {
    id: 'diagrams',
    title: 'Схемы',
    hint: 'system-map, flow, connectors',
    load: () => import('./sections/diagrams-section.component').then((m) => m.DiagramsSectionComponent),
  },
  {
    id: 'fields',
    title: 'Поля и карты',
    hint: 'waveform, hex-field, topo-map',
    load: () => import('./sections/fields-section.component').then((m) => m.FieldsSectionComponent),
  },
  {
    id: 'alerts',
    title: 'Тревога',
    hint: 'alert-flash, emergency, emergency-hex',
    load: () => import('./sections/alerts-section.component').then((m) => m.AlertsSectionComponent),
  },
  {
    id: 'sound',
    title: 'Звук',
    hint: 'EvaSfxService',
    load: () => import('./sections/sound-section.component').then((m) => m.SoundSectionComponent),
  },
];

/** Раздел по умолчанию (пустой или неизвестный хэш). */
export const DEFAULT_SECTION_ID = 'intro';

/** Разбирает `location.hash` вида `#/themes` в идентификатор существующего раздела. */
export function sectionIdFromHash(hash: string): string {
  const id = hash.replace(/^#\/?/, '').split(/[/?]/)[0] ?? '';
  return SECTIONS.some((s) => s.id === id) ? id : DEFAULT_SECTION_ID;
}
