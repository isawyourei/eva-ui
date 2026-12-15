import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  EvaAlertDialogComponent,
  EvaButtonDirective,
  EvaDialogComponent,
  EvaPopoverDirective,
  EvaToastService,
  EvaTooltipDirective,
  type EvaToastVariant,
} from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Оверлеи: диалоги, подтверждение, подсказки, поповеры и уведомления. */
@Component({
  selector: 'app-overlays-section',
  imports: [
    EvaAlertDialogComponent,
    EvaButtonDirective,
    EvaDialogComponent,
    EvaPopoverDirective,
    EvaTooltipDirective,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Оверлеи</h2>
    <p class="sec-lead">
      Диалоги рендерятся на месте (внутри <code>eva-shell</code>), а подсказки и поповеры — через CDK Overlay с директивой
      <code>evaOverlayTheme</code>, поэтому тема применяется и к ним.
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="Dialog"
        description="Модальное окно: heading, variant (default / emergency), width, fullscreen. Закрывается по Esc, фону и кнопке ✕ — событие closed. Кнопки — слот evaDialogActions."
        [code]="dialogCode"
      >
        <div class="d-row">
          <button evaButton type="button" (click)="dialogOpen.set(true)">Обычный</button>
          <button evaButton type="button" variant="emergency" (click)="emgOpen.set(true)">Emergency</button>
        </div>
        @if (dialogOpen()) {
          <eva-dialog heading="Настройки канала" width="32rem" (closed)="dialogOpen.set(false)">
            <p class="d-out">Содержимое диалога. Фокус удерживается внутри окна.</p>
            <ng-container evaDialogActions>
              <button evaButton type="button" (click)="dialogOpen.set(false)">Отмена</button>
              <button evaButton type="button" variant="primary" (click)="dialogOpen.set(false)">Сохранить</button>
            </ng-container>
          </eva-dialog>
        }
        @if (emgOpen()) {
          <eva-dialog heading="Критическая ошибка" variant="emergency" width="30rem" (closed)="emgOpen.set(false)">
            <p class="d-out">Вариант emergency с предупреждающей полосой.</p>
            <ng-container evaDialogActions>
              <button evaButton type="button" variant="emergency" (click)="emgOpen.set(false)">Понятно</button>
            </ng-container>
          </eva-dialog>
        }
      </app-demo-block>

      <app-demo-block
        heading="AlertDialog"
        description="Готовый диалог подтверждения: heading, description, variant, confirmLabel / cancelLabel и события confirmed / cancelled."
        [code]="alertDialogCode"
      >
        <div class="d-row">
          <button evaButton type="button" variant="emergency" (click)="confirmOpen.set(true)">Удалить сохранение</button>
          <span class="d-out">Последний ответ: <b>{{ answer() }}</b></span>
        </div>
        @if (confirmOpen()) {
          <eva-alert-dialog
            heading="Удалить сохранение?"
            description="Действие необратимо."
            variant="emergency"
            confirmLabel="Удалить"
            cancelLabel="Отмена"
            (confirmed)="answer.set('удалено'); confirmOpen.set(false)"
            (cancelled)="answer.set('отмена'); confirmOpen.set(false)"
          />
        }
      </app-demo-block>

      <app-demo-block
        heading="Tooltip"
        description="Директива evaTooltip: текст подсказки; position — above или below. Показывается при наведении и фокусе."
        [code]="tooltipCode"
      >
        <div class="d-row">
          <button evaButton type="button" evaTooltip="Подсказка сверху">Сверху</button>
          <button evaButton type="button" evaTooltip="Подсказка снизу" position="below">Снизу</button>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Popover"
        description="Директива evaPopover принимает ng-template; закрывается по Esc и клику вне. Классы eu-pop-title и eu-pop-desc — для текста."
        [code]="popoverCode"
      >
        <button evaButton type="button" [evaPopover]="pop">Открыть поповер</button>
        <ng-template #pop>
          <p class="eu-pop-title">Канал L3</p>
          <p class="eu-pop-desc">Смещение +21° от опорной фазы.</p>
        </ng-template>
      </app-demo-block>

      <app-demo-block
        heading="Toast"
        description="EvaToastService.show(message, options): variant (default, mint, emergency), durationMs, label. Контейнер eva-toast-outlet размещён в корне этого сайта."
        [code]="toastCode"
      >
        <div class="d-row">
          @for (v of toastVariants; track v) {
            <button evaButton type="button" (click)="toast(v)">{{ v }}</button>
          }
        </div>
      </app-demo-block>
    </div>
  `,
})
export class OverlaysSectionComponent {
  private readonly toasts = inject(EvaToastService);

  protected readonly dialogOpen = signal(false);
  protected readonly emgOpen = signal(false);
  protected readonly confirmOpen = signal(false);
  protected readonly answer = signal('—');
  protected readonly toastVariants: readonly EvaToastVariant[] = ['default', 'mint', 'emergency'];

  protected toast(v: EvaToastVariant): void {
    this.toasts.show(`Уведомление «${v}»`, { variant: v });
  }

  protected readonly dialogCode = `<eva-dialog heading="Настройки" width="32rem" (closed)="open.set(false)">
  <p>Содержимое</p>
  <ng-container evaDialogActions>
    <button evaButton type="button" (click)="open.set(false)">Отмена</button>
    <button evaButton type="button" variant="primary">Сохранить</button>
  </ng-container>
</eva-dialog>

<!-- variant="emergency" — аварийный стиль, [fullscreen]="true" — почти на весь экран -->`;

  protected readonly alertDialogCode = `<eva-alert-dialog
  heading="Удалить сохранение?"
  description="Действие необратимо."
  variant="emergency"
  confirmLabel="Удалить"
  cancelLabel="Отмена"
  (confirmed)="remove()"
  (cancelled)="open.set(false)"
/>`;

  protected readonly tooltipCode = `<button evaButton evaTooltip="Подсказка сверху">Сверху</button>
<button evaButton evaTooltip="Подсказка снизу" position="below">Снизу</button>`;

  protected readonly popoverCode = `<button evaButton [evaPopover]="pop">Открыть</button>
<ng-template #pop>
  <p class="eu-pop-title">Канал L3</p>
  <p class="eu-pop-desc">Смещение +21° от опорной фазы.</p>
</ng-template>`;

  protected readonly toastCode = `// один раз в корне приложения: <eva-toast-outlet />
private readonly toasts = inject(EvaToastService);

this.toasts.show('Готово', { variant: 'mint' });
this.toasts.show('Сбой', { variant: 'emergency', durationMs: 0 });   // 0 — не закрывать само`;
}
