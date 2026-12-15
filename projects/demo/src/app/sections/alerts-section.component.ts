import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  EvaAlertFlashComponent,
  EvaButtonDirective,
  EvaEmergencyComponent,
  EvaEmergencyHexComponent,
  type AlertFlashVariant,
  type EvaEmergencyHexTone,
} from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Тревога: плашка alert-flash, полноэкранная стена emergency и шестиугольник emergency-hex. */
@Component({
  selector: 'app-alerts-section',
  imports: [EvaAlertFlashComponent, EvaButtonDirective, EvaEmergencyComponent, EvaEmergencyHexComponent, DemoBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Тревога</h2>
    <p class="sec-lead">
      Мигание синхронизировано с «ударом тревоги» <code>--eu-beat</code> (2 раза в секунду). Звук сигнала включается в
      разделе «Звук».
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="AlertFlash"
        description="Карточка тревоги: variant (emergency, danger, alert), word, jp, tag, align, rate, duration. Режим contained удерживает её внутри родителя; по duration или Esc приходит done."
        [code]="flashCode"
      >
        <div class="d-col">
          <div class="d-row">
            @for (v of flashVariants; track v) {
              <button evaButton type="button" [variant]="flashVariant() === v ? 'primary' : 'secondary'" (click)="flashVariant.set(v)">{{ v }}</button>
            }
            <button evaButton type="button" (click)="flashOpen.set(!flashOpen())">{{ flashOpen() ? 'Скрыть' : 'Показать' }}</button>
          </div>
          <div class="d-stage">
            <eva-alert-flash [variant]="flashVariant()" [open]="flashOpen()" [contained]="true" align="center" tag="TEST" />
          </div>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="EmergencyHex"
        description="Одиночный шестиугольник тревоги: word, size, tone (red, amber, grey), lit, ignite, grain."
        [code]="hexCode"
      >
        <div class="d-row">
          @for (t of hexTones; track t) {
            <eva-emergency-hex [tone]="t" [size]="150" word="ALERT" [lit]="true" />
          }
          <eva-emergency-hex [size]="150" word="IDLE" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Emergency"
        description="Полноэкранная стена из шестиугольников. Управляется снаружи: open + openChange, событие acknowledged. Параметры from, pulse, label, message, code, dismissible, sound. Закрыть можно кнопкой ACKNOWLEDGE или Esc."
        [code]="emergencyCode"
      >
        <button evaButton type="button" variant="emergency" (click)="emgOpen.set(true)">Включить тревогу</button>
        <eva-emergency
          [open]="emgOpen()"
          (openChange)="emgOpen.set($event)"
          label="EMERGENCY"
          message="Потеря синхронизации по трём каналам."
          code="E-204"
          from="center"
          pulse="strobe"
        />
      </app-demo-block>
    </div>
  `,
})
export class AlertsSectionComponent {
  protected readonly flashVariants: readonly AlertFlashVariant[] = ['emergency', 'danger', 'alert'];
  protected readonly hexTones: readonly EvaEmergencyHexTone[] = ['red', 'amber', 'grey'];
  protected readonly flashVariant = signal<AlertFlashVariant>('emergency');
  protected readonly flashOpen = signal(true);
  protected readonly emgOpen = signal(false);

  protected readonly flashCode = `<div style="position: relative; height: 220px">
  <eva-alert-flash variant="danger" [open]="open()" [contained]="true" align="center" tag="TEST"
                   [duration]="4000" (done)="open.set(false)" />
</div>`;

  protected readonly hexCode = `<eva-emergency-hex tone="amber" word="ALERT" [size]="150" lit />`;

  protected readonly emergencyCode = `<eva-emergency
  [open]="open()" (openChange)="open.set($event)" (acknowledged)="onAck()"
  label="EMERGENCY" message="Потеря синхронизации." code="E-204"
  from="center" pulse="strobe"
/>`;
}
