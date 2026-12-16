import { computed, Injectable, signal } from '@angular/core';
import type { ComponentDoc } from '../catalog/types';
import { ALL_PAGES, type SitePage } from './site-map';

/** Запись поискового индекса. */
export interface SearchEntry {
  readonly title: string;
  /** Вторая строка в результатах: раздел и номер. */
  readonly meta: string;
  readonly path: string;
  /** Якорь внутри страницы (пример или секция). */
  readonly anchor: string | null;
  /** Строка для сопоставления, нижний регистр. */
  readonly haystack: string;
  /** Вес записи: страницы выше примеров и свойств. */
  readonly weight: number;
}

function pageEntry(p: SitePage): SearchEntry {
  const meta = [p.section, p.num, p.category].filter(Boolean).join(' · ');
  return {
    title: p.title,
    meta,
    path: p.path,
    anchor: null,
    haystack: [p.title, p.jp, p.category, p.section, p.keywords, p.path].filter(Boolean).join(' ').toLowerCase(),
    weight: 0,
  };
}

/** Индекс страниц без данных компонентов: доступен сразу, не тянет каталог в `main`. */
function buildPageIndex(): readonly SearchEntry[] {
  return ALL_PAGES.map(pageEntry);
}

/** Полный индекс: страницы, примеры и свойства API из каталога `docs` (грузится лениво). */
function buildIndex(DOCS: Readonly<Record<string, ComponentDoc>>): readonly SearchEntry[] {
  const entries: SearchEntry[] = ALL_PAGES.map(pageEntry);
  for (const page of ALL_PAGES) {
    const slug = page.path.split('/')[1];
    const doc = (page.section === 'Components' || page.section === 'Blocks') && slug ? DOCS[slug] : undefined;
    if (!doc) continue;
    for (const ex of doc.examples ?? []) {
      entries.push({
        title: ex.title,
        meta: `${page.title} · Example`,
        path: page.path,
        anchor: `example-${ex.id}`,
        haystack: `${ex.title} ${page.title} ${doc.keywords ?? ''}`.toLowerCase(),
        weight: 2,
      });
    }
    for (const group of doc.api) {
      for (const row of group.rows) {
        entries.push({
          title: `${page.title} · ${row.name}`,
          meta: `${group.title} · API`,
          path: page.path,
          anchor: 'api-reference',
          haystack: `${row.name} ${row.desc} ${page.title} ${group.title}`.toLowerCase(),
          weight: 3,
        });
      }
    }
  }
  return entries;
}

/** Состояние и логика поиска ⌘K. */
@Injectable({ providedIn: 'root' })
export class SearchService {
  /** До загрузки каталога — только страницы; после первого `show()` — полный индекс. */
  private readonly index = signal<readonly SearchEntry[]>(buildPageIndex());
  private catalogRequested = false;
  private readonly isOpen = signal(false);
  /** Диалог открыт. */
  readonly open = this.isOpen.asReadonly();
  /** Текст запроса. */
  readonly query = signal('');

  /** Результаты: все слова запроса должны встретиться; заголовок, начало заголовка и тип записи влияют на порядок. */
  readonly results = computed<readonly SearchEntry[]>(() => {
    const words = this.query().toLowerCase().split(/\s+/).filter(Boolean);
    const index = this.index();
    if (words.length === 0) return index.filter((e) => e.weight === 0).slice(0, 12);
    const scored: { e: SearchEntry; score: number }[] = [];
    for (const e of index) {
      if (!words.every((w) => e.haystack.includes(w))) continue;
      const title = e.title.toLowerCase();
      let score = e.weight * 10;
      if (words.every((w) => title.startsWith(w) || title.includes(` ${w}`))) score -= 6;
      else if (words.every((w) => title.includes(w))) score -= 3;
      scored.push({ e, score });
    }
    return scored
      .sort((a, b) => a.score - b.score)
      .slice(0, 30)
      .map((s) => s.e);
  });

  show(): void {
    this.query.set('');
    this.isOpen.set(true);
    this.loadCatalog();
  }

  /** Подгружает каталог компонентов отдельным чанком (один раз) и перестраивает индекс. */
  loadCatalog(): void {
    if (this.catalogRequested) return;
    this.catalogRequested = true;
    import('../catalog')
      .then((m) => this.index.set(buildIndex(m.DOCS)))
      .catch(() => {
        this.catalogRequested = false;
      });
  }

  hide(): void {
    this.isOpen.set(false);
  }
}
