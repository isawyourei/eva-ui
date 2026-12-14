import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Вариант сегмента. */
export interface EvaSegment {
  readonly value: string;
  readonly label: string;
  readonly tone?: 'default' | 'mint' | 'alert';
  readonly disabled?: boolean;
}

/**
 * Сегментированный переключатель (один из вариантов). Работает с `ngModel` / формами.
 * `<eva-segmented [options]="opts" [(ngModel)]="mode" />`.
 */
@Component({
  selector: 'eva-segmented',
  template: `
    <div class="eu-seg" role="radiogroup" [attr.aria-label]="ariaLabel() || null" (keydown)="onKey($event)">
      @for (o of options(); track o.value) {
        <button
          type="button"
          role="radio"
          class="eu-seg-item"
          [attr.aria-checked]="value() === o.value"
          [attr.data-selected]="value() === o.value ? '' : null"
          [attr.data-tone]="o.tone && o.tone !== 'default' ? o.tone : null"
          [tabindex]="value() === o.value || (value() === null && $first) ? 0 : -1"
          [disabled]="isDisabled() || !!o.disabled"
          (click)="select(o.value)"
        >
          {{ o.label }}
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-segmented' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaSegmentedComponent), multi: true }],
})
export class EvaSegmentedComponent implements ControlValueAccessor {
  readonly options = input.required<readonly EvaSegment[]>();
  readonly ariaLabel = input<string>('');

  protected readonly value = signal<string | null>(null);
  protected readonly isDisabled = signal(false);
  private onChange: (v: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected select(v: string): void {
    this.value.set(v);
    this.onChange(v);
    this.onTouched();
  }

  protected onKey(event: KeyboardEvent): void {
    const list = this.options().filter((o) => !o.disabled);
    const index = list.findIndex((o) => o.value === this.value());
    let next = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % list.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + list.length) % list.length;
    else return;
    event.preventDefault();
    this.select(list[next].value);
    queueMicrotask(() => (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-selected]')?.focus());
  }

  writeValue(v: string | null): void {
    this.value.set(v);
  }
  registerOnChange(fn: (v: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean): void {
    this.isDisabled.set(d);
  }
}
