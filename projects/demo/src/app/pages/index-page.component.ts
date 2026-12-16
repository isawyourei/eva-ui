import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CATEGORY_ORDER, COMPONENT_INDEX, SYNC_BLOCK, type ComponentIndexEntry } from '../catalog/component-index';
import { PageTitleComponent } from '../shared/page-title.component';

/** Индекс компонентов (по категориям) или блоков: карточки `NN · Категория · Название · кандзи`. */
@Component({
  selector: 'app-index-page',
  imports: [PageTitleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title
      [title]="kind() === 'blocks' ? 'Blocks' : 'Components'"
      [description]="kind() === 'blocks' ? 'Larger compositions built from the library components.' : '42 components in five categories.'"
    />
    @for (g of groups(); track g.title) {
      @if (g.title) {
        <h2 class="ix-h2" [id]="g.title.toLowerCase()">{{ g.title }} <span class="ix-count">{{ g.items.length }}</span></h2>
      }
      <div class="ix-grid">
        @for (c of g.items; track c.slug) {
          <a class="ix-card" [href]="'#/' + (kind() === 'blocks' ? 'blocks' : 'components') + '/' + c.slug">
            <span class="ix-top"><span class="ix-num">{{ c.num }}</span><span class="ix-cat">{{ c.category }}</span></span>
            <span class="ix-name">{{ c.name }}</span>
            <span class="ix-jp">{{ c.jp }}</span>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .ix-h2 { margin: 34px 0 12px; font: 700 22px/1 var(--eva-telop), sans-serif; letter-spacing: 0.1em; text-transform: uppercase; color: var(--eu-ink); scroll-margin-top: 76px; }
    .ix-count { margin-left: 8px; font: 400 13px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ix-grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
    .ix-card { display: flex; flex-direction: column; gap: 8px; padding: 14px; text-decoration: none; background: var(--eu-surface); border: 1.5px solid var(--eu-border-soft); }
    .ix-card:hover { border-color: var(--eu-accent); box-shadow: var(--eu-glow); }
    .ix-top { display: flex; justify-content: space-between; font: 400 11px/1 var(--eva-mono), monospace; letter-spacing: 0.1em; text-transform: uppercase; color: var(--eu-muted); }
    .ix-name { font: 700 20px/1.1 var(--eva-telop), sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: var(--eu-accent); }
    .ix-jp { font: 400 13px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
  `,
})
export class IndexPageComponent {
  readonly kind = input<'components' | 'blocks'>('components');

  protected readonly groups = computed<readonly { title: string; items: readonly ComponentIndexEntry[] }[]>(() =>
    this.kind() === 'blocks'
      ? [{ title: '', items: [SYNC_BLOCK] }]
      : CATEGORY_ORDER.map((title) => ({ title, items: COMPONENT_INDEX.filter((c) => c.category === title) })),
  );
}
