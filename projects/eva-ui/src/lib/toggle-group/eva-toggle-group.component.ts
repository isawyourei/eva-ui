import { ChangeDetectionStrategy, Component, booleanAttribute, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Вариант переключателя в группе. */
export interface EvaToggleOption {
  readonly value: string;
  readonly label: string;
}

/**
 * Группа нажимаемых кнопок. Значение — массив выбранных (при `multiple=false` — не более одного).
 * `<eva-toggle-group [options]="opts" multiple [(ngModel)]="selected" />`.
 */
@Component({
  selector: 'eva-toggle-group',
  template: `
    <div class="eu-toggle-group" role="group" [attr.aria-label]="ariaLabel() || null">
      @for (o of options(); track o.value) {
        <button
          type="button"
          class="eu-toggle"
          [attr.aria-pressed]="has(o.value)"
          [attr.data-pressed]="has(o.value) ? '' : null"
          [disabled]="isDisabled()"
          (click)="toggle(o.value)"
        >
          {{ o.label }}
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-toggle-group' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaToggleGroupComponent), multi: true }],
})
export class EvaToggleGroupComponent implements ControlValueAccessor {
  readonly options = input.required<readonly EvaToggleOption[]>();
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly ariaLabel = input<string>('');

  protected readonly value = signal<readonly string[]>([]);
  protected readonly isDisabled = signal(false);
  private onChange: (v: string[]) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected has(v: string): boolean {
    return this.value().includes(v);
  }

  protected toggle(v: string): void {
    const cur = this.value();
    const next = this.has(v) ? cur.filter((x) => x !== v) : this.multiple() ? [...cur, v] : [v];
    this.value.set(next);
    this.onChange([...next]);
    this.onTouched();
  }

  writeValue(v: readonly string[] | null): void {
    this.value.set(v ?? []);
  }
  registerOnChange(fn: (v: string[]) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean): void {
    this.isDisabled.set(d);
  }
}
