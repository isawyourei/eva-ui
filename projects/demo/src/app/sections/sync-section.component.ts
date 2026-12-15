import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import {
  createEvaSyncModel,
  evaSyncPreset,
  EvaButtonDirective,
  EvaOffsetStripsComponent,
  EvaPhasePlotComponent,
  EvaScopeComponent,
  EvaSegmentedComponent,
  EvaStatusPlateComponent,
  type EvaSegment,
  type EvaSyncAlert,
  type EvaSyncModel,
} from '@isawyourei/eva-ui';
import { FormsModule } from '@angular/forms';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Синхронизация: осциллограф, фазовая диаграмма и полосы смещений на общей модели. */
@Component({
  selector: 'app-sync-section',
  imports: [
    FormsModule,
    EvaButtonDirective,
    EvaOffsetStripsComponent,
    EvaPhasePlotComponent,
    EvaScopeComponent,
    EvaSegmentedComponent,
    EvaStatusPlateComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Синхронизация</h2>
    <p class="sec-lead">
      Три части — <code>eva-scope</code>, <code>eva-phase-plot</code> и <code>eva-offset-strips</code> — показывают одни и те
      же каналы. Источник данных у них общий: <code>EvaSyncModel</code>. Модель ведёт цикл, пока хотя бы одна часть видна на
      экране, и освобождается вместе с владельцем.
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="EvaSyncModel"
        description="Создаётся createEvaSyncModel(channels, options, destroyRef). Сценарий (locked, drifting, lost) меняется методом setScenario, точные смещения — setOffsets, пауза — setPaused. Показания читаются из сигнала reading."
        [code]="modelCode"
        [expanded]="true"
      >
        <div class="d-col">
          <eva-segmented [options]="levelOptions" [ngModel]="level()" (ngModelChange)="setLevel($event)" ariaLabel="Уровень тревоги" />
          <div class="d-row">
            <button evaButton type="button" (click)="togglePause()">{{ paused() ? 'Продолжить' : 'Пауза' }}</button>
            <eva-status-plate
              [tone]="stateTone(model.reading().state)"
              [label]="model.reading().state.toUpperCase()"
            />
            <span class="d-out">
              Синхронизация: <b>{{ model.reading().ratio.toFixed(0) }}%</b> · худший канал:
              <b>{{ model.reading().worst.label }}</b>
            </span>
          </div>
        </div>
      </app-demo-block>

      <div class="d-grid-wide">
        <app-demo-block heading="Scope" description="Опорный сигнал и сигналы каналов; за пределом допуска включается тревога." [code]="scopeCode">
          <eva-scope [model]="model" [channels]="model.channels" />
        </app-demo-block>
        <app-demo-block heading="PhasePlot" description="Сходимость фаз: смещение каждого канала относительно допуска threshold." [code]="plotCode">
          <eva-phase-plot [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />
        </app-demo-block>
      </div>
      <app-demo-block heading="OffsetStrips" description="История смещений по каналам с метками LOCK / DRIFT / OUT OF PHASE; history — число секунд." [code]="stripsCode">
        <eva-offset-strips [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />
      </app-demo-block>
    </div>
  `,
})
export class SyncSectionComponent {
  /** Общая модель: шесть каналов из пресета «ожидание». */
  protected readonly model: EvaSyncModel;

  protected readonly level = signal<EvaSyncAlert>('standby');
  protected readonly paused = signal(false);

  protected readonly levelOptions: readonly EvaSegment[] = [
    { value: 'standby', label: 'Standby' },
    { value: 'contact', label: 'Contact' },
    { value: 'critical', label: 'Critical', tone: 'alert' },
    { value: 'berserk', label: 'Berserk', tone: 'alert' },
  ];

  constructor() {
    const preset = evaSyncPreset('standby');
    this.model = createEvaSyncModel(
      preset.channels,
      { scenario: preset.scenario, threshold: preset.threshold, duration: preset.duration },
      inject(DestroyRef),
    );
  }

  /** Меняет сценарий модели по уровню тревоги. */
  protected setLevel(v: string | null): void {
    const level = (v ?? 'standby') as EvaSyncAlert;
    this.level.set(level);
    this.model.setScenario(evaSyncPreset(level).scenario);
  }

  protected togglePause(): void {
    this.paused.update((p) => !p);
    this.model.setPaused(this.paused());
  }

  protected stateTone(state: 'lock' | 'drift' | 'out'): 'ok' | 'warn' | 'alert' {
    return state === 'lock' ? 'ok' : state === 'drift' ? 'warn' : 'alert';
  }

  protected readonly modelCode = `import { createEvaSyncModel, evaSyncPreset } from '@isawyourei/eva-ui';

// в конструкторе компонента (нужен injection context)
const preset = evaSyncPreset('standby');          // 6 каналов + параметры
readonly model = createEvaSyncModel(
  preset.channels,
  { scenario: preset.scenario, threshold: preset.threshold },
  inject(DestroyRef),                              // dispose() вызовется сам
);

model.setScenario('drifting');                     // 'locked' | 'drifting' | 'lost'
model.setOffsets({ l1: 12, l2: -30 });             // точные смещения, градусы
model.setPaused(true);
model.reading().state;                             // 'lock' | 'drift' | 'out'`;

  protected readonly scopeCode = `<eva-scope [model]="model" [channels]="model.channels" />`;

  protected readonly plotCode = `<eva-phase-plot [model]="model" [channels]="model.channels"
                [threshold]="model.threshold" [range]="model.range" />`;

  protected readonly stripsCode = `<eva-offset-strips [model]="model" [channels]="model.channels"
                   [threshold]="model.threshold" [range]="model.range" [history]="12" />`;
}
