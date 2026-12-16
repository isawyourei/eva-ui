import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  createEvaSyncModel,
  evaSyncPreset,
  EvaButtonDirective,
  EvaSegmentedComponent,
  EvaSyncBlockComponent,
  type EvaSegment,
  type EvaSyncAlert,
  type EvaSyncModel,
  type EvaSyncScenario,
} from '@isawreirecently/eva-ui';

const ROW = `.row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; } .col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }`;
const OUT = `.out { font: 400 12px/1.4 var(--eva-mono), monospace; color: var(--eu-muted); } .out b { color: var(--eu-ink); font-weight: 400; }`;

/** Модель для превью: каналы и параметры из пресета (нужен injection context). */
function model(level: EvaSyncAlert): EvaSyncModel {
  const preset = evaSyncPreset(level);
  return createEvaSyncModel(
    preset.channels,
    { scenario: preset.scenario, threshold: preset.threshold, duration: preset.duration },
    inject(DestroyRef),
  );
}

@Component({
  selector: 'pv-sync-block',
  imports: [EvaSyncBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-sync-block alert="standby" source="SOURCE : LCL-2" meta="NERV HQ · BRIDGE" />`,
})
export class PvSyncBlockComponent {}

const SCENARIOS: readonly EvaSegment[] = [
  { value: 'locked', label: 'Locked' },
  { value: 'drifting', label: 'Drifting' },
  { value: 'lost', label: 'Lost', tone: 'alert' },
];

@Component({
  selector: 'pv-sync-block-scenarios',
  imports: [EvaSyncBlockComponent, EvaSegmentedComponent, EvaButtonDirective, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <div class="row">
        <eva-segmented [options]="scenarios" [ngModel]="scenario()" (ngModelChange)="setScenario($event)" ariaLabel="Scenario" />
        <button evaButton type="button" (click)="toggle()">{{ paused() ? 'Resume' : 'Pause' }}</button>
      </div>
      <eva-sync-block [model]="m" source="SOURCE : LCL-2" />
      <span class="out">Scenario: <b>{{ scenario() }}</b></span>
    </div>
  `,
  styles: ROW + OUT,
})
export class PvSyncBlockScenariosComponent {
  protected readonly m = model('standby');
  protected readonly scenarios = SCENARIOS;
  protected readonly scenario = signal<EvaSyncScenario>('locked');
  protected readonly paused = signal(false);

  protected setScenario(v: string | null): void {
    const s = (v ?? 'locked') as EvaSyncScenario;
    this.scenario.set(s);
    this.m.setScenario(s);
  }

  protected toggle(): void {
    this.paused.update((p) => !p);
    this.m.setPaused(this.paused());
  }
}

@Component({
  selector: 'pv-sync-block-parts',
  imports: [EvaSyncBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-sync-block alert="contact" title="OFFSET WATCH" titleJp="偏差監視" [readouts]="false" [plot]="false" />`,
})
export class PvSyncBlockPartsComponent {}

@Component({
  selector: 'pv-sync-block-plates',
  imports: [EvaSyncBlockComponent, EvaSegmentedComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-segmented [options]="levels" [ngModel]="level()" (ngModelChange)="setLevel($event)" ariaLabel="Alert level" />
      <eva-sync-block [model]="m" source="SOURCE : LCL-2" />
    </div>
  `,
  styles: ROW,
})
export class PvSyncBlockPlatesComponent {
  protected readonly m = model('standby');
  protected readonly level = signal<EvaSyncAlert>('standby');
  protected readonly levels: readonly EvaSegment[] = [
    { value: 'standby', label: 'Standby' },
    { value: 'contact', label: 'Contact' },
    { value: 'critical', label: 'Critical', tone: 'alert' },
    { value: 'berserk', label: 'Berserk', tone: 'alert' },
  ];

  protected setLevel(v: string | null): void {
    const level = (v ?? 'standby') as EvaSyncAlert;
    this.level.set(level);
    this.m.setScenario(evaSyncPreset(level).scenario);
  }
}
