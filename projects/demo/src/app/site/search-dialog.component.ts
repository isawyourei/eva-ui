import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { SearchService, type SearchEntry } from './search.service';
import { SiteRouter } from './router.service';

/** Окно поиска ⌘K / Ctrl+K: стрелки, Enter, Esc. Индекс — каталог страниц и компонентов. */
@Component({
  selector: 'app-search-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    @if (search.open()) {
      <div class="sd-back" (pointerdown)="search.hide()"></div>
      <div class="sd" role="dialog" aria-modal="true" aria-label="Search">
        <input
          #field
          class="sd-input"
          type="text"
          placeholder="Search pages, components, props…"
          autocomplete="off"
          spellcheck="false"
          [value]="search.query()"
          (input)="onInput($event)"
        />
        <ul class="sd-list" role="listbox">
          @for (r of search.results(); track $index) {
            <li role="option" [attr.aria-selected]="$index === cursor()">
              <a
                class="sd-item"
                [class.sd-on]="$index === cursor()"
                [href]="'#/' + r.path"
                (click)="pick($event, r)"
                (pointermove)="cursor.set($index)"
              >
                <span class="sd-title">{{ r.title }}</span>
                <span class="sd-meta">{{ r.meta }}</span>
              </a>
            </li>
          } @empty {
            <li class="sd-none">No matches</li>
          }
        </ul>
        <p class="sd-hint">↑↓ navigate · Enter open · Esc close</p>
      </div>
    }
  `,
  styles: `
    .sd-back { position: fixed; inset: 0; z-index: 90; background: color-mix(in srgb, var(--eu-bg) 70%, transparent); }
    .sd { position: fixed; z-index: 91; top: 12vh; left: 50%; transform: translateX(-50%); width: min(620px, calc(100vw - 24px)); display: flex; flex-direction: column; background: var(--eu-surface); border: 1.5px solid var(--eu-accent); box-shadow: var(--eu-glow); }
    .sd-input { padding: 14px 16px; font: 400 15px/1 var(--eva-mono), monospace; color: var(--eu-ink); background: var(--eu-bg); border: 0; border-bottom: 1.5px solid var(--eu-border-soft); outline: none; }
    .sd-list { margin: 0; padding: 6px 0; list-style: none; max-height: min(52vh, 420px); overflow-y: auto; }
    .sd-item { display: flex; justify-content: space-between; gap: 16px; padding: 9px 16px; text-decoration: none; color: var(--eu-ink); }
    .sd-on { background: var(--eu-surface-2); box-shadow: inset 3px 0 0 var(--eu-accent); }
    .sd-title { font: 400 14px/1.3 var(--eva-mono), monospace; }
    .sd-meta { flex: none; font: 400 11px/1.3 var(--eva-mono), monospace; letter-spacing: 0.08em; color: var(--eu-muted); text-transform: uppercase; }
    .sd-none { padding: 14px 16px; font: 400 13px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .sd-hint { margin: 0; padding: 8px 16px; font: 400 11px/1 var(--eva-mono), monospace; letter-spacing: 0.08em; color: var(--eu-muted); border-top: 1.5px solid var(--eu-border-soft); }
  `,
})
export class SearchDialogComponent {
  protected readonly search = inject(SearchService);
  private readonly router = inject(SiteRouter);
  protected readonly cursor = signal(0);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  constructor() {
    effect(() => {
      const el = this.field()?.nativeElement;
      if (el) el.focus();
    });
  }

  protected onInput(e: Event): void {
    this.search.query.set((e.target as HTMLInputElement).value);
    this.cursor.set(0);
  }

  protected pick(event: Event, r: SearchEntry): void {
    event.preventDefault();
    this.search.hide();
    this.router.go(r.path, r.anchor);
  }

  protected onKey(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (this.search.open()) this.search.hide();
      else this.search.show();
      return;
    }
    if (!this.search.open()) return;
    const count = this.search.results().length;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.search.hide();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.cursor.set(count ? (this.cursor() + 1) % count : 0);
      this.keepVisible();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.cursor.set(count ? (this.cursor() - 1 + count) % count : 0);
      this.keepVisible();
    } else if (e.key === 'Enter') {
      const r = this.search.results()[this.cursor()];
      if (r) {
        e.preventDefault();
        this.search.hide();
        this.router.go(r.path, r.anchor);
      }
    }
  }

  private keepVisible(): void {
    requestAnimationFrame(() => document.querySelector('.sd-on')?.scrollIntoView({ block: 'nearest' }));
  }
}
