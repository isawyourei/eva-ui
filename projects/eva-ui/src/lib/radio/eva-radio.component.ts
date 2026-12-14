import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EvaRadioGroupComponent } from './eva-radio-group.component';

/** Радиокнопка внутри `eva-radio-group`; подпись — содержимое. */
@Component({
  selector: 'eva-radio',
  template: `
    <label class="eu-radio-row" [class.eva-disabled]="disabled()">
      <button
        type="button"
        role="radio"
        class="eu-radio-btn"
        [attr.aria-checked]="selected()"
        [disabled]="disabled()"
        (click)="group.select(value())"
      >
        @if (selected()) {
          <span class="eu-radio-dot"></span>
        }
      </button>
      <span class="eu-check-label"><ng-content /></span>
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-radio' },
})
export class EvaRadioComponent {
  protected readonly group = inject(EvaRadioGroupComponent);

  /** Значение, которое получит группа при выборе. */
  readonly value = input.required<string>();

  protected readonly selected = computed(() => this.group.value() === this.value());
  protected readonly disabled = computed(() => this.group.isDisabled());
}
