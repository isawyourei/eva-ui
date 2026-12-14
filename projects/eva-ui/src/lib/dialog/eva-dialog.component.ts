import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Модальное окно. Рендерится на месте (внутри `eva-shell`), закрывается по Esc,
 * клику на фон и кнопке ✕ — через событие `closed`. Действия — слот `[evaDialogActions]`.
 */
@Component({
  selector: 'eva-dialog',
  template: `
    <div class="eu-dialog-backdrop" (click)="closed.emit()" data-testid="modal-backdrop"></div>
    <section
      class="eu-dialog"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="heading()"
      [attr.data-variant]="variant() === 'emergency' ? 'emergency' : null"
      [style.width]="width()"
      data-testid="modal"
    >
      @if (variant() === 'emergency') {
        <div class="eu-dialog-hazard"></div>
      }
      <div class="eu-dialog-inner">
        <div class="eva-dialog-head">
          <h2 class="eu-dialog-title">{{ heading() }}</h2>
          <button type="button" class="eu-toast-x" [attr.aria-label]="closeLabel()" (click)="closed.emit()">✕</button>
        </div>
        <div class="eva-dialog-body"><ng-content /></div>
        <div class="eu-dialog-actions"><ng-content select="[evaDialogActions]" /></div>
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-dialog', '(document:keydown.escape)': 'closed.emit()' },
})
export class EvaDialogComponent {
  readonly heading = input<string>('');
  readonly variant = input<'default' | 'emergency'>('default');
  /** CSS-ширина окна, например `40rem`; по умолчанию — из темы. */
  readonly width = input<string | null>(null);
  readonly closeLabel = input<string>('Close');
  readonly closed = output<void>();
}
