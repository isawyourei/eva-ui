import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import {
  EvaAreaChartComponent,
  EvaBarChartComponent,
  EvaCountdownComponent,
  EvaLevelBarsComponent,
  EvaLineChartComponent,
  EvaStatTileComponent,
  EvaStatusPlateComponent,
  type AreaDatum,
  type AreaSeries,
  type EvaLevelBarsColumn,
} from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Данные: плитки, плашки, столбики уровней, графики и таймер. */
@Component({
  selector: 'app-data-section',
  imports: [
    EvaAreaChartComponent,
    EvaBarChartComponent,
    EvaCountdownComponent,
    EvaLevelBarsComponent,
    EvaLineChartComponent,
    EvaStatTileComponent,
    EvaStatusPlateComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Данные</h2>
    <p class="sec-lead">Показатели, статусы, графики и семисегментный таймер. Цвета графиков берутся из токенов темы.</p>
    <div class="d-stack">
      <app-demo-block
        heading="StatTile"
        description="Плитка показателя: label, labelJp, value, unit, caption и tone (default, ok, warn, alert)."
        [code]="statCode"
      >
        <div class="d-grid">
          <eva-stat-tile label="SYNC RATE" labelJp="同期率" value="87.4" unit="%" caption="NOMINAL" tone="ok" />
          <eva-stat-tile label="OFFSET" labelJp="偏差" value="+21.0" unit="°" caption="DRIFTING" tone="warn" />
          <eva-stat-tile label="CORE TEMP" value="412" unit="K" caption="LIMIT 400" tone="alert" />
          <eva-stat-tile label="UPTIME" value="00:42" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="StatusPlate"
        description="Короткая плашка статуса: tone (neutral, ok, warn, alert), необязательные label и labelJp; live включает aria-live."
        [code]="plateCode"
      >
        <div class="d-row">
          <eva-status-plate />
          <eva-status-plate tone="ok" />
          <eva-status-plate tone="warn" label="DRIFT" labelJp="偏差" />
          <eva-status-plate tone="alert" label="OUT OF PHASE" labelJp="位相逸脱" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="LevelBars"
        description="Сегментные столбики уровней: columns { key, label, value, max?, tone? }, segments, max, threshold с линией и подписью."
        [code]="levelCode"
      >
        <eva-level-bars
          [columns]="levels"
          [segments]="10"
          [threshold]="70"
          thresholdLabel="LIMIT"
          label="Уровни каналов"
          box
        />
      </app-demo-block>

      <app-demo-block
        heading="AreaChart"
        description="График областей: data (строки), xKey, series { key, label, tone? }; stacked, expanded, axes, legend, ranges."
        [code]="areaCode"
      >
        <eva-area-chart
          [data]="series"
          xKey="t"
          [series]="areaSeries"
          title="Нагрузка"
          titleJp="負荷"
          description="Две серии за 12 часов"
          axes
          legend
          [height]="240"
        />
      </app-demo-block>

      <app-demo-block
        heading="LineChart"
        description="Линейный график с предельным значением limit: при достижении включается блок alarm; status — строки статуса в шапке."
        [code]="lineCode"
      >
        <eva-line-chart
          [data]="series"
          xKey="t"
          [series]="lineSeries"
          [limit]="80"
          [max]="100"
          [status]="[{ label: 'LIMIT', value: '80', tone: 'amber' }]"
          title="Температура"
          dots
          legend
          [height]="260"
        />
      </app-demo-block>

      <app-demo-block
        heading="BarChart"
        description="Столбчатый график: warn и alert красят колонки по сумме, highlight выделяет индексы, tags — метки под графиком."
        [code]="barCode"
      >
        <eva-bar-chart
          [data]="series"
          xKey="t"
          [series]="barSeries"
          [warn]="60"
          [alert]="85"
          [highlight]="[3]"
          title="Выбросы"
          axes
          [height]="240"
        />
      </app-demo-block>

      <app-demo-block
        heading="Countdown"
        description="Семисегментный таймер MM:SS.CC. Принимает три строки; шасси eu-countdown-chassis оборачивает компонент снаружи."
        [code]="countdownCode"
      >
        <div class="eu-countdown-chassis" data-power="internal">
          <eva-countdown [mins]="mins()" [secs]="secs()" [centis]="centis()" />
        </div>
      </app-demo-block>
    </div>
  `,
})
export class DataSectionComponent {
  protected readonly levels: readonly EvaLevelBarsColumn[] = [
    { key: 'a', label: 'A', value: 82 },
    { key: 'b', label: 'B', value: 64, tone: 'amber' },
    { key: 'c', label: 'C', value: 91, tone: 'red' },
    { key: 'd', label: 'D', value: 38, tone: 'mint' },
    { key: 'e', label: 'E', value: 55, tone: 'grey' },
  ];

  protected readonly series: AreaDatum[] = [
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
  protected readonly areaSeries: AreaSeries[] = [
    { key: 'a', label: 'CORE A' },
    { key: 'b', label: 'CORE B', tone: 'blue' },
  ];
  protected readonly lineSeries: AreaSeries[] = [
    { key: 'a', label: 'CORE A', tone: 'amber' },
    { key: 'b', label: 'CORE B', tone: 'blue' },
  ];
  protected readonly barSeries: AreaSeries[] = [{ key: 'a', label: 'CORE A' }];

  /** Таймер: обратный отсчёт от 4:54.08. */
  private readonly left = signal(4 * 60_000 + 54_000 + 80);
  protected readonly mins = signal('4');
  protected readonly secs = signal('54');
  protected readonly centis = signal('08');

  constructor() {
    const started = performance.now();
    const id = setInterval(() => {
      const total = Math.max(0, this.left() - (performance.now() - started));
      this.mins.set(String(Math.floor(total / 60_000)));
      this.secs.set(String(Math.floor((total % 60_000) / 1000)).padStart(2, '0'));
      this.centis.set(String(Math.floor((total % 1000) / 10)).padStart(2, '0'));
    }, 80);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected readonly statCode = `<eva-stat-tile label="SYNC RATE" labelJp="同期率" value="87.4" unit="%" caption="NOMINAL" tone="ok" />`;

  protected readonly plateCode = `<eva-status-plate tone="ok" />
<eva-status-plate tone="alert" label="OUT OF PHASE" labelJp="位相逸脱" />`;

  protected readonly levelCode = `readonly levels: EvaLevelBarsColumn[] = [
  { key: 'a', label: 'A', value: 82 },
  { key: 'c', label: 'C', value: 91, tone: 'red' },
];

<eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" thresholdLabel="LIMIT" box />`;

  protected readonly areaCode = `readonly data: AreaDatum[] = [{ t: '00', a: 22, b: 12 }, { t: '02', a: 31, b: 18 } /* … */];
readonly series: AreaSeries[] = [{ key: 'a', label: 'CORE A' }, { key: 'b', label: 'CORE B', tone: 'blue' }];

<eva-area-chart [data]="data" xKey="t" [series]="series" title="Нагрузка" axes legend [height]="240" />`;

  protected readonly lineCode = `<eva-line-chart
  [data]="data" xKey="t" [series]="series"
  [limit]="80" [max]="100"
  [status]="[{ label: 'LIMIT', value: '80', tone: 'amber' }]"
  title="Температура" dots legend
/>`;

  protected readonly barCode = `<eva-bar-chart [data]="data" xKey="t" [series]="series"
               [warn]="60" [alert]="85" [highlight]="[3]" title="Выбросы" axes />`;

  protected readonly countdownCode = `<div class="eu-countdown-chassis" data-power="internal">
  <eva-countdown mins="4" secs="54" centis="08" />
</div>`;
}
