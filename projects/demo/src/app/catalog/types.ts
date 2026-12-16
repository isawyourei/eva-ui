/** Строка таблицы API Reference. */
export interface ApiRow {
  readonly name: string;
  readonly type: string;
  readonly def: string;
  readonly desc: string;
}

/** Группа строк API (одна таблица): например, отдельный компонент или директива. */
export interface ApiGroup {
  /** Заголовок таблицы (обычно селектор). */
  readonly title: string;
  readonly rows: readonly ApiRow[];
}

/**
 * Ключ превью вида `группа:имя`, например `inputs:button`.
 * Группа выбирает ленивый файл превью (`previews/registry.ts`), имя — компонент в нём.
 */
export type PreviewKey = string;

/** Пример на странице компонента: заголовок, превью и код. */
export interface ExampleDoc {
  /** Якорь (`id` заголовка в TOC). */
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly preview: PreviewKey;
  readonly code: string;
}

/** Данные страницы компонента: из них строятся страница, TOC и поиск ⌘K. */
export interface ComponentDoc {
  readonly slug: string;
  readonly description: string;
  /** Что импортировать из `@isawreirecently/eva-ui` (символы для `imports: [...]`). */
  readonly symbols: readonly string[];
  /** Основное превью и код вкладки Code. */
  readonly preview: PreviewKey;
  readonly code: string;
  /** Блок Usage: минимальный шаблон + класс. */
  readonly usage: string;
  readonly examples?: readonly ExampleDoc[];
  readonly api: readonly ApiGroup[];
  /** Дополнительные слова для поиска. */
  readonly keywords?: string;
}
