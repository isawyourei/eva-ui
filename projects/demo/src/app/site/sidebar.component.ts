import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SiteRouter } from './router.service';
import { BLOCK_PAGES, COMPONENT_PAGES, DOCS_PAGES } from './site-map';

/** Левый сайдбар: SECTIONS, GETTING STARTED, COMPONENTS (42), BLOCKS. Секции сворачиваются, активная страница отмечена `▶`. */
@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="sb" aria-label="Site">
      <section class="sb-sec">
        <button type="button" class="sb-head" [attr.aria-expanded]="!shut()['sections']" (click)="flip('sections')">
          <span>Sections</span><span class="sb-caret">{{ shut()['sections'] ? '+' : '−' }}</span>
        </button>
        @if (!shut()['sections']) {
          @for (s of sections; track s.href) {
            <a class="sb-link" [class.sb-on]="s.id === top()" [href]="s.href">
              <span class="sb-mark">{{ s.id === top() ? '▶' : '' }}</span>{{ s.label }}
            </a>
          }
        }
      </section>

      <section class="sb-sec">
        <button type="button" class="sb-head" [attr.aria-expanded]="!shut()['start']" (click)="flip('start')">
          <span>Getting started</span><span class="sb-caret">{{ shut()['start'] ? '+' : '−' }}</span>
        </button>
        @if (!shut()['start']) {
          @for (p of docs; track p.path) {
            <a class="sb-link" [class.sb-on]="p.path === path()" [href]="'#/' + p.path">
              <span class="sb-mark">{{ p.path === path() ? '▶' : '' }}</span>{{ p.title }}
            </a>
          }
          <a class="sb-link" [class.sb-on]="path() === 'typeset'" href="#/typeset">
            <span class="sb-mark">{{ path() === 'typeset' ? '▶' : '' }}</span>Typeset
          </a>
        }
      </section>

      <section class="sb-sec">
        <button type="button" class="sb-head" [attr.aria-expanded]="!shut()['components']" (click)="flip('components')">
          <span>Components (42)</span><span class="sb-caret">{{ shut()['components'] ? '+' : '−' }}</span>
        </button>
        @if (!shut()['components']) {
          @for (p of components; track p.path) {
            <a class="sb-link" [class.sb-on]="p.path === path()" [href]="'#/' + p.path">
              <span class="sb-mark">{{ p.path === path() ? '▶' : '' }}</span>
              <span class="sb-num">{{ p.num }}</span>
              <span class="sb-name">{{ p.title }}</span>
              <span class="sb-jp">{{ p.jp }}</span>
            </a>
          }
        }
      </section>

      <section class="sb-sec">
        <button type="button" class="sb-head" [attr.aria-expanded]="!shut()['blocks']" (click)="flip('blocks')">
          <span>Blocks (1)</span><span class="sb-caret">{{ shut()['blocks'] ? '+' : '−' }}</span>
        </button>
        @if (!shut()['blocks']) {
          @for (p of blocks; track p.path) {
            <a class="sb-link" [class.sb-on]="p.path === path()" [href]="'#/' + p.path">
              <span class="sb-mark">{{ p.path === path() ? '▶' : '' }}</span>
              <span class="sb-num">{{ p.num }}</span>
              <span class="sb-name">{{ p.title }}</span>
              <span class="sb-jp">{{ p.jp }}</span>
            </a>
          }
        }
      </section>
    </nav>
  `,
  styles: `
    :host { display: block; }
    .sb { padding: 14px 0 40px; }
    .sb-sec { margin-bottom: 8px; }
    .sb-head { display: flex; width: 100%; justify-content: space-between; align-items: center; padding: 8px 18px; font: 700 12px/1 var(--eva-mono), monospace; letter-spacing: 0.16em; text-transform: uppercase; color: var(--eu-muted); background: none; border: 0; cursor: pointer; }
    .sb-head:hover { color: var(--eu-ink); }
    .sb-link { display: flex; align-items: baseline; gap: 8px; padding: 5px 18px 5px 8px; font: 400 13px/1.3 var(--eva-mono), monospace; color: var(--eu-ink); text-decoration: none; }
    .sb-link:hover { background: var(--eu-surface-2); }
    .sb-on { color: var(--eu-accent); background: var(--eu-surface-2); }
    .sb-mark { flex: none; width: 12px; font-size: 9px; text-align: center; color: var(--eu-accent); }
    .sb-num { flex: none; color: var(--eu-muted); }
    .sb-name { flex: 1; min-width: 0; }
    .sb-jp { flex: none; font-size: 11px; color: var(--eu-muted); }
  `,
})
export class SidebarComponent {
  private readonly router = inject(SiteRouter);

  protected readonly docs = DOCS_PAGES;
  protected readonly components = COMPONENT_PAGES;
  protected readonly blocks = BLOCK_PAGES;
  protected readonly sections = [
    { id: 'docs', label: 'Docs', href: '#/docs/introduction' },
    { id: 'components', label: 'Components', href: '#/components' },
    { id: 'blocks', label: 'Blocks', href: '#/blocks' },
    { id: 'typeset', label: 'Typeset', href: '#/typeset' },
    { id: 'overview', label: 'Overview', href: '#/' },
  ] as const;

  protected readonly shut = signal<Readonly<Record<string, boolean>>>({});

  protected readonly path = computed(() => {
    this.router.route();
    return this.router.pagePath();
  });

  /** Верхний раздел текущей страницы для подсветки в SECTIONS. */
  protected readonly top = computed(() => {
    const k = this.router.route().kind;
    if (k === 'overview') return 'overview';
    if (k === 'docs') return 'docs';
    if (k === 'typeset') return 'typeset';
    if (k === 'components' || k === 'component') return 'components';
    if (k === 'blocks' || k === 'block') return 'blocks';
    return '';
  });

  protected flip(id: string): void {
    this.shut.update((s) => ({ ...s, [id]: !s[id] }));
  }
}
