import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PageTitleComponent } from '../shared/page-title.component';

/** Страница 404. */
@Component({
  selector: 'app-stub-page',
  imports: [PageTitleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title [title]="title" [description]="text" />
    <p class="sp-link"><a href="#/docs/introduction">← Back to the docs</a></p>
  `,
  styles: `
    .sp-link a { font: 400 13px/1 var(--eva-mono), monospace; color: var(--eu-accent); }
  `,
})
export class StubPageComponent {
  readonly kind = input<string>('not-found');

  protected readonly title = 'Page not found';
  protected readonly text = 'There is no such page. Try the search (Ctrl K) or the sidebar.';
}
