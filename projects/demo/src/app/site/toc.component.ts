import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { SiteRouter } from './router.service';

/** Пункт оглавления: заголовок страницы h2/h3 с `id`. */
interface TocItem {
  readonly id: string;
  readonly text: string;
  readonly level: 2 | 3;
}

/**
 * Правая колонка «On this page»: собирается из заголовков `h2[id]`/`h3[id]` внутри `.page`,
 * пересобирается при изменении DOM (страницы грузятся лениво), подсвечивает активный пункт при прокрутке.
 */
@Component({
  selector: 'app-toc',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items().length > 1) {
      <nav class="toc" aria-label="On this page">
        <p class="toc-title">On this page</p>
        @for (it of items(); track it.id) {
          <a
            class="toc-link"
            [class.toc-sub]="it.level === 3"
            [class.toc-on]="it.id === active()"
            [href]="'#/' + (path() ?? '')"
            (click)="jump($event, it.id)"
            >{{ it.text }}</a
          >
        }
      </nav>
    }
  `,
  styles: `
    :host { display: block; }
    .toc { position: sticky; top: 76px; display: flex; flex-direction: column; gap: 2px; padding-left: 14px; border-left: 1.5px solid var(--eu-border-soft); max-height: calc(100dvh - 96px); overflow-y: auto; }
    .toc-title { margin: 0 0 8px; font: 700 12px/1 var(--eva-mono), monospace; letter-spacing: 0.14em; text-transform: uppercase; color: var(--eu-muted); }
    .toc-link { padding: 4px 0; font: 400 12.5px/1.35 var(--eva-mono), monospace; color: var(--eu-muted); text-decoration: none; }
    .toc-link:hover { color: var(--eu-ink); }
    .toc-sub { padding-left: 12px; }
    .toc-on { color: var(--eu-accent); }
  `,
})
export class TocComponent {
  private readonly router = inject(SiteRouter);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly items = signal<readonly TocItem[]>([]);
  protected readonly active = signal<string>('');

  private raf = 0;
  private headings: HTMLElement[] = [];

  protected path(): string | null {
    return this.router.pagePath();
  }

  constructor() {
    const scan = (): void => {
      this.raf = 0;
      const root = document.querySelector('.page');
      this.headings = root ? Array.from(root.querySelectorAll<HTMLElement>('h2[id], h3[id]')) : [];
      const next: TocItem[] = this.headings.map((h) => ({
        id: h.id,
        text: (h.dataset['toc'] ?? h.textContent ?? '').trim(),
        level: h.tagName === 'H3' ? 3 : 2,
      }));
      const prev = this.items();
      const same = prev.length === next.length && prev.every((p, i) => p.id === next[i]?.id && p.text === next[i]?.text);
      if (!same) this.items.set(next);
      this.updateActive();
    };
    const schedule = (): void => {
      if (!this.raf) this.raf = requestAnimationFrame(scan);
    };
    const mo = new MutationObserver(schedule);
    const main = document.querySelector('main') ?? document.body;
    mo.observe(main, { childList: true, subtree: true });
    window.addEventListener('scroll', this.onScroll, { passive: true });
    schedule();
    inject(DestroyRef).onDestroy(() => {
      mo.disconnect();
      window.removeEventListener('scroll', this.onScroll);
      if (this.raf) cancelAnimationFrame(this.raf);
    });
    void this.host;
  }

  private readonly onScroll = (): void => this.updateActive();

  /** Активный — последний заголовок, который уже поднялся выше «линии чтения». */
  private updateActive(): void {
    let current = this.headings[0]?.id ?? '';
    for (const h of this.headings) {
      if (h.getBoundingClientRect().top <= 120) current = h.id;
      else break;
    }
    if (current !== this.active()) this.active.set(current);
  }

  protected jump(event: Event, id: string): void {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }
}
