import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Тон индикатора прогресса. */
export type EvaProgressTone = 'accent' | 'amber' | 'red' | 'grey' | 'mint';

/**
 * Полоса прогресса. Без `value` — неопределённое состояние (бегущая полоса).
 * `<eva-progress label="Импорт" [value]="42" />`.
 */
@Component({
  selector: 'eva-progress',
  template: `
    <div class="eu-progress eu-mtr" [attr.data-tone]="tone() === 'accent' ? null : tone()">
      @if (label()) {
        <div class="eu-prog-head">
          <span class="eu-field-label">{{ label() }}</span>
          @if (value() !== null) {
            <span class="eu-ctrl-val eu-mtr-val">{{ percent() }}%</span>
          }
        </div>
      }
      <div
        class="eu-prog-track"
        role="progressbar"
        [attr.aria-label]="label() || null"
        [attr.aria-valuemin]="0"
        [attr.aria-valuemax]="100"
        [attr.aria-valuenow]="value() === null ? null : percent()"
        [attr.data-size]="size() === 'md' ? null : size()"
        [attr.data-indeterminate]="value() === null ? '' : null"
      >
        <div
          class="eu-prog-fill eu-mtr-fill"
          [style.width.%]="value() === null ? null : percent()"
          [attr.data-indeterminate]="value() === null ? '' : null"
        ></div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-progress' },
})
export class EvaProgressComponent {
  /** Значение 0–100; `null` — неопределённый прогресс. */
  readonly value = input<number | null>(null);
  readonly label = input<string>('');
  readonly tone = input<EvaProgressTone>('accent');
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly percent = computed(() => Math.round(Math.min(100, Math.max(0, this.value() ?? 0))));
}
