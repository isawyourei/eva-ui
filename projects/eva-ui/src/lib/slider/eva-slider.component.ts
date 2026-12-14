import { ChangeDetectionStrategy, Component, ElementRef, computed, forwardRef, inject, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Ползунок. Перетаскивание мышью/касанием, стрелки, Home/End, PageUp/PageDown.
 * `<eva-slider [min]="0" [max]="100" [(ngModel)]="volume" ariaLabel="Громкость" />`.
 */
@Component({
  selector: 'eva-slider',
  template: `
    <div class="eu-slider">
      <div
        class="eu-slider-ctrl"
        (pointerdown)="down($event)"
        (pointermove)="move($event)"
        (pointerup)="up($event)"
        (pointercancel)="up($event)"
      >
        <div class="eu-slider-track">
          <div class="eu-slider-fill" [style.width.%]="percent()"></div>
          <div
            class="eu-slider-thumb"
            role="slider"
            [tabindex]="isDisabled() ? -1 : 0"
            [attr.aria-label]="ariaLabel() || null"
            [attr.aria-valuemin]="min()"
            [attr.aria-valuemax]="max()"
            [attr.aria-valuenow]="value()"
            [attr.aria-disabled]="isDisabled() || null"
            [style.left.%]="percent()"
            (keydown)="key($event)"
            (blur)="onTouched()"
          ></div>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-slider' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaSliderComponent), multi: true }],
})
export class EvaSliderComponent implements ControlValueAccessor {
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(1);
  readonly ariaLabel = input<string>('');

  protected readonly value = signal(0);
  protected readonly isDisabled = signal(false);
  protected readonly percent = computed(() => {
    const span = this.max() - this.min();
    return span <= 0 ? 0 : ((this.value() - this.min()) / span) * 100;
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private dragging = false;
  private onChange: (v: number) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  private clamp(v: number): number {
    const step = this.step() || 1;
    const snapped = Math.round((v - this.min()) / step) * step + this.min();
    return Math.min(this.max(), Math.max(this.min(), Number(snapped.toFixed(6))));
  }

  private commit(v: number): void {
    const next = this.clamp(v);
    if (next === this.value()) return;
    this.value.set(next);
    this.onChange(next);
  }

  private fromPointer(event: PointerEvent): void {
    const track = this.host.nativeElement.querySelector<HTMLElement>('.eu-slider-track');
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    this.commit(this.min() + ratio * (this.max() - this.min()));
  }

  protected down(event: PointerEvent): void {
    if (this.isDisabled()) return;
    this.dragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.fromPointer(event);
    this.host.nativeElement.querySelector<HTMLElement>('[role=slider]')?.focus();
  }

  protected move(event: PointerEvent): void {
    if (this.dragging) this.fromPointer(event);
  }

  protected up(event: PointerEvent): void {
    this.dragging = false;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  }

  protected key(event: KeyboardEvent): void {
    if (this.isDisabled()) return;
    const step = this.step() || 1;
    const big = Math.max(step, (this.max() - this.min()) / 10);
    const v = this.value();
    const map: Record<string, number> = {
      ArrowRight: v + step, ArrowUp: v + step, ArrowLeft: v - step, ArrowDown: v - step,
      PageUp: v + big, PageDown: v - big, Home: this.min(), End: this.max(),
    };
    if (!(event.key in map)) return;
    event.preventDefault();
    this.commit(map[event.key]);
    this.onTouched();
  }

  writeValue(v: number | null): void {
    this.value.set(typeof v === 'number' ? this.clamp(v) : this.min());
  }
  registerOnChange(fn: (v: number) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean): void {
    this.isDisabled.set(d);
  }
}
