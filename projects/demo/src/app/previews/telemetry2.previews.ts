import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  createEvaSyncModel,
  evaSyncPreset,
  systemMapFleet,
  systemMapKubernetes,
  systemMapTriad,
  EvaButtonDirective,
  EvaOffsetStripsComponent,
  EvaPhasePlotComponent,
  EvaScopeComponent,
  EvaSegmentedComponent,
  EvaStatTileComponent,
  EvaStatusPlateComponent,
  EvaSystemMapComponent,
  EvaTopoFullscreenFooterDirective,
  EvaTopoMapComponent,
  type EvaSegment,
  type EvaSyncAlert,
  type EvaSyncModel,
  type EvaSystemMapData,
  type EvaTopoLayer,
  type EvaTopoMarker,
  type SystemMapAlert,
  type SystemMapNode,
  type TopoSurface,
  type TopoSurfaceMeta,
} from '@isawreirecently/eva-ui';

const OUT = `.out { margin: 0; font: 400 12px/1.5 var(--eva-mono), monospace; color: var(--eu-muted); } .out b { color: var(--eu-ink); font-weight: 400; }`;
const ROW = `.row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; } .col { display: flex; flex-direction: column; gap: 14px; min-width: 0; }`;

/** Создаёт модель синхронизации для превью (нужен injection context). */
function syncModel(level: EvaSyncAlert = 'standby'): EvaSyncModel {
  const preset = evaSyncPreset(level);
  return createEvaSyncModel(
    preset.channels,
    { scenario: preset.scenario, threshold: preset.threshold, duration: preset.duration },
    inject(DestroyRef),
  );
}

const LEVELS: readonly EvaSegment[] = [
  { value: 'standby', label: 'Standby' },
  { value: 'contact', label: 'Contact' },
  { value: 'critical', label: 'Critical', tone: 'alert' },
  { value: 'berserk', label: 'Berserk', tone: 'alert' },
];

/* ------------------------------ sync-панели ------------------------------ */

@Component({
  selector: 'pv-phase-plot',
  imports: [EvaPhasePlotComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-phase-plot [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />`,
})
export class PvPhasePlotComponent {
  protected readonly model = syncModel('contact');
}

@Component({
  selector: 'pv-phase-plot-shared',
  imports: [EvaPhasePlotComponent, EvaStatTileComponent, EvaStatusPlateComponent, EvaSegmentedComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-segmented [options]="levels" [ngModel]="level()" (ngModelChange)="setLevel($event)" ariaLabel="Alert level" />
      <div class="row">
        <eva-stat-tile label="Sync ratio" labelJp="同期率" [value]="model.reading().ratio.toFixed(0)" unit="%" [caption]="model.reading().worst.label" />
        <eva-status-plate [tone]="tone()" [label]="model.reading().state.toUpperCase()" />
      </div>
      <eva-phase-plot [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />
    </div>
  `,
  styles: ROW,
})
export class PvPhasePlotSharedComponent {
  protected readonly model = syncModel('standby');
  protected readonly levels = LEVELS;
  protected readonly level = signal<EvaSyncAlert>('standby');
  protected readonly tone = computed(() => {
    const s = this.model.reading().state;
    return s === 'lock' ? 'ok' : s === 'drift' ? 'warn' : 'alert';
  });

  protected setLevel(v: string | null): void {
    const level = (v ?? 'standby') as EvaSyncAlert;
    this.level.set(level);
    this.model.setScenario(evaSyncPreset(level).scenario);
  }
}

@Component({
  selector: 'pv-scope',
  imports: [EvaScopeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-scope [model]="model" [channels]="model.channels" />`,
})
export class PvScopeComponent {
  protected readonly model = syncModel('standby');
}

@Component({
  selector: 'pv-scope-lost',
  imports: [EvaScopeComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <div class="row">
        <button evaButton type="button" variant="emergency" (click)="model.setScenario('lost')">Lose sync</button>
        <button evaButton type="button" (click)="model.setScenario('locked')">Lock</button>
      </div>
      <eva-scope [model]="model" [channels]="model.channels" alarm="OUT OF PHASE" alarmJp="位相逸脱" />
    </div>
  `,
  styles: ROW,
})
export class PvScopeLostComponent {
  protected readonly model = syncModel('berserk');
}

@Component({
  selector: 'pv-offset-strips',
  imports: [EvaOffsetStripsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-offset-strips [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />`,
})
export class PvOffsetStripsComponent {
  protected readonly model = syncModel('contact');
}

@Component({
  selector: 'pv-offset-strips-controlled',
  imports: [EvaOffsetStripsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-offset-strips
      [model]="model"
      [channels]="model.channels"
      [threshold]="model.threshold"
      [range]="model.range"
      [history]="8"
      [tags]="tags"
    />
  `,
})
export class PvOffsetStripsControlledComponent {
  protected readonly model = syncModel('critical');
  protected readonly tags = {
    lock: { label: 'OK' },
    drift: { label: 'SLIP' },
    out: { label: 'LOST' },
  };
}

/* ------------------------------ system map ------------------------------ */

@Component({
  selector: 'pv-system-map',
  imports: [EvaSystemMapComponent, EvaSegmentedComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-segmented [options]="levels" [ngModel]="alert()" (ngModelChange)="setAlert($event)" ariaLabel="Alert level" />
      <eva-system-map
        [nodes]="map().nodes"
        [links]="map().links ?? []"
        [groups]="map().groups"
        [center]="map().center"
        [plate]="map().plate"
        [layout]="map().layout ?? 'auto'"
        label="System map"
        [(selected)]="selected"
        (nodeSelect)="picked.set($event)"
      />
      <span class="out">Selected node: <b>{{ picked()?.label ?? '—' }}</b></span>
    </div>
  `,
  styles: ROW + OUT,
})
export class PvSystemMapComponent {
  protected readonly levels = LEVELS;
  protected readonly alert = signal<SystemMapAlert>('contact');
  protected readonly selected = signal<string | null>(null);
  protected readonly picked = signal<SystemMapNode | null>(null);
  protected readonly map = computed<EvaSystemMapData>(() => systemMapTriad(this.alert()));

  protected setAlert(v: string | null): void {
    this.alert.set((v ?? 'standby') as SystemMapAlert);
  }
}

@Component({
  selector: 'pv-system-map-triad',
  imports: [EvaSystemMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-system-map [nodes]="map.nodes" [links]="map.links ?? []" [groups]="map.groups" [center]="map.center" [plate]="map.plate" label="Triad, berserk" />`,
})
export class PvSystemMapTriadComponent {
  protected readonly map: EvaSystemMapData = systemMapTriad('berserk');
}

@Component({
  selector: 'pv-system-map-k8s',
  imports: [EvaSystemMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-system-map [nodes]="map.nodes" [links]="map.links ?? []" [groups]="map.groups" [center]="map.center" [plate]="map.plate" [layout]="map.layout ?? 'auto'" label="Kubernetes" />`,
})
export class PvSystemMapK8sComponent {
  protected readonly map: EvaSystemMapData = systemMapKubernetes();
}

@Component({
  selector: 'pv-system-map-fleet',
  imports: [EvaSystemMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-system-map [nodes]="map.nodes" [links]="map.links ?? []" [groups]="map.groups" [center]="map.center" [plate]="map.plate" [layout]="map.layout ?? 'auto'" label="Fleet" />`,
})
export class PvSystemMapFleetComponent {
  protected readonly map: EvaSystemMapData = systemMapFleet();
}

/* ------------------------------ topo map ------------------------------ */

const SURFACE: TopoSurface = {
  type: 'custom',
  seed: 7,
  features: [
    { kind: 'peak', x: -0.3, z: -0.2, radius: 0.45, height: 1 },
    { kind: 'caldera', x: 0.4, z: 0.3, radius: 0.35, height: 0.7 },
  ],
};

@Component({
  selector: 'pv-topo-map',
  imports: [EvaTopoMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-topo-map [surface]="surface" renderer="3d" [height]="420" heading="TOPO" [autoRotate]="true" />`,
})
export class PvTopoMapComponent {
  protected readonly surface = SURFACE;
}

@Component({
  selector: 'pv-topo-map-stack',
  imports: [EvaTopoMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-topo-map [surface]="surface" [layers]="layers" defaultView="stack" [height]="420" heading="STACKED LAYERS" />`,
})
export class PvTopoMapStackComponent {
  protected readonly surface = SURFACE;
  protected readonly layers: EvaTopoLayer[] = [
    { id: 'heat', kind: 'heatmap', label: 'HEAT' },
    { id: 'grid', kind: 'grid', label: 'GRID' },
    { id: 'contours', kind: 'contours', label: 'CONTOURS' },
  ];
}

@Component({
  selector: 'pv-topo-map-matrix',
  imports: [EvaTopoMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-topo-map [surface]="surface" [spikes]="spikes" [height]="420" heading="2D MATRIX AND SPIKE" />`,
})
export class PvTopoMapMatrixComponent {
  protected readonly surface: TopoSurface = Array.from({ length: 24 }, (_, i) =>
    Array.from({ length: 24 }, (_, j) => Math.sin(i / 3) * Math.cos(j / 4) * 40 + 50),
  );
  protected readonly spikes = [{ id: 's1', x: 0.2, z: -0.1, amplitude: 1.35 }];
}

@Component({
  selector: 'pv-topo-map-flat',
  imports: [EvaTopoMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<eva-topo-map surface="flat" [height]="360" heading="FLAT SURFACE" />`,
})
export class PvTopoMapFlatComponent {}

@Component({
  selector: 'pv-topo-map-geo',
  imports: [EvaTopoMapComponent, EvaTopoFullscreenFooterDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-topo-map
      [surface]="surface"
      [markers]="markers"
      [height]="420"
      heading="GEO · MATTERHORN"
      unit="M"
      [elevationRuler]="true"
      [fullscreen]="true"
      defaultView="low"
      (surfaceLoad)="meta.set($event)"
      (surfaceError)="error.set($event.message)"
    >
      <ng-template evaTopoFullscreenFooter let-close="close">
        <div class="foot">
          <span>DEM TERRARIUM · {{ meta() ? meta()!.min + '..' + meta()!.max + ' M' : error() || 'LOADING' }}</span>
          <button type="button" (click)="close()">EXIT</button>
        </div>
      </ng-template>
    </eva-topo-map>
  `,
  styles: `.foot { display: flex; justify-content: space-between; padding: 8px 12px; font: 12px var(--eva-mono), monospace; }`,
})
export class PvTopoMapGeoComponent {
  protected readonly surface: TopoSurface = { type: 'geo', lat: 45.9763, lng: 7.6586, radiusKm: 8, tiles: 2 };
  protected readonly markers: EvaTopoMarker[] = [{ id: 'summit', label: 'Matterhorn', x: 0, z: 0, detail: '4478 M' }];
  protected readonly meta = signal<TopoSurfaceMeta | null>(null);
  protected readonly error = signal('');
}
