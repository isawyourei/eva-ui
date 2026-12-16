import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { SiteRouter } from '../site/router.service';
import { neighbours } from '../site/site-map';

/** Заголовок страницы: номер, название, кандзи, описание и стрелки к соседним страницам. */
@Component({
  selector: 'app-page-title',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pt">
      <div class="pt-row">
        <h1 class="pt-h1">
          @if (num()) {
            <span class="pt-num">{{ num() }}</span>
          }
          <span class="pt-name">{{ title() }}</span>
          @if (jp()) {
            <span class="pt-jp">{{ jp() }}</span>
          }
        </h1>
        <span class="pt-arrows">
          @if (near().prev; as p) {
            <a class="pt-arrow" [href]="'#/' + p.path" [attr.aria-label]="'Previous: ' + p.title" [title]="p.title">←</a>
          }
          @if (near().next; as n) {
            <a class="pt-arrow" [href]="'#/' + n.path" [attr.aria-label]="'Next: ' + n.title" [title]="n.title">→</a>
          }
        </span>
      </div>
      @if (description()) {
        <p class="pt-desc">{{ description() }}</p>
      }
    </header>
  `,
  styles: `
    :host { display: block; }
    .pt { margin-bottom: 28px; }
    .pt-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
    .pt-h1 { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; font-weight: 400; }
    .pt-num { font: 400 16px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .pt-name { font: 700 42px/1.05 var(--eva-telop), sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: var(--eu-accent); text-shadow: var(--eu-glow); }
    .pt-jp { font: 400 18px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .pt-arrows { display: flex; gap: 6px; flex: none; }
    .pt-arrow { display: grid; place-items: center; width: 32px; height: 32px; font: 400 16px/1 var(--eva-mono), monospace; color: var(--eu-ink); text-decoration: none; border: 1.5px solid var(--eu-border-soft); }
    .pt-arrow:hover { color: var(--eu-accent); border-color: var(--eu-accent); }
    .pt-desc { margin: 12px 0 0; max-width: 78ch; font: 400 14px/1.6 var(--eva-mono), monospace; color: var(--eu-muted); }
  `,
})
export class PageTitleComponent {
  private readonly router = inject(SiteRouter);

  readonly title = input.required<string>();
  readonly num = input<string>('');
  readonly jp = input<string>('');
  readonly description = input<string>('');

  protected readonly near = computed(() => {
    this.router.route();
    return neighbours(this.router.pagePath());
  });
}
