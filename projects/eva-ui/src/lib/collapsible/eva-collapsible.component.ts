import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/** Сворачиваемый блок: `<eva-collapsible heading="Подробности" [(open)]="open">…</eva-collapsible>`. */
@Component({
  selector: 'eva-collapsible',
  template: `
    <div class="eu-collapsible">
      <div class="eu-coll-head">
        <div>
          @if (jp()) {
            <div class="eu-coll-jp">{{ jp() }}</div>
          }
          <div class="eu-coll-title">{{ heading() }}</div>
        </div>
        <button
          type="button"
          class="eu-btn"
          [attr.aria-expanded]="open()"
          (click)="open.set(!open())"
        >
          {{ open() ? closeLabel() : openLabel() }}
        </button>
      </div>
      @if (open()) {
        <div class="eu-coll-panel"><ng-content /></div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-collapsible' },
})
export class EvaCollapsibleComponent {
  readonly heading = input.required<string>();
  readonly jp = input<string>('');
  readonly open = model(false);
  readonly openLabel = input('Open');
  readonly closeLabel = input('Close');
}
