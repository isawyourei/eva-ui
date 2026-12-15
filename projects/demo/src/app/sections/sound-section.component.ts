import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EvaButtonDirective, EvaSfxService, EvaSwitchComponent, type EvaSfxKind } from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Звук: переключатель EvaSfxService (по умолчанию выключен) и проба сигналов. */
@Component({
  selector: 'app-sound-section',
  imports: [FormsModule, EvaButtonDirective, EvaSwitchComponent, DemoBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Звук</h2>
    <p class="sec-lead">
      Короткие сигналы интерфейса синтезируются через Web Audio. По умолчанию звук <b>выключен</b>; включение
      запоминается в localStorage. Браузер разрешает звук только после первого действия пользователя.
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="EvaSfxService"
        description="setEnabled(on) включает звук, play(kind) проигрывает сигнал (click, select, confirm, alert, cut). Компоненты (например emergency) вызывают play сами."
        [code]="sfxCode"
        [expanded]="true"
      >
        <div class="d-col">
          <div class="d-row">
            <eva-switch ariaLabel="Звук" [ngModel]="sfx.enabled()" (ngModelChange)="sfx.setEnabled($event)" />
            <span class="d-out">Звук: <b>{{ sfx.enabled() ? 'ON' : 'OFF' }}</b></span>
          </div>
          <div class="d-row">
            @for (k of kinds; track k) {
              <button evaButton type="button" [disabled]="!sfx.enabled()" (click)="sfx.play(k)">{{ k }}</button>
            }
          </div>
        </div>
      </app-demo-block>
    </div>
  `,
})
export class SoundSectionComponent {
  protected readonly sfx = inject(EvaSfxService);
  protected readonly kinds: readonly EvaSfxKind[] = ['click', 'select', 'confirm', 'alert', 'cut'];

  protected readonly sfxCode = `const sfx = inject(EvaSfxService);

sfx.setEnabled(true);        // по умолчанию выключено; выбор хранится в localStorage
sfx.play('confirm');         // 'click' | 'select' | 'confirm' | 'alert' | 'cut'
sfx.enabled();               // signal<boolean>

<eva-switch ariaLabel="Звук" [ngModel]="sfx.enabled()" (ngModelChange)="sfx.setEnabled($event)" />`;
}
