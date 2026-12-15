import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  connectorsPreset,
  evaConnectorsAutoplay,
  evaFlowIntrusion,
  EvaButtonDirective,
  EvaConnectorsComponent,
  EvaFlowComponent,
  EvaSegmentedComponent,
  EvaSystemMapComponent,
  systemMapKubernetes,
  systemMapTriad,
  type EvaFlowGraph,
  type EvaFlowIntrusion,
  type EvaSegment,
  type EvaSystemMapData,
  type SystemMapAlert,
  type SystemMapNode,
} from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Схемы: карта системы, граф логики (flow) и стена соединителей. */
@Component({
  selector: 'app-diagrams-section',
  imports: [
    FormsModule,
    EvaButtonDirective,
    EvaConnectorsComponent,
    EvaFlowComponent,
    EvaSegmentedComponent,
    EvaSystemMapComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Схемы</h2>
    <p class="sec-lead">Диаграммы со связями: карта системы, граф регистров и листингов и стена соединителей.</p>
    <div class="d-stack">
      <app-demo-block
        heading="SystemMap"
        description="Карта узлов и связей. Данные — nodes, links, groups, plate; готовые наборы: systemMapTriad (три камеры по уровню тревоги) и systemMapKubernetes. Двусторонний selected и событие nodeSelect."
        [code]="mapCode"
      >
        <div class="d-col">
          <eva-segmented [options]="mapOptions" [ngModel]="mapKind()" (ngModelChange)="mapKind.set($event ?? 'triad')" ariaLabel="Набор данных" />
          @if (mapKind() === 'triad') {
            <eva-segmented [options]="alertOptions" [ngModel]="alert()" (ngModelChange)="setAlert($event)" ariaLabel="Уровень тревоги" />
          }
          <eva-system-map
            [nodes]="map().nodes"
            [links]="map().links ?? []"
            [groups]="map().groups"
            [center]="map().center"
            [plate]="map().plate"
            [layout]="map().layout ?? 'auto'"
            label="Карта системы"
            [(selected)]="selected"
            (nodeSelect)="picked.set($event)"
          />
          <span class="d-out">Выбран узел: <b>{{ picked()?.label ?? '—' }}</b></span>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Flow"
        description="Граф из узлов-стеков регистров и листингов. Клик по ячейке пробивает её; узлы перетаскиваются; Ctrl + колесо — масштаб. Драйвер evaFlowIntrusion проигрывает детерминированное вторжение и отдаёт breached."
        [code]="flowCode"
      >
        <div class="d-col">
          <div class="d-row">
            <button evaButton type="button" variant="emergency" (click)="intrusion.start()" [disabled]="intrusion.running()">
              Запустить вторжение
            </button>
            <button evaButton type="button" (click)="intrusion.purge()">Сбросить</button>
            <span class="d-out">Шаг: <b>{{ intrusion.step() }} / {{ intrusion.total() }}</b></span>
          </div>
          <eva-flow [graph]="graph" [breached]="intrusion.breached()" [height]="420" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Connectors"
        description="Стена соединителей: каждый посажен или разомкнут, клик переключает. connectorsPreset(level) даёт набор по уровню тревоги, evaConnectorsAutoplay разрывает и сажает их по кругу. variant — slab или coupling."
        [code]="connectorsCode"
      >
        <div class="d-col">
          <div class="d-row">
            <button evaButton type="button" (click)="autoplay.set(!autoplay())">
              {{ autoplay() ? 'Остановить автоплей' : 'Автоплей' }}
            </button>
            <button evaButton type="button" (click)="sweep.set(sweep() + 1)">Свип</button>
          </div>
          <eva-connectors [value]="autoplay() ? played() : manual()" (valueChange)="manual.set($event)" [sweepKey]="sweep()" [sweepOnMount]="true" />
        </div>
      </app-demo-block>
    </div>
  `,
})
export class DiagramsSectionComponent {
  protected readonly mapKind = signal<string>('triad');
  protected readonly alert = signal<SystemMapAlert>('contact');
  protected readonly selected = signal<string | null>(null);
  protected readonly picked = signal<SystemMapNode | null>(null);

  protected readonly mapOptions: readonly EvaSegment[] = [
    { value: 'triad', label: 'Triad' },
    { value: 'k8s', label: 'Kubernetes' },
  ];
  protected readonly alertOptions: readonly EvaSegment[] = [
    { value: 'standby', label: 'Standby' },
    { value: 'contact', label: 'Contact' },
    { value: 'critical', label: 'Critical', tone: 'alert' },
    { value: 'berserk', label: 'Berserk', tone: 'alert' },
  ];

  protected readonly map = computed<EvaSystemMapData>(() =>
    this.mapKind() === 'k8s' ? systemMapKubernetes() : systemMapTriad(this.alert()),
  );

  /** Граф: главный стек, второй стек и листинг с портом. Ссылки вида `узел.ячейка`. */
  protected readonly graph: EvaFlowGraph = {
    nodes: [
      {
        id: 'ioq',
        type: 'stack',
        position: { x: 0, y: 20 },
        name: 'IOQsys',
        size: 'lg',
        cells: [
          { id: 'c0', label: 'ldwrd' },
          { id: 'c1', label: 'movq' },
          { id: 'c2' },
          { id: 'c3', label: 'close' },
        ],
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

  protected readonly intrusion: EvaFlowIntrusion;

  /** Стена соединителей: ручной режим и автоплей. */
  protected readonly manual = signal<readonly string[]>(connectorsPreset('standby'));
  protected readonly autoplay = signal(false);
  protected readonly sweep = signal(0);
  protected readonly played: ReturnType<typeof evaConnectorsAutoplay>;

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.intrusion = evaFlowIntrusion(signal(this.graph), { origin: 'ioq', seed: 4 }, destroyRef);
    this.played = evaConnectorsAutoplay(signal(connectorsPreset('standby')), destroyRef);
  }

  /** Меняет уровень тревоги карты (значение приходит из сегментного переключателя). */
  protected setAlert(v: string | null): void {
    this.alert.set((v ?? 'standby') as SystemMapAlert);
  }

  protected readonly mapCode = `import { systemMapTriad, systemMapKubernetes } from '@isawyourei/eva-ui';

readonly data = systemMapTriad('contact');   // 'standby' | 'contact' | 'critical' | 'berserk'
readonly selected = signal<string | null>(null);

<eva-system-map
  [nodes]="data.nodes" [links]="data.links ?? []"
  [groups]="data.groups" [center]="data.center" [plate]="data.plate"
  label="Карта системы"
  [(selected)]="selected"
  (nodeSelect)="onPick($event)"
/>`;

  protected readonly flowCode = `readonly graph: EvaFlowGraph = {
  nodes: [
    { id: 'ioq', type: 'stack', position: { x: 0, y: 20 }, name: 'IOQsys', size: 'lg',
      cells: [{ id: 'c0', label: 'ldwrd' }, { id: 'c3', label: 'close' }] },
    { id: 'rx', type: 'stack', position: { x: 280, y: 0 }, name: 'RXsys',
      cells: [{ id: 'r0', label: 'popq' }] },
    { id: 'lst', type: 'listing', position: { x: 520, y: 10 }, lines: 28, seed: 7,
      ports: [{ id: 'p0', at: 6 }] },
  ],
  links: [
    { id: 'l1', from: 'ioq.c3', to: 'rx.r0', weight: 2 },
    { id: 'l3', from: 'rx.r0', to: 'lst.p0', weight: 3 },
  ],
};

// вторжение: детерминированный план по зерну
readonly intrusion = evaFlowIntrusion(signal(this.graph), { origin: 'ioq', seed: 4 }, inject(DestroyRef));

<eva-flow [graph]="graph" [breached]="intrusion.breached()" [height]="420" />
<button (click)="intrusion.start()">Запустить</button>`;

  protected readonly connectorsCode = `readonly manual = signal(connectorsPreset('standby'));
readonly played = evaConnectorsAutoplay(signal(connectorsPreset('standby')), inject(DestroyRef));

<eva-connectors [value]="manual()" (valueChange)="manual.set($event)" [sweepKey]="sweep()" [sweepOnMount]="true" />
<eva-connectors [value]="played()" variant="coupling" />   <!-- автоплей -->`;
}
