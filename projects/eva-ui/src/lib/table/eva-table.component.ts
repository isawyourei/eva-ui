import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Таблица EVA-UI с прокруткой по горизонтали. Внутрь передаются `<thead>` и `<tbody>`:
 * `<eva-table><thead>…</thead><tbody>…</tbody></eva-table>`.
 * Для числовых ячеек используйте класс `eu-td-mono`.
 */
@Component({
  selector: 'eva-table',
  template: '<table class="eu-table"><ng-content /></table>',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eu-table-wrap' },
})
export class EvaTableComponent {}
