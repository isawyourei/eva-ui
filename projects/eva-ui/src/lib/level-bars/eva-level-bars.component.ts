import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

/** Тон колонки (если не задан — красный ниже порога). */
export type EvaGaugeTone = 'mint' | 'amber' | 'red' | 'grey';

/** Колонка диаграммы уровней. */
export interface EvaLevelBarsColumn {
  readonly key: string;
  readonly label?: string;
  readonly value: number;
  /** Верх шкалы колонки; по умолчанию `max` компонента. */
  readonly max?: number;
  readonly tone?: EvaGaugeTone;
}

interface ColumnView {
  readonly key: string;
  readonly label: string;
  readonly ariaLabel: string;
  readonly cells: readonly boolean[];
  readonly bad: boolean;
  readonly custom: 'amber' | 'grey' | null;
  readonly max: number;
  readonly value: number;
  readonly valueText: string;
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Сегментированные столбики с порогом: `<eva-level-bars [columns]="cols" [threshold]="55" />`. */
@Component({
  selector: 'eva-level-bars',
  template: `
    <div role="group" class="eu-mtr eu-mtr-lb" [class.eu-life-box]="box()" [class.eu-mtr-box]="box()" [attr.aria-label]="label() || ariaLabel() || null">
      @if (label() || thresholdLabel()) {
        <div class="eu-life-head" [attr.aria-hidden]="label() ? true : null">
          <span>{{ label() }}</span>
          @if (thresholdLabel()) {
            <span class="eu-txt-alert">{{ thresholdLabel() }}</span>
          }
        </div>
      }
      <div class="eu-mtr-lb-plot">
        @if (limit() !== null && thresholdLine()) {
          <div class="eu-safety-line" [style.bottom.%]="limit()! * 100" aria-hidden="true"></div>
        }
        @for (c of views(); track c.key) {
          <div
            role="meter"
            class="eu-life-segs"
            [attr.aria-label]="c.ariaLabel"
            aria-valuemin="0"
            [attr.aria-valuemax]="c.max"
            [attr.aria-valuenow]="c.value"
            [attr.aria-valuetext]="c.valueText"
            [attr.data-tone]="c.custom"
          >
            @for (lit of c.cells; track $index) {
              <span class="eu-life-seg" [attr.data-lit]="lit" [attr.data-bad]="c.bad" [attr.data-tone]="c.custom"></span>
            }
          </div>
        }
      </div>
      @if (showLabels()) {
        <div class="eu-mtr-lb-labels" aria-hidden="true">
          @for (c of views(); track c.key) {
            <span class="eu-life-lbl" [attr.data-bad]="c.bad" [attr.data-tone]="c.custom">{{ c.label }}</span>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-level-bars' },
})
export class EvaLevelBarsComponent {
  readonly columns = input.required<readonly EvaLevelBarsColumn[]>();
  readonly segments = input(8);
  readonly max = input(100);
  readonly threshold = input<number | null>(null);
  readonly thresholdLine = input(true, { transform: booleanAttribute });
  readonly thresholdLabel = input<string>('');
  readonly label = input<string>('');
  readonly labels = input(true, { transform: booleanAttribute });
  readonly box = input(false, { transform: booleanAttribute });
  readonly ariaLabel = input<string>('');

  protected readonly limit = computed(() => {
    const t = this.threshold();
    return t === null ? null : clamp01(t / (this.max() || 1));
  });

  protected readonly showLabels = computed(() => this.labels() && this.columns().some((c) => !!c.label));

  protected readonly views = computed<readonly ColumnView[]>(() => {
    const n = Math.max(1, Math.round(this.segments()));
    const limit = this.limit();
    return this.columns().map((c) => {
      const colMax = c.max ?? this.max();
      const frac = clamp01(c.value / (colMax || 1));
      const lit = c.value <= 0 ? 0 : Math.max(1, Math.round(frac * n));
      const below = limit !== null && frac < limit;
      const pct = `${Math.round(frac * 100)}%`;
      return {
        key: c.key,
        label: c.label ?? '',
        ariaLabel: c.label ?? c.key,
        cells: Array.from({ length: n }, (_, i) => n - i <= lit),
        bad: c.tone === 'red' || (c.tone === undefined && below),
        custom: c.tone === 'amber' || c.tone === 'grey' ? c.tone : null,
        max: colMax,
        value: Math.min(colMax, Math.max(0, c.value)),
        valueText: below ? `${pct}, below threshold` : pct,
      };
    });
  });
}
