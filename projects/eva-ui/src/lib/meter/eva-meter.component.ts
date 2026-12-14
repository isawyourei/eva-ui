import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import type { EvaGaugeTone } from '../level-bars/eva-level-bars.component';

/** Уровень значения относительно `low` / `high` / `optimum` (как у HTML `<meter>`). */
export type EvaMeterLevel = 'optimum' | 'suboptimal' | 'critical';

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Алгоритм областей HTML `<meter>`. */
export function evaMeterLevel(
  value: number,
  range: { min?: number; max?: number; low?: number | null; high?: number | null; optimum?: number | null },
): EvaMeterLevel {
  const min = range.min ?? 0;
  const max = range.max ?? 100;
  const v = clamp(value, min, max);
  const lo = clamp(range.low ?? min, min, max);
  const hi = clamp(range.high ?? max, lo, max);
  const opt = clamp(range.optimum ?? (min + max) / 2, min, max);
  if (opt < lo) return v <= lo ? 'optimum' : v <= hi ? 'suboptimal' : 'critical';
  if (opt > hi) return v >= hi ? 'optimum' : v >= lo ? 'suboptimal' : 'critical';
  return v >= lo && v <= hi ? 'optimum' : 'suboptimal';
}

const LEVEL_TONE: Record<EvaMeterLevel, EvaGaugeTone> = { optimum: 'mint', suboptimal: 'amber', critical: 'red' };

/** Шкала-показатель: цвет выводится из `low` / `high` / `optimum`, либо задаётся `tone`. */
@Component({
  selector: 'eva-meter',
  template: `
    <div
      role="meter"
      class="eu-progress eu-mtr"
      [class.eu-life-box]="box()"
      [class.eu-mtr-box]="box()"
      [attr.aria-label]="label() ? null : ariaLabel() || 'Meter'"
      [attr.aria-valuemin]="min()"
      [attr.aria-valuemax]="max()"
      [attr.aria-valuenow]="value()"
      [attr.aria-valuetext]="valueText()"
      [attr.data-tone]="resolvedTone()"
      [attr.data-level]="level()"
    >
      @if (label() || showValue()) {
        <div class="eu-prog-head">
          @if (label()) {
            <span class="eu-field-label">{{ label() }}</span>
          }
          @if (showValue()) {
            <span class="eu-ctrl-val eu-mtr-val">{{ valueText() }}</span>
          }
        </div>
      }
      <div class="eu-mtr-rail">
        @if (cells() > 0) {
          <div class="eu-mtr-cells" [attr.data-size]="size() === 'md' ? null : size()">
            @for (c of cellList(); track $index) {
              <span class="eu-mtr-cell" [attr.data-lit]="c ? '' : null"></span>
            }
          </div>
        } @else {
          <div class="eu-prog-track" [attr.data-size]="size() === 'md' ? null : size()">
            <div class="eu-prog-fill eu-mtr-fill" [style.width.%]="percent()"></div>
          </div>
        }
        @if (showMarks()) {
          @for (m of markAt(); track m) {
            <span class="eu-mtr-mark" [style.inset-inline-start.%]="pct(m)" aria-hidden="true"></span>
          }
        }
      </div>
      @if (tickCount() > 0) {
        <div class="eu-mtr-ticks" aria-hidden="true">
          @for (t of tickList(); track t) {
            <span
              class="eu-mtr-tick"
              [attr.data-major]="t === 0 || t === tickCount() || t * 2 === tickCount() ? '' : null"
              [style.inset-inline-start.%]="(t / tickCount()) * 100"
            ></span>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-meter' },
})
export class EvaMeterComponent {
  readonly value = input.required<number>();
  readonly min = input(0);
  readonly max = input(100);
  readonly low = input<number | null>(null);
  readonly high = input<number | null>(null);
  readonly optimum = input<number | null>(null);
  readonly label = input<string>('');
  readonly showValue = input(false, { transform: booleanAttribute });
  /** Своё текстовое представление значения; по умолчанию — проценты. */
  readonly formatValue = input<((value: number, percent: number) => string) | null>(null);
  /** Деления под шкалой: число интервалов (0 — без делений). */
  readonly ticks = input(0);
  /** Число ячеек вместо сплошной полосы (0 — сплошная). */
  readonly segments = input(0);
  readonly tone = input<EvaGaugeTone | null>(null);
  readonly marks = input<boolean | null>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly box = input(false, { transform: booleanAttribute });
  readonly ariaLabel = input<string>('');

  private readonly span = computed(() => this.max() - this.min() || 1);
  protected readonly level = computed(() =>
    evaMeterLevel(this.value(), { min: this.min(), max: this.max(), low: this.low(), high: this.high(), optimum: this.optimum() }),
  );
  protected readonly resolvedTone = computed(() => this.tone() ?? LEVEL_TONE[this.level()]);
  protected readonly percent = computed(() => clamp((this.value() - this.min()) / this.span(), 0, 1) * 100);
  protected readonly valueText = computed(() => {
    const fmt = this.formatValue();
    const p = Math.round(this.percent());
    return fmt ? fmt(this.value(), p) : `${p}%`;
  });
  protected readonly cells = computed(() => Math.max(0, Math.round(this.segments())));
  protected readonly cellList = computed(() => {
    const n = this.cells();
    const lit = Math.round((this.percent() / 100) * n);
    return Array.from({ length: n }, (_, i) => i < lit);
  });
  protected readonly showMarks = computed(() => this.marks() ?? (this.low() !== null || this.high() !== null));
  protected readonly markAt = computed(() =>
    [this.low(), this.high()].filter((n): n is number => n !== null && n > this.min() && n < this.max()),
  );
  protected readonly tickCount = computed(() => Math.max(0, Math.round(this.ticks())));
  protected readonly tickList = computed(() => Array.from({ length: this.tickCount() + 1 }, (_, i) => i));

  protected pct(n: number): number {
    return clamp((n - this.min()) / this.span(), 0, 1) * 100;
  }
}
