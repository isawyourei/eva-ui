import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Панель-контейнер для содержимого дашборда (собственный компонент, в оригинале
 * EVA-UI нет универсальной карточки). Стили — `.eva-card` в `eva-extra.css`.
 */
@Component({
  selector: 'eva-card',
  template: `
    @if (heading()) {
      <header class="eva-card-head">{{ heading() }}</header>
    }
    <div class="eva-card-body"><ng-content /></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-card' },
})
export class EvaCardComponent {
  /** Заголовок панели (необязательно). */
  readonly heading = input<string>('');
}
