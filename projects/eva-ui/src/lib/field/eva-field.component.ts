import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Обёртка поля формы: подпись сверху, подсказка и сообщение об ошибке снизу.
 * `<eva-field label="Название" hint="До 100 символов"><input evaInput … /></eva-field>`.
 */
@Component({
  selector: 'eva-field',
  template: `
    @if (label()) {
      <span class="eu-field-label">{{ label() }}</span>
    }
    <ng-content />
    @if (error()) {
      <span class="eva-field-error" role="alert">{{ error() }}</span>
    } @else if (hint()) {
      <span class="eva-field-hint">{{ hint() }}</span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eu-field' },
})
export class EvaFieldComponent {
  /** Подпись над полем. */
  readonly label = input<string>('');

  /** Подсказка под полем. */
  readonly hint = input<string>('');

  /** Сообщение об ошибке (заменяет подсказку). */
  readonly error = input<string>('');
}
