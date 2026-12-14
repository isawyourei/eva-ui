import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Тон значения плитки. */
export type EvaStatTone = 'default' | 'ok' | 'warn' | 'alert';

/**
 * Плитка-показатель: ключ, крупное значение с единицей и подпись.
 * `<eva-stat-tile label="Участники" [value]="1280" caption="за сутки +12" tone="ok" />`.
 */
@Component({
  selector: 'eva-stat-tile',
  template: `
    <div class="eu-sync-ro eu-sync-part" [attr.data-tone]="tone()">
      @if (label() || labelJp()) {
        <span class="eu-sync-ro-k">{{ label() }}@if (labelJp()) {
          {{ ' ' }}<i>{{ labelJp() }}</i>
        }</span>
      }
      @if (value() !== null || unit()) {
        <span class="eu-sync-ro-v" data-bloom="text">
          @if (value() !== null) {
            <b>{{ value() }}</b>
          }
          @if (unit()) {
            <small>{{ unit() }}</small>
          }
        </span>
      }
      @if (caption() !== null) {
        <span class="eu-sync-ro-sub">{{ caption() }}</span>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-stat-tile' },
})
export class EvaStatTileComponent {
  readonly label = input<string>('');
  readonly labelJp = input<string>('');
  /** Уже отформатированное значение. */
  readonly value = input<string | number | null>(null);
  readonly unit = input<string>('');
  /** Подпись под значением; пустая строка сохраняет высоту без текста, `null` — убирает строку. */
  readonly caption = input<string | null>(null);
  readonly tone = input<EvaStatTone>('default');
}
