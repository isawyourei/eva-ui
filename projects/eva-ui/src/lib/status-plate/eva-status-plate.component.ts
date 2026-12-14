import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

/** Тон плашки статуса. */
export type EvaStatusTone = 'neutral' | 'ok' | 'warn' | 'alert';

const DEFAULT_LABEL: Record<EvaStatusTone, string> = {
  neutral: 'STANDBY',
  ok: 'NOMINAL',
  warn: 'WARNING',
  alert: 'ALERT',
};

/** Плашка состояния: `<eva-status-plate tone="ok" label="Онлайн" />`. */
@Component({
  selector: 'eva-status-plate',
  template: `
    <div
      class="eu-sync-plate eu-sync-part"
      [attr.role]="live() ? 'status' : null"
      [attr.aria-live]="live() ? 'polite' : null"
      [attr.data-tone]="tone()"
    >{{ text() }}@if (labelJp()) {
      {{ ' ' }}<i>{{ labelJp() }}</i>
    }</div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-status-plate' },
})
export class EvaStatusPlateComponent {
  readonly tone = input<EvaStatusTone>('neutral');
  /** Текст; по умолчанию слово по тону. */
  readonly label = input<string | null>(null);
  readonly labelJp = input<string>('');
  /** `role="status"` с вежливым оповещением; `false` — статичный бейдж. */
  readonly live = input(true, { transform: booleanAttribute });

  protected readonly text = computed(() => this.label() ?? DEFAULT_LABEL[this.tone()]);
}
