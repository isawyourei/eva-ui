import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SiteRouter } from './router.service';
import { neighbours } from './site-map';

/** Pager внизу страницы и стрелки у заголовка: предыдущая и следующая страницы в порядке сайдбара. */
@Component({
  selector: 'app-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let n = near();
    <nav class="pg" aria-label="Pager">
      @if (n.prev; as p) {
        <a class="pg-link" [href]="'#/' + p.path" rel="prev">
          <span class="pg-dir">← Previous</span>
          <span class="pg-name">{{ p.num ? p.num + ' · ' : '' }}{{ p.title }}</span>
        </a>
      } @else {
        <span></span>
      }
      @if (n.next; as x) {
        <a class="pg-link pg-next" [href]="'#/' + x.path" rel="next">
          <span class="pg-dir">Next →</span>
          <span class="pg-name">{{ x.num ? x.num + ' · ' : '' }}{{ x.title }}</span>
        </a>
      }
    </nav>
  `,
  styles: `
    :host { display: block; }
    .pg { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 56px; padding-top: 20px; border-top: 1.5px solid var(--eu-border-soft); }
    .pg-link { display: flex; flex-direction: column; gap: 6px; padding: 12px 16px; text-decoration: none; border: 1.5px solid var(--eu-border-soft); background: var(--eu-surface); }
    .pg-link:hover { border-color: var(--eu-accent); }
    .pg-next { text-align: right; grid-column: 2; }
    .pg-dir { font: 400 11px/1 var(--eva-mono), monospace; letter-spacing: 0.14em; text-transform: uppercase; color: var(--eu-muted); }
    .pg-name { font: 700 18px/1.15 var(--eva-telop), sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: var(--eu-accent); }
  `,
})
export class PagerComponent {
  private readonly router = inject(SiteRouter);
  protected readonly near = computed(() => {
    this.router.route();
    return neighbours(this.router.pagePath());
  });
}
