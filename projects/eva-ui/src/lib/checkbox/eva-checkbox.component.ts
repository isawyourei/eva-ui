import { ChangeDetectionStrategy, Component, forwardRef, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Флажок с подписью (подпись — содержимое). Поддерживает `ngModel` и реактивные формы:
 * `<eva-checkbox [(ngModel)]="agree">Согласен</eva-checkbox>`.
 */
@Component({
  selector: 'eva-checkbox',
  template: `
    <label class="eu-check-row" [class.eva-disabled]="isDisabled()">
      <button
        type="button"
        role="checkbox"
        class="eu-check-box"
        [attr.aria-checked]="checked()"
        [disabled]="isDisabled()"
        (click)="toggle()"
        (blur)="touched()"
      >
        @if (checked()) {
          <span class="eu-check-ind" aria-hidden="true">■</span>
        }
      </button>
      <span class="eu-check-label"><ng-content /></span>
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-checkbox' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaCheckboxComponent), multi: true }],
})
export class EvaCheckboxComponent implements ControlValueAccessor {
  protected readonly checked = signal(false);
  protected readonly isDisabled = signal(false);

  private onChange: (value: boolean) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected toggle(): void {
    const next = !this.checked();
    this.checked.set(next);
    this.onChange(next);
  }

  protected touched(): void {
    this.onTouched();
  }

  writeValue(value: boolean | null): void {
    this.checked.set(!!value);
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled);
  }
}
