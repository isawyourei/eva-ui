import { ChangeDetectionStrategy, Component, forwardRef, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Группа радиокнопок со значением типа string. Поддерживает `ngModel` и реактивные формы:
 * `<eva-radio-group [(ngModel)]="mode"><eva-radio value="a">A</eva-radio>…</eva-radio-group>`.
 */
@Component({
  selector: 'eva-radio-group',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eu-radio-group', role: 'radiogroup' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaRadioGroupComponent), multi: true }],
})
export class EvaRadioGroupComponent implements ControlValueAccessor {
  /** Выбранное значение (читается дочерними `eva-radio`). */
  readonly value = signal<string | null>(null);

  /** Отключена ли вся группа. */
  readonly isDisabled = signal(false);

  private onChange: (value: string | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  /** Выбор значения из дочерней радиокнопки. */
  select(value: string): void {
    if (this.isDisabled() || this.value() === value) return;
    this.value.set(value);
    this.onChange(value);
    this.onTouched();
  }

  writeValue(value: string | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled);
  }
}
