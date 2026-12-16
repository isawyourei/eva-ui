import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  connectorsPreset,
  evaConnectorsAutoplay,
  evaFlowIntrusion,
  EvaAreaChartComponent,
  EvaBarChartComponent,
  EvaButtonDirective,
  EvaConnectorsComponent,
  EvaCountdownComponent,
  EvaFlowComponent,
  EvaHexFieldComponent,
  EvaLevelBarsComponent,
  EvaLineChartComponent,
  EvaMeterComponent,
  EvaProgressComponent,
  EvaSegmentedComponent,
  EvaSliderComponent,
  EvaTableComponent,
  EvaBadgeComponent,
  EvaWaveformComponent,
  type AreaDatum,
  type AreaRange,
  type AreaSeries,
  type EvaFlowGraph,
  type EvaFlowIntrusion,
  type EvaHexFieldMode,
  type EvaLevelBarsColumn,
  type EvaProgressTone,
  type EvaSegment,
} from '@isawreirecently/eva-ui';

const OUT = `.out { margin: 0; font: 400 12px/1.5 var(--eva-mono), monospace; color: var(--eu-muted); } .out b { color: var(--eu-ink); font-weight: 400; }`;
const ROW = `.row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; } .col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }`;

/** Общий набор данных для графиков: 12 точек, две серии. */
export const SERIES: AreaDatum[] = [
  { t: '00', a: 22, b: 12 },
  { t: '02', a: 31, b: 18 },
  { t: '04', a: 28, b: 35 },
  { t: '06', a: 46, b: 40 },
  { t: '08', a: 58, b: 33 },
  { t: '10', a: 74, b: 46 },
  { t: '12', a: 69, b: 52 },
  { t: '14', a: 88, b: 61 },
  { t: '16', a: 76, b: 58 },
  { t: '18', a: 63, b: 44 },
  { t: '20', a: 51, b: 37 },
  { t: '22', a: 40, b: 26 },
];
const TWO: AreaSeries[] = [
  { key: 'a', label: 'CORE A', tone: 'amber' },
  { key: 'b', label: 'CORE B', tone: 'blue' },
];
const ONE: AreaSeries[] = [{ key: 'a', label: 'CORE A' }];

/* ------------------------------ графики ------------------------------ */

@Component({
  selector: 'pv-area-chart',
  imports: [EvaAreaChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-area-chart [data]="data" xKey="t" [series]="series" title="Load" titleJp="負荷" description="Two series over 12 hours" axes legend [height]="240" />`,
})
export class PvAreaChartComponent {
  protected readonly data = SERIES;
  protected readonly series = TWO;
}

@Component({
  selector: 'pv-area-chart-stacked',
  imports: [EvaAreaChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-area-chart [data]="data" xKey="t" [series]="series" title="Stacked" stacked axes legend [height]="240" />`,
})
export class PvAreaChartStackedComponent {
  protected readonly data = SERIES;
  protected readonly series = TWO;
}

@Component({
  selector: 'pv-area-chart-expanded',
  imports: [EvaAreaChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-area-chart [data]="data" xKey="t" [series]="series" title="Expanded" stacked expanded axes legend [height]="240" />`,
})
export class PvAreaChartExpandedComponent {
  protected readonly data = SERIES;
  protected readonly series = TWO;
}

@Component({
  selector: 'pv-area-chart-single',
  imports: [EvaAreaChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-area-chart [data]="data" xKey="t" [series]="series" curve="step" title="Single series" axes [height]="240" />`,
})
export class PvAreaChartSingleComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
}

@Component({
  selector: 'pv-bar-chart',
  imports: [EvaBarChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-bar-chart [data]="data" xKey="t" [series]="series" title="Spikes" axes [height]="240" />`,
})
export class PvBarChartComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
}

@Component({
  selector: 'pv-bar-chart-highlight',
  imports: [EvaBarChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-bar-chart [data]="data" xKey="t" [series]="series" [highlight]="[3, 7]" title="Highlighted columns" axes [height]="240" />`,
})
export class PvBarChartHighlightComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
}

@Component({
  selector: 'pv-bar-chart-thresholds',
  imports: [EvaBarChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-bar-chart [data]="data" xKey="t" [series]="series" [warn]="60" [alert]="85" title="Warn and alert thresholds" axes [height]="240" />`,
})
export class PvBarChartThresholdsComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
}

@Component({
  selector: 'pv-bar-chart-ranges',
  imports: [EvaBarChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-bar-chart [data]="data" xKey="t" [series]="series" [ranges]="ranges" [tags]="['A1', 'B2', 'C3']" title="Range toggle and tags" axes [height]="240" />`,
})
export class PvBarChartRangesComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
  protected readonly ranges: AreaRange[] = [
    { label: '6', points: 6 },
    { label: '12', points: 12 },
  ];
}

@Component({
  selector: 'pv-line-chart',
  imports: [EvaLineChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-line-chart [data]="data" xKey="t" [series]="series" title="Temperature" legend [height]="260" />`,
})
export class PvLineChartComponent {
  protected readonly data = SERIES;
  protected readonly series = TWO;
}

@Component({
  selector: 'pv-line-chart-limit',
  imports: [EvaLineChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-line-chart [data]="data" xKey="t" [series]="series" [limit]="80" [max]="100" title="Limit and alarm" [height]="260" />`,
})
export class PvLineChartLimitComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
}

@Component({
  selector: 'pv-line-chart-dots',
  imports: [EvaLineChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-line-chart [data]="data" xKey="t" [series]="series" dots legend title="Two series with dots" [height]="260" />`,
})
export class PvLineChartDotsComponent {
  protected readonly data = SERIES;
  protected readonly series = TWO;
}

@Component({
  selector: 'pv-line-chart-step',
  imports: [EvaLineChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-line-chart [data]="data" xKey="t" [series]="series" curve="step" [status]="status" title="Step curve with status" [height]="260" />`,
})
export class PvLineChartStepComponent {
  protected readonly data = SERIES;
  protected readonly series = ONE;
  protected readonly status = [{ label: 'LIMIT', value: '80', tone: 'amber' as const }];
}

/* ------------------------------ поля ------------------------------ */

@Component({
  selector: 'pv-hex-field',
  imports: [EvaHexFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-hex-field [label]="false" [bands]="false" [frame]="false" />`,
})
export class PvHexFieldComponent {}

@Component({
  selector: 'pv-hex-field-title',
  imports: [EvaHexFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-hex-field title="FIELD ACTIVE" />`,
})
export class PvHexFieldTitleComponent {}

@Component({
  selector: 'pv-hex-field-breach',
  imports: [EvaHexFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-hex-field mode="breach" title="FIELD BREACHED" [alarm]="{ word: 'BREACH' }" [tags]="tags" />`,
})
export class PvHexFieldBreachComponent {
  protected readonly tags = [{ code: 'A1', label: 'CORE' }];
}

@Component({
  selector: 'pv-hex-field-spread',
  imports: [EvaHexFieldComponent, EvaSegmentedComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-segmented [options]="modes" [ngModel]="mode()" (ngModelChange)="setMode($event)" ariaLabel="Mode" />
      <eva-hex-field title="FIELD ACTIVE" [mode]="mode()" spreadCurve="exponential" [spreadLoop]="true" [spreadDuration]="6" />
    </div>
  `,
  styles: ROW,
})
export class PvHexFieldSpreadComponent {
  protected readonly mode = signal<EvaHexFieldMode>('spread');
  protected readonly modes: readonly EvaSegment[] = [
    { value: 'operation', label: 'Operation' },
    { value: 'breach', label: 'Breach', tone: 'alert' },
    { value: 'spread', label: 'Spread' },
  ];

  protected setMode(v: string | null): void {
    this.mode.set((v ?? 'spread') as EvaHexFieldMode);
  }
}

@Component({
  selector: 'pv-hex-field-progress',
  imports: [EvaHexFieldComponent, EvaSliderComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-slider ariaLabel="Progress" [(ngModel)]="progress" style="max-width: 420px" />
      <eva-hex-field title="UPLOAD" mode="spread" [spreadProgress]="progress() / 100" />
      <span class="out">Progress: <b>{{ progress() }}%</b></span>
    </div>
  `,
  styles: ROW + OUT,
})
export class PvHexFieldProgressComponent {
  protected readonly progress = signal(40);
}

@Component({
  selector: 'pv-waveform',
  imports: [EvaWaveformComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-waveform [header]="false" [phase]="12" [height]="200" />`,
})
export class PvWaveformComponent {}

@Component({
  selector: 'pv-waveform-readout',
  imports: [EvaWaveformComponent, EvaSliderComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-slider ariaLabel="Phase" [min]="-50" [max]="50" [(ngModel)]="phase" style="max-width: 420px" />
      <eva-waveform title="WAVEFORM" subtitle="DUAL PHASE" [phase]="phase()" [readout]="true" [legend]="true" [height]="220" />
    </div>
  `,
  styles: ROW,
})
export class PvWaveformReadoutComponent {
  protected readonly phase = signal(12);
}

@Component({
  selector: 'pv-waveform-colors',
  imports: [EvaWaveformComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-waveform title="CUSTOM" [phase]="-8" [ticks]="ticks" [colors]="colors" [reference]="true" [height]="200" />`,
})
export class PvWaveformColorsComponent {
  protected readonly ticks = { min: -10, max: 10, step: 5 };
  protected readonly colors = { signal: '#6ee7ff', carrier: '#2a6f86', grid: '#16323b' };
}

/* ------------------------------ таймер ------------------------------ */

function countdown(startMs: number): { mins: ReturnType<typeof signal<string>>; secs: ReturnType<typeof signal<string>>; centis: ReturnType<typeof signal<string>> } {
  const mins = signal('0');
  const secs = signal('00');
  const centis = signal('00');
  const started = performance.now();
  const id = setInterval(() => {
    const total = Math.max(0, startMs - (performance.now() - started));
    mins.set(String(Math.floor(total / 60_000)));
    secs.set(String(Math.floor((total % 60_000) / 1000)).padStart(2, '0'));
    centis.set(String(Math.floor((total % 1000) / 10)).padStart(2, '0'));
  }, 80);
  inject(DestroyRef).onDestroy(() => clearInterval(id));
  return { mins, secs, centis };
}

@Component({
  selector: 'pv-countdown',
  imports: [EvaCountdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="eu-countdown-chassis" data-power="internal">
      <eva-countdown [mins]="t.mins()" [secs]="t.secs()" [centis]="t.centis()" />
    </div>
  `,
})
export class PvCountdownComponent {
  protected readonly t = countdown(4 * 60_000 + 54_080);
}

@Component({
  selector: 'pv-countdown-external',
  imports: [EvaCountdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="eu-countdown-chassis" data-power="external">
      <eva-countdown [mins]="t.mins()" [secs]="t.secs()" [centis]="t.centis()" />
    </div>
  `,
})
export class PvCountdownExternalComponent {
  protected readonly t = countdown(4 * 60_000 + 54_080);
}

@Component({
  selector: 'pv-countdown-final',
  imports: [EvaCountdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="eu-countdown-chassis" data-power="external">
      <eva-countdown [mins]="t.mins()" [secs]="t.secs()" [centis]="t.centis()" />
    </div>
  `,
})
export class PvCountdownFinalComponent {
  protected readonly t = countdown(9_990);
}

/* ------------------------------ схемы ------------------------------ */

const GRAPH: EvaFlowGraph = {
  nodes: [
    {
      id: 'ioq',
      type: 'stack',
      position: { x: 0, y: 20 },
      name: 'IOQsys',
      size: 'lg',
      cells: [{ id: 'c0', label: 'ldwrd' }, { id: 'c1', label: 'movq' }, { id: 'c2' }, { id: 'c3', label: 'close' }],
    },
    {
      id: 'rx',
      type: 'stack',
      position: { x: 280, y: 0 },
      name: 'RXsys',
      cells: [{ id: 'r0', label: 'popq' }, { id: 'r1', label: 'rts' }, { id: 'r2', label: 'call' }],
    },
    {
      id: 'lst',
      type: 'listing',
      position: { x: 520, y: 10 },
      title: 'CORE.ASM',
      lines: 28,
      seed: 7,
      width: 180,
      sideWidth: 0,
      ports: [{ id: 'p0', at: 6 }],
    },
  ],
  links: [
    { id: 'l1', from: 'ioq.c3', to: 'rx.r0', weight: 2 },
    { id: 'l2', from: 'ioq.c1', to: 'rx.r2' },
    { id: 'l3', from: 'rx.r1', to: 'lst.p0', weight: 3 },
  ],
};

@Component({
  selector: 'pv-flow',
  imports: [EvaFlowComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <div class="row">
        <button evaButton type="button" variant="emergency" (click)="intrusion.start()" [disabled]="intrusion.running()">Start intrusion</button>
        <button evaButton type="button" (click)="intrusion.purge()">Reset</button>
        <span class="out">Step: <b>{{ intrusion.step() }} / {{ intrusion.total() }}</b></span>
      </div>
      <eva-flow [graph]="graph" [breached]="intrusion.breached()" [height]="420" />
    </div>
  `,
  styles: ROW + OUT,
})
export class PvFlowComponent {
  protected readonly graph = GRAPH;
  protected readonly intrusion: EvaFlowIntrusion = evaFlowIntrusion(signal(GRAPH), { origin: 'ioq', seed: 4 }, inject(DestroyRef));
}

@Component({
  selector: 'pv-connectors',
  imports: [EvaConnectorsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-connectors [defaultValue]="initial" />`,
})
export class PvConnectorsComponent {
  protected readonly initial = connectorsPreset('standby');
}

@Component({
  selector: 'pv-connectors-no-border',
  imports: [EvaConnectorsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-connectors [defaultValue]="initial" [borderLine]="false" />`,
})
export class PvConnectorsNoBorderComponent {
  protected readonly initial = connectorsPreset('standby');
}

@Component({
  selector: 'pv-connectors-absolute',
  imports: [EvaConnectorsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-connectors [defaultValue]="initial" [traces]="false" [borderLine]="false" />`,
})
export class PvConnectorsAbsoluteComponent {
  protected readonly initial = connectorsPreset('standby');
}

@Component({
  selector: 'pv-connectors-no-text',
  imports: [EvaConnectorsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-connectors [defaultValue]="initial" labels="none" />`,
})
export class PvConnectorsNoTextComponent {
  protected readonly initial = connectorsPreset('standby');
}

@Component({
  selector: 'pv-connectors-coupling',
  imports: [EvaConnectorsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-connectors [defaultValue]="initial" variant="coupling" />`,
})
export class PvConnectorsCouplingComponent {
  protected readonly initial = connectorsPreset('standby');
}

@Component({
  selector: 'pv-connectors-coupling-auto',
  imports: [EvaConnectorsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-connectors [value]="played()" variant="coupling" [interactive]="false" />`,
})
export class PvConnectorsCouplingAutoComponent {
  protected readonly played = evaConnectorsAutoplay(signal(connectorsPreset('standby')), inject(DestroyRef));
}

@Component({
  selector: 'pv-connectors-autoplay',
  imports: [EvaConnectorsComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <div class="row">
        <button evaButton type="button" (click)="running.set(!running())">{{ running() ? 'Stop autoplay' : 'Autoplay' }}</button>
        <button evaButton type="button" (click)="sweep.set(sweep() + 1)">Sweep</button>
      </div>
      <eva-connectors [value]="running() ? played() : manual()" (valueChange)="manual.set($event)" [sweepKey]="sweep()" [sweepOnMount]="true" />
    </div>
  `,
  styles: ROW,
})
export class PvConnectorsAutoplayComponent {
  protected readonly running = signal(true);
  protected readonly sweep = signal(0);
  protected readonly manual = signal<readonly string[]>(connectorsPreset('standby'));
  protected readonly played = evaConnectorsAutoplay(signal(connectorsPreset('standby')), inject(DestroyRef));
}

/* ------------------------------ индикаторы ------------------------------ */

const TONES: readonly EvaProgressTone[] = ['accent', 'amber', 'red', 'mint', 'grey'];

@Component({
  selector: 'pv-progress',
  imports: [EvaProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="col"><eva-progress [value]="64" /></div>`,
  styles: ROW,
})
export class PvProgressComponent {}

@Component({
  selector: 'pv-progress-indeterminate',
  imports: [EvaProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="col"><eva-progress label="Waiting…" /><eva-progress size="sm" label="Waiting, small" /></div>`,
  styles: ROW,
})
export class PvProgressIndeterminateComponent {}

@Component({
  selector: 'pv-progress-tones',
  imports: [EvaProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      @for (t of tones; track t) {
        <eva-progress [label]="t" [value]="64" [tone]="t" size="sm" />
      }
    </div>
  `,
  styles: ROW,
})
export class PvProgressTonesComponent {
  protected readonly tones = TONES;
}

@Component({
  selector: 'pv-progress-full',
  imports: [EvaProgressComponent, EvaSliderComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col" style="max-width: 520px">
      <eva-slider ariaLabel="Value" [(ngModel)]="value" />
      <eva-progress label="Upload" [value]="value()" size="lg" />
    </div>
  `,
  styles: ROW,
})
export class PvProgressFullComponent {
  protected readonly value = signal(64);
}

@Component({
  selector: 'pv-meter',
  imports: [EvaMeterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="col" style="max-width: 520px"><eva-meter label="Load" [value]="64" [low]="30" [high]="70" [optimum]="90" showValue /></div>`,
  styles: ROW,
})
export class PvMeterComponent {}

@Component({
  selector: 'pv-meter-segmented',
  imports: [EvaMeterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="col" style="max-width: 520px"><eva-meter label="Segments" [value]="64" [segments]="20" tone="mint" showValue /></div>`,
  styles: ROW,
})
export class PvMeterSegmentedComponent {}

@Component({
  selector: 'pv-meter-ticks',
  imports: [EvaMeterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="col" style="max-width: 520px"><eva-meter label="Pressure" [value]="64" [max]="120" [ticks]="12" [formatValue]="fmt" showValue /></div>`,
  styles: ROW,
})
export class PvMeterTicksComponent {
  protected readonly fmt = (v: number): string => `${v} kPa`;
}

@Component({
  selector: 'pv-meter-full',
  imports: [EvaMeterComponent, EvaSliderComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col" style="max-width: 520px">
      <eva-slider ariaLabel="Value" [(ngModel)]="value" />
      <eva-meter label="Fully dressed" [value]="value()" [low]="30" [high]="70" [optimum]="90" [segments]="20" [ticks]="10" size="lg" box showValue />
    </div>
  `,
  styles: ROW,
})
export class PvMeterFullComponent {
  protected readonly value = signal(64);
}

const LEVELS: readonly EvaLevelBarsColumn[] = [
  { key: 'a', label: 'A', value: 82 },
  { key: 'b', label: 'B', value: 64, tone: 'amber' },
  { key: 'c', label: 'C', value: 91, tone: 'red' },
  { key: 'd', label: 'D', value: 38, tone: 'mint' },
  { key: 'e', label: 'E', value: 55, tone: 'grey' },
];

@Component({
  selector: 'pv-level-bars',
  imports: [EvaLevelBarsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-level-bars [columns]="levels" [segments]="10" />`,
})
export class PvLevelBarsComponent {
  protected readonly levels = LEVELS;
}

@Component({
  selector: 'pv-level-bars-threshold',
  imports: [EvaLevelBarsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" [thresholdLine]="false" />`,
})
export class PvLevelBarsThresholdComponent {
  protected readonly levels = LEVELS;
}

@Component({
  selector: 'pv-level-bars-full',
  imports: [EvaLevelBarsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" thresholdLabel="LIMIT" label="Channel levels" box />`,
})
export class PvLevelBarsFullComponent {
  protected readonly levels = LEVELS;
}

/* ------------------------------ таблица ------------------------------ */

@Component({
  selector: 'pv-table',
  imports: [EvaTableComponent, EvaBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-table>
      <thead>
        <tr><th>Channel</th><th>Offset</th><th>State</th></tr>
      </thead>
      <tbody>
        @for (r of rows; track r.id) {
          <tr>
            <td>{{ r.id }}</td>
            <td class="eu-td-mono">{{ r.offset }}°</td>
            <td><eva-badge [variant]="r.variant">{{ r.state }}</eva-badge></td>
          </tr>
        }
      </tbody>
    </eva-table>
  `,
})
export class PvTableComponent {
  protected readonly rows = [
    { id: 'LINK 01', offset: '+6.2', state: 'LOCK', variant: 'mint' },
    { id: 'LINK 02', offset: '-17.8', state: 'DRIFT', variant: 'accent' },
    { id: 'LINK 03', offset: '+47.0', state: 'OUT', variant: 'emergency' },
  ] as const;
}
