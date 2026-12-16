import { COMPONENT_INDEX, SYNC_BLOCK } from '../catalog/component-index';

/** Разобранный хэш-маршрут демо-сайта. */
export type Route =
  | { readonly kind: 'overview' }
  | { readonly kind: 'docs'; readonly slug: string }
  | { readonly kind: 'typeset' }
  | { readonly kind: 'components' }
  | { readonly kind: 'component'; readonly slug: string }
  | { readonly kind: 'blocks' }
  | { readonly kind: 'block'; readonly slug: string }
  | { readonly kind: 'not-found' };

/** Страница сайта: адрес без `#/`, заголовок и метаданные для сайдбара, pager и поиска. */
export interface SitePage {
  readonly path: string;
  readonly title: string;
  /** Раздел для группировки в поиске. */
  readonly section: 'Docs' | 'Components' | 'Blocks' | 'Typeset' | 'Overview';
  readonly num?: string;
  readonly jp?: string;
  readonly category?: string;
  /** Дополнительные слова для поиска ⌘K. */
  readonly keywords?: string;
}

/** Страницы раздела Docs (Getting started). */
export const DOCS_PAGES: readonly SitePage[] = [
  { path: 'docs/introduction', title: 'Introduction', section: 'Docs', keywords: 'principles about what it is built on' },
  { path: 'docs/installation', title: 'Installation', section: 'Docs', keywords: 'npm pnpm bun styles fonts shell setup' },
  {
    path: 'docs/theming',
    title: 'Theming',
    section: 'Docs',
    keywords: 'tokens --eu css variables preset createEvaTheme crimson editor post-processing original modern mono',
  },
  {
    path: 'docs/motion-and-sound',
    title: 'Motion and Sound',
    section: 'Docs',
    keywords: 'beat easing reduced motion sfx audio EvaSfxService play',
  },
];

export const TYPESET_PAGE: SitePage = { path: 'typeset', title: 'Typeset', section: 'Typeset', keywords: 'typography fonts' };
export const OVERVIEW_PAGE: SitePage = { path: '', title: 'Overview', section: 'Overview' };

/** 42 страницы компонентов в порядке нумерации. */
export const COMPONENT_PAGES: readonly SitePage[] = COMPONENT_INDEX.map((c) => ({
  path: `components/${c.slug}`,
  title: c.name,
  section: 'Components' as const,
  num: c.num,
  jp: c.jp,
  category: c.category,
}));

export const BLOCK_PAGES: readonly SitePage[] = [
  {
    path: `blocks/${SYNC_BLOCK.slug}`,
    title: SYNC_BLOCK.name,
    section: 'Blocks',
    num: SYNC_BLOCK.num,
    jp: SYNC_BLOCK.jp,
    keywords: 'sync block phase locked drifting lost scenario plates',
  },
];

/** Порядок листания (pager): Getting started → Typeset → компоненты. */
export const PAGER_ORDER: readonly SitePage[] = [...DOCS_PAGES, TYPESET_PAGE, ...COMPONENT_PAGES, ...BLOCK_PAGES];

/** Все страницы для поиска ⌘K. */
export const ALL_PAGES: readonly SitePage[] = [
  OVERVIEW_PAGE,
  ...DOCS_PAGES,
  TYPESET_PAGE,
  ...COMPONENT_PAGES,
  ...BLOCK_PAGES,
];

/** Старые адреса демо v1 → новые (чтобы сохранённые ссылки не вели в пустоту). */
const LEGACY: Readonly<Record<string, string>> = {
  intro: 'docs/introduction',
  themes: 'docs/theming',
  forms: 'components/button',
  overlays: 'components/dialog',
  content: 'components/accordion',
  data: 'components/area-chart',
  sync: 'components/scope',
  diagrams: 'components/system-map',
  fields: 'components/hex-field',
  alerts: 'components/alert-flash',
  sound: 'docs/motion-and-sound',
};

/** Путь из `location.hash` вида `#/docs/theming?x=1` → `docs/theming`. */
export function pathFromHash(hash: string): string {
  const raw = hash.replace(/^#\/?/, '').split('?')[0] ?? '';
  const path = raw.replace(/\/+$/, '');
  return LEGACY[path] ?? path;
}

/** Разбирает хэш в маршрут. Неизвестные адреса дают `not-found`. */
export function parseHash(hash: string): Route {
  const path = pathFromHash(hash);
  const [head, slug] = path.split('/');
  switch (head) {
    case '':
      return { kind: 'overview' };
    case 'docs':
      return DOCS_PAGES.some((p) => p.path === path) ? { kind: 'docs', slug: slug ?? '' } : { kind: 'not-found' };
    case 'typeset':
      return { kind: 'typeset' };
    case 'components':
      if (!slug) return { kind: 'components' };
      return COMPONENT_INDEX.some((c) => c.slug === slug) ? { kind: 'component', slug } : { kind: 'not-found' };
    case 'blocks':
      if (!slug) return { kind: 'blocks' };
      return slug === SYNC_BLOCK.slug ? { kind: 'block', slug } : { kind: 'not-found' };
    default:
      return { kind: 'not-found' };
  }
}

/** Путь страницы (для сайдбара, pager и поиска), соответствующий маршруту; `null` у индексов и 404. */
export function pagePathOf(route: Route): string | null {
  switch (route.kind) {
    case 'overview':
      return '';
    case 'docs':
      return `docs/${route.slug}`;
    case 'typeset':
      return 'typeset';
    case 'component':
      return `components/${route.slug}`;
    case 'block':
      return `blocks/${route.slug}`;
    case 'components':
      return 'components';
    case 'blocks':
      return 'blocks';
    default:
      return null;
  }
}

/** Соседние страницы в порядке листания. */
export function neighbours(path: string | null): { prev: SitePage | null; next: SitePage | null } {
  const i = PAGER_ORDER.findIndex((p) => p.path === path);
  if (i < 0) return { prev: null, next: null };
  return { prev: PAGER_ORDER[i - 1] ?? null, next: PAGER_ORDER[i + 1] ?? null };
}
