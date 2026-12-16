import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  connectorsPreset,
  systemMapTriad,
  EvaAreaChartComponent,
  EvaBadgeComponent,
  EvaBarChartComponent,
  EvaButtonDirective,
  EvaCheckboxComponent,
  EvaConnectorsComponent,
  EvaCountdownComponent,
  EvaEmergencyComponent,
  EvaHexFieldComponent,
  EvaLevelBarsComponent,
  EvaMeterComponent,
  EvaProgressComponent,
  EvaSegmentedComponent,
  EvaStatTileComponent,
  EvaSyncBlockComponent,
  EvaSystemMapComponent,
  EvaTableComponent,
  EvaWaveformComponent,
  type AreaDatum,
  type AreaSeries,
  type EvaLevelBarsColumn,
  type EvaSegment,
  type SystemMapAlert,
} from '@isawreirecently/eva-ui';

/** Режимы тревоги панели: один сегмент управляет коннекторами, System Map, блоком синхронизации и полем. */
const ALERTS: readonly EvaSegment[] = [
  { value: 'standby', label: 'Standby' },
  { value: 'contact', label: 'Pattern blue', tone: 'mint' },
  { value: 'critical', label: 'Critical', tone: 'alert' },
  { value: 'berserk', label: 'Berserk 400%', tone: 'alert' },
];

/** Overview: hero и одна большая панель-дашборд из живых компонентов библиотеки (по макету ff.bio). */
@Component({
  selector: 'app-overview-page',
  imports: [
    FormsModule,
    EvaAreaChartComponent,
    EvaBadgeComponent,
    EvaBarChartComponent,
    EvaButtonDirective,
    EvaCheckboxComponent,
    EvaConnectorsComponent,
    EvaCountdownComponent,
    EvaEmergencyComponent,
    EvaHexFieldComponent,
    EvaLevelBarsComponent,
    EvaMeterComponent,
    EvaProgressComponent,
    EvaSegmentedComponent,
    EvaStatTileComponent,
    EvaSyncBlockComponent,
    EvaSystemMapComponent,
    EvaTableComponent,
    EvaWaveformComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ov-hero">
      <p class="ov-eyebrow">弐拾六 · ANGULAR COMPONENT LIBRARY</p>
      <h1 class="ov-title">EVA-UI</h1>
      <p class="ov-sub">
        Forty-two Angular components in the visual language of Evangelion: frames, a 500&nbsp;ms beat, live telemetry and an
        alarm for every occasion. Three themes, one set of tokens.
      </p>
      <div class="ov-cta">
        <a evaButton variant="primary" href="#/components">Components →</a>
        <a evaButton href="#/docs/installation">Install</a>
      </div>
    </section>

    <section class="ov-board" aria-label="Live dashboard">
      <header class="ov-bar">
        <span class="ov-bar-title">MAGI SYSTEM <i>統合戦術盤</i></span>
        <span class="ov-unit">UNIT KESTREL-04 · {{ alert() === 'standby' ? 'ACTIVE' : alert().toUpperCase() }}</span>
        <eva-segmented class="ov-modes" [options]="alerts" [ngModel]="alert()" (ngModelChange)="setAlert($event)" ariaLabel="Alert level" />
        <button evaButton type="button" variant="emergency" (click)="emergency.set(true)">Emergency</button>
      </header>

      <div class="ov-row ov-row-top">
        <div class="ov-cell ov-clock">
          <div class="eu-countdown-chassis" data-power="internal">
            <eva-countdown [mins]="mins()" [secs]="secs()" [centis]="centis()" />
          </div>
        </div>
        <div class="ov-tiles">
          <eva-stat-tile label="SYNCHRO RATIO" labelJp="同期率" value="73.4" unit="%" caption="A10 TRIM +12" tone="ok" />
          <eva-stat-tile label="A.T. NEUTRALIZATION" labelJp="中和率" value="63" unit="%" caption="COUNTER 74 KU" tone="warn" />
          <eva-stat-tile label="HOSTILE TARGET" value="364" unit="M" caption="ENTRY-IX // SERAPHIM-TYPE" />
          <eva-stat-tile label="PLUG DEPTH" labelJp="深度" value="-17.6" caption="TOXICITY 67% · LCL 99.98%" />
        </div>
      </div>

      <div class="ov-row ov-row-2">
        <div class="ov-cell ov-cell-pad"><eva-connectors [value]="connectors()" [interactive]="false" /></div>
        <div class="ov-cell"><eva-hex-field [mode]="alert() === 'critical' || alert() === 'berserk' ? 'breach' : 'operation'" title="FIELD ACTIVE" /></div>
      </div>

      <div class="ov-cell ov-sync"><eva-sync-block [alert]="alert()" source="SOURCE : LCL-2" meta="NERV HQ · BRIDGE" /></div>

      <div class="ov-row ov-row-2">
        <div class="ov-cell ov-cell-pad"><eva-bar-chart [data]="spikes" xKey="t" [series]="spikeSeries" [highlight]="[10, 11]" title="CORE OUTPUT" titleJp="出力" description="Shift 3 · core draw by hour" axes [height]="220" /></div>
        <div class="ov-cell ov-cell-pad"><eva-area-chart [data]="data" xKey="t" [series]="series" title="POWER DRAW" titleJp="電力消費" description="Internal battery against the umbilical" axes legend [height]="220" /></div>
      </div>

      <div class="ov-row ov-row-2">
        <div class="ov-cell ov-cell-pad"><eva-waveform title="PHASE HARMONICS" [phase]="12" [reference]="true" [height]="240" /></div>
        <div class="ov-col">
          <div class="ov-cell ov-cell-pad ov-stack">
            <eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" thresholdLabel="LIMIT" label="Channel levels" box />
            <eva-meter label="Field neutralization" [value]="63" [low]="30" [high]="70" [optimum]="90" [segments]="20" showValue />
            <eva-progress label="Contamination" [value]="67" tone="red" />
          </div>
          <div class="ov-cell ov-cell-pad"><eva-system-map [nodes]="map().nodes" [links]="map().links ?? []" [groups]="map().groups" [center]="map().center" [plate]="map().plate" label="Triad consensus" /></div>
        </div>
      </div>

      <div class="ov-row ov-row-2">
        <div class="ov-cell ov-cell-pad">
          <eva-table>
            <thead><tr><th>Code</th><th>Sector</th><th>Temp</th><th>Int</th><th>Status</th></tr></thead>
            <tbody>
              @for (r of sectors; track r.code) {
                <tr>
                  <td class="eu-td-mono">{{ r.code }}</td><td>{{ r.sector }}</td><td class="eu-td-mono">{{ r.temp }}</td><td class="eu-td-mono">{{ r.int }}</td>
                  <td><eva-badge [variant]="r.variant">{{ r.status }}</eva-badge></td>
                </tr>
              }
            </tbody>
          </eva-table>
        </div>
        <div class="ov-cell ov-cell-pad ov-checks">
          <h3 class="ov-h3">COMBAT CHECKLIST <i>確認項目</i></h3>
          @for (c of checks; track c.label) {
            <eva-checkbox [ngModel]="c.done" (ngModelChange)="c.done = $event">{{ c.label }}</eva-checkbox>
          }
          <p class="ov-foot">PYLONS: LOCKED</p>
        </div>
      </div>
    </section>

    <eva-emergency [open]="emergency()" (openChange)="emergency.set($event)" label="EMERGENCY" message="Hostile target inside the geofront." code="K4-01" />
  `,
  styles: `
    :host { display: block; }
    .ov-hero { padding: 24px 0 36px; }
    .ov-eyebrow { margin: 0 0 12px; font: 400 12px/1 var(--eva-mono), monospace; letter-spacing: 0.2em; color: var(--eu-muted); }
    .ov-title { margin: 0; font: 700 clamp(56px, 11vw, 132px)/0.95 var(--eva-telop), sans-serif; letter-spacing: 0.08em; color: var(--eu-accent); text-shadow: var(--eu-glow); }
    .ov-sub { max-width: 64ch; margin: 18px 0 22px; font: 400 15px/1.65 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ov-cta { display: flex; flex-wrap: wrap; gap: 12px; }

    .ov-board { display: flex; flex-direction: column; gap: 16px; padding: 16px; border: 1.5px solid var(--eu-border); background: var(--eu-surface); }
    .ov-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 4px 0 12px; border-bottom: 1.5px solid var(--eu-border-soft); }
    .ov-bar-title { font: 700 18px/1 var(--eva-telop), sans-serif; letter-spacing: 0.12em; color: var(--eu-accent); }
    .ov-bar-title i { margin-left: 8px; font: 800 14px/1 var(--eva-mincho), serif; font-style: normal; color: var(--eu-muted); }
    .ov-unit { margin-right: auto; font: 400 12px/1 var(--eva-mono), monospace; letter-spacing: 0.1em; color: var(--eu-muted); }
    .ov-row { display: grid; gap: 16px; }
    .ov-row-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ov-row-top { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); }
    .ov-cell { min-width: 0; background: var(--eu-bg); border: 1.5px solid var(--eu-border-soft); }
    .ov-cell-pad { padding: 14px; }
    .ov-clock { display: grid; place-items: center; padding: 14px; }
    .ov-tiles { display: grid; gap: 12px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ov-sync { padding: 0; }
    td.eu-td-mono { white-space: nowrap; }
    .ov-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
    .ov-stack { display: flex; flex-direction: column; gap: 14px; }
    .ov-h3 { margin: 0 0 12px; font: 700 14px/1 var(--eva-telop), sans-serif; letter-spacing: 0.12em; color: var(--eu-accent); }
    .ov-h3 i { margin-left: 8px; font: 400 12px/1 var(--eva-mincho), serif; font-style: normal; color: var(--eu-muted); }
    .ov-checks { display: flex; flex-direction: column; gap: 12px; }
    .ov-foot { margin: auto 0 0; font: 400 11px/1 var(--eva-mono), monospace; letter-spacing: 0.1em; color: var(--eu-muted); }
    @media (max-width: 900px) {
      .ov-row-2, .ov-row-top { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 520px) { .ov-tiles { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class OverviewPageComponent {
  protected readonly alerts = ALERTS;
  protected readonly alert = signal<SystemMapAlert>('standby');
  protected readonly emergency = signal(false);

  protected readonly connectors = computed(() => connectorsPreset(this.alert()));
  protected readonly map = computed(() => systemMapTriad(this.alert()));

  protected readonly data: AreaDatum[] = [
    { t: '00', a: 22, b: 12 },
    { t: '04', a: 28, b: 35 },
    { t: '08', a: 58, b: 33 },
    { t: '12', a: 69, b: 52 },
    { t: '16', a: 76, b: 58 },
    { t: '20', a: 51, b: 37 },
    { t: '24', a: 40, b: 26 },
  ];
  protected readonly series: AreaSeries[] = [
    { key: 'a', label: 'EXTERNAL', tone: 'mint' },
    { key: 'b', label: 'INTERNAL', tone: 'amber' },
  ];
  protected readonly spikes: AreaDatum[] = Array.from({ length: 16 }, (_, i) => ({
    t: String(i).padStart(2, '0'),
    a: [34, 40, 38, 52, 47, 58, 42, 64, 60, 44, 78, 82, 56, 62, 49, 71][i] ?? 40,
  }));
  protected readonly spikeSeries: AreaSeries[] = [{ key: 'a', label: 'OUTPUT' }];
  protected readonly levels: readonly EvaLevelBarsColumn[] = [
    { key: 'a', label: 'CRAN', value: 82 },
    { key: 'b', label: 'PRL-L', value: 38, tone: 'red' },
    { key: 'c', label: 'CORE', value: 64 },
    { key: 'd', label: 'THOR', value: 72 },
    { key: 'e', label: 'PELV', value: 90 },
  ];
  protected readonly sectors: readonly { code: string; sector: string; temp: string; int: string; status: string; variant: 'mint' | 'accent' | 'emergency' }[] = [
    { code: 'K4-01', sector: 'CRANIAL / A10 LINK', temp: '57.4°C', int: '98%', status: 'NOMINAL', variant: 'mint' },
    { code: 'K4-03', sector: 'PORT RESTRAINT PYLON', temp: '111.3°C', int: '49%', status: 'CRITICAL', variant: 'emergency' },
    { code: 'K4-05', sector: 'STERNAL BIO-CORE', temp: '126.7°C', int: '55%', status: 'ALERT', variant: 'accent' },
    { code: 'K4-06', sector: 'THORACIC LCL DUCT', temp: '67.7°C', int: '75%', status: 'NOMINAL', variant: 'mint' },
  ];
  protected readonly checks = [
    { label: 'LCL entry plug pressurized', done: true },
    { label: 'A10 synapse bridge online', done: true },
    { label: 'Geofront armor plates raised', done: true },
    { label: 'Release restraint bolts', done: false },
  ];

  protected readonly mins = signal('4');
  protected readonly secs = signal('54');
  protected readonly centis = signal('08');

  constructor() {
    const started = performance.now();
    const id = setInterval(() => {
      const total = Math.max(0, 4 * 60_000 + 54_080 - (performance.now() - started));
      this.mins.set(String(Math.floor(total / 60_000)));
      this.secs.set(String(Math.floor((total % 60_000) / 1000)).padStart(2, '0'));
      this.centis.set(String(Math.floor((total % 1000) / 10)).padStart(2, '0'));
    }, 80);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected setAlert(v: string | null): void {
    this.alert.set((v ?? 'standby') as SystemMapAlert);
  }
}
