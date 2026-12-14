import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { EvaToastService } from './eva-toast.service';

/** Контейнер уведомлений (правый верхний угол). Разместите один раз в корне внутри `eva-shell`. */
@Component({
  selector: 'eva-toast-outlet',
  template: `
    <div class="eu-toast-stack eva-toast-stack" aria-live="polite">
      @for (toast of service.toasts(); track toast.id) {
        <div class="eu-toast" role="status" [attr.data-variant]="toast.variant === 'default' ? null : toast.variant">
          <span class="eu-toast-jp">{{ toast.label }}</span>
          <span class="eu-toast-msg">{{ toast.message }}</span>
          <button type="button" class="eu-toast-x" [attr.aria-label]="closeLabel()" (click)="service.dismiss(toast.id)">✕</button>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-toast-outlet' },
})
export class EvaToastOutletComponent {
  protected readonly service = inject(EvaToastService);
  readonly closeLabel = input<string>('Close');
}
