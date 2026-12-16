import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import {
  EvaAreaChartComponent,
  EvaButtonDirective,
  EvaCountdownComponent,
  EvaHexFieldComponent,
  EvaLevelBarsComponent,
  EvaMeterComponent,
  EvaProgressComponent,
  EvaStatTileComponent,
  EvaStatusPlateComponent,
  EvaSyncBlockComponent,
  type AreaDatum,
  type AreaSeries,
  type EvaLevelBarsColumn,
} from '@isawyourei/eva-ui';

/** Overview: hero и одна большая панель-дашборд из живых компонентов библиотеки. */
@Component({
  selector: 'app-overview-page',
  imports: [
    EvaAreaChartComponent,
    EvaButtonDirective,
    EvaCountdownComponent,
    EvaHexFieldComponent,
    EvaLevelBarsComponent,
    EvaMeterComponent,
    EvaProgressComponent,
    EvaStatTileComponent,
    EvaStatusPlateComponent,
    EvaSyncBlockComponent,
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
        <span class="ov-bar-title">MAGI SYSTEM <i>基幹</i></span>
        <eva-status-plate tone="ok" label="NOMINAL" labelJp="正常" />
      </header>

      <div class="ov-tiles">
        <eva-stat-tile label="SYNC RATIO" labelJp="同期率" value="87.4" unit="%" caption="NOMINAL" tone="ok" />
        <eva-stat-tile label="CORE TEMP" labelJp="炉心" value="412" unit="K" caption="LIMIT 450" tone="warn" />
        <eva-stat-tile label="PATTERN" labelJp="波形" value="BLUE" caption="STANDBY" />
        <div class="ov-clock">
          <div class="eu-countdown-chassis" data-power="internal">
            <eva-countdown [mins]="mins()" [secs]="secs()" [centis]="centis()" />
          </div>
        </div>
      </div>

      <div class="ov-grid">
        <div class="ov-cell ov-sync"><eva-sync-block alert="standby" source="SOURCE : LCL-2" meta="NERV HQ · BRIDGE" /></div>
        <div class="ov-cell"><eva-area-chart [data]="data" xKey="t" [series]="series" title="Load" titleJp="負荷" axes legend [height]="200" /></div>
        <div class="ov-cell ov-stack">
          <eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" thresholdLabel="LIMIT" label="Channel levels" box />
          <eva-meter label="Reactor" [value]="64" [low]="30" [high]="70" [optimum]="90" [segments]="20" showValue />
          <eva-progress label="Upload" [value]="72" />
        </div>
        <div class="ov-cell"><eva-hex-field title="FIELD ACTIVE" /></div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .ov-hero { padding: 24px 0 36px; }
    .ov-eyebrow { margin: 0 0 12px; font: 400 12px/1 var(--eva-mono), monospace; letter-spacing: 0.2em; color: var(--eu-muted); }
    .ov-title { margin: 0; font: 700 clamp(56px, 11vw, 132px)/0.95 var(--eva-telop), sans-serif; letter-spacing: 0.08em; color: var(--eu-accent); text-shadow: var(--eu-glow); }
    .ov-sub { max-width: 64ch; margin: 18px 0 22px; font: 400 15px/1.65 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ov-cta { display: flex; flex-wrap: wrap; gap: 12px; }

    .ov-board { border: 1.5px solid var(--eu-border); background: var(--eu-surface); }
    .ov-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; border-bottom: 1.5px solid var(--eu-border); }
    .ov-bar-title { font: 700 18px/1 var(--eva-telop), sans-serif; letter-spacing: 0.12em; color: var(--eu-accent); }
    .ov-bar-title i { margin-left: 8px; font: 800 14px/1 var(--eva-mincho), serif; font-style: normal; color: var(--eu-muted); }
    .ov-tiles { display: grid; gap: 1px; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); background: var(--eu-border-soft); border-bottom: 1.5px solid var(--eu-border); }
    .ov-tiles > * { background: var(--eu-surface); min-width: 0; }
    .ov-clock { display: grid; place-items: center; padding: 8px; }
    .ov-grid { display: grid; gap: 16px; padding: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ov-cell { min-width: 0; }
    .ov-sync { grid-column: 1 / -1; }
    .ov-stack { display: flex; flex-direction: column; gap: 14px; }
    @media (max-width: 900px) { .ov-grid { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class OverviewPageComponent {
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
    { key: 'a', label: 'CORE A', tone: 'amber' },
    { key: 'b', label: 'CORE B', tone: 'blue' },
  ];
  protected readonly levels: readonly EvaLevelBarsColumn[] = [
    { key: 'a', label: 'A', value: 82 },
    { key: 'b', label: 'B', value: 64, tone: 'amber' },
    { key: 'c', label: 'C', value: 91, tone: 'red' },
    { key: 'd', label: 'D', value: 38, tone: 'mint' },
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
}
