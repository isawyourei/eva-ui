import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Переключатель вкл / выкл. Поддерживает `ngModel` и реактивные формы:
 * `<eva-switch [(ngModel)]="enabled" ariaLabel="Включить" />`.
 */
@Component({
  selector: 'eva-switch',
  template: `
    <button
      type="button"
      role="switch"
      class="eu-switch"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="ariaLabel() || null"
      [attr.data-checked]="checked() ? '' : null"
      [disabled]="isDisabled()"
      (click)="toggle()"
      (blur)="touched()"
    >
      <span class="eu-switch-thumb"></span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-switch' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaSwitchComponent), multi: true }],
})
export class EvaSwitchComponent implements ControlValueAccessor {
  /** Доступное имя для скринридеров, если рядом нет видимой подписи. */
  readonly ariaLabel = input<string>('');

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
