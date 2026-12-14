import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EvaButtonDirective } from '../button/eva-button.directive';
import { EvaDialogComponent } from '../dialog/eva-dialog.component';

/**
 * Диалог подтверждения: заголовок, описание и две кнопки.
 * `<eva-alert-dialog heading="Удалить?" description="…" variant="emergency" (confirmed)="…" (cancelled)="…" />`.
 */
@Component({
  selector: 'eva-alert-dialog',
  imports: [EvaDialogComponent, EvaButtonDirective],
  template: `
    <eva-dialog [heading]="heading()" [variant]="variant()" [closeLabel]="cancelLabel()" (closed)="cancelled.emit()">
      <p class="eu-dialog-desc">{{ description() }}</p>
      <ng-container evaDialogActions>
        <button evaButton type="button" (click)="cancelled.emit()">{{ cancelLabel() }}</button>
        <button evaButton type="button" [variant]="variant() === 'emergency' ? 'emergency' : 'primary'" (click)="confirmed.emit()">
          {{ confirmLabel() }}
        </button>
      </ng-container>
    </eva-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-alert-dialog' },
})
export class EvaAlertDialogComponent {
  readonly heading = input.required<string>();
  readonly description = input<string>('');
  readonly variant = input<'default' | 'emergency'>('default');
  readonly confirmLabel = input('OK');
  readonly cancelLabel = input('Cancel');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
