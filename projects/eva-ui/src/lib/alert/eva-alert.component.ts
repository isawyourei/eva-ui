import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Вид уведомления. */
export type EvaAlertVariant = 'nominal' | 'warning' | 'emergency';

/**
 * Блок уведомления с цветной рейкой слева.
 * Описание передаётся содержимым: `<eva-alert heading="Ошибка">Текст</eva-alert>`.
 */
@Component({
  selector: 'eva-alert',
  template: `
    <div class="eu-alert-rail" aria-hidden="true"></div>
    <div class="eu-alert-body">
      @if (heading() || label()) {
        <div class="eu-alert-head">
          @if (label()) {
            <span class="eu-alert-jp">{{ label() }}</span>
          }
          @if (heading()) {
            <span class="eu-alert-title">{{ heading() }}</span>
          }
        </div>
      }
      <p class="eu-alert-desc"><ng-content /></p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'eu-alert',
    '[attr.data-variant]': 'variant()',
    '[attr.role]': 'role()',
  },
})
export class EvaAlertComponent {
  /** Вид (цвет и рейка). */
  readonly variant = input<EvaAlertVariant>('warning');

  /** Заголовок. */
  readonly heading = input<string>('');

  /** Короткая надпись над заголовком (в оригинале — японская подпись). */
  readonly label = input<string>('');

  protected readonly role = computed(() => (this.variant() === 'nominal' ? 'status' : 'alert'));
}
