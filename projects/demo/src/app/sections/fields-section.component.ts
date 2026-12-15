import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  EvaHexFieldComponent,
  EvaSegmentedComponent,
  EvaSliderComponent,
  EvaTopoFullscreenFooterDirective,
  EvaTopoMapComponent,
  EvaWaveformComponent,
  type EvaHexFieldMode,
  type EvaSegment,
  type EvaTopoMarker,
  type TopoSurface,
  type TopoSurfaceMeta,
} from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Поля и карты: waveform, hex-field и две TopoMap (3D custom и реальный рельеф geo). */
@Component({
  selector: 'app-fields-section',
  imports: [
    FormsModule,
    EvaHexFieldComponent,
    EvaSegmentedComponent,
    EvaSliderComponent,
    EvaTopoFullscreenFooterDirective,
    EvaTopoMapComponent,
    EvaWaveformComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Поля и карты</h2>
    <p class="sec-lead">Canvas-компоненты: их скин пересобирается из токенов темы автоматически.</p>
    <div class="d-stack">
      <app-demo-block
        heading="Waveform"
        description="Осциллограмма сигнала и трубки смещения: phase, tolerance, amplitude, cycles, speed; title, readout, legend, reference."
        [code]="waveformCode"
      >
        <div class="d-col">
          <eva-slider ariaLabel="Фаза" [min]="-50" [max]="50" [(ngModel)]="phase" style="max-width: 420px" />
          <eva-waveform title="WAVEFORM" [phase]="phase()" [height]="220" [readout]="true" [reference]="true" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="HexField"
        description="Гексагональное поле. mode: operation, breach или spread (фронт от зерна); intensity — сила поля."
        [code]="hexCode"
      >
        <div class="d-col">
          <eva-segmented [options]="hexModes" [ngModel]="hexMode()" (ngModelChange)="setHexMode($event)" ariaLabel="Режим поля" />
          <eva-hex-field title="FIELD ACTIVE" [mode]="hexMode()" [spreadLoop]="true" [spreadDuration]="6" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="TopoMap · 3D"
        description="Процедурный рельеф surface (type custom: seed и features), renderer 3d, autoRotate. Нужен WebGL2 и пакет three."
        [code]="topoCode"
      >
        <eva-topo-map [surface]="surface" renderer="3d" [height]="420" heading="TOPO" [autoRotate]="true" />
      </app-demo-block>

      <app-demo-block
        heading="TopoMap · реальный рельеф"
        description="DEM-тайлы Terrarium вокруг Маттерхорна (нужна сеть). Маркеры, линейка высот, полноэкранный режим и свой подвал через evaTopoFullscreenFooter."
        [code]="geoCode"
      >
        <eva-topo-map
          [surface]="geoSurface"
          [markers]="geoMarkers"
          [height]="420"
          heading="GEO · MATTERHORN"
          unit="M"
          [elevationRuler]="true"
          [fullscreen]="true"
          defaultView="low"
          (surfaceLoad)="geoMeta.set($event)"
          (surfaceError)="geoError.set($event.message)"
        >
          <ng-template evaTopoFullscreenFooter let-close="close">
            <div style="display: flex; justify-content: space-between; padding: 8px 12px; font: 12px monospace">
              <span>DEM TERRARIUM · {{ geoMeta() ? geoMeta()!.min + '..' + geoMeta()!.max + ' M' : geoError() || 'LOADING' }}</span>
              <button type="button" (click)="close()">EXIT</button>
            </div>
          </ng-template>
        </eva-topo-map>
      </app-demo-block>
    </div>
  `,
})
export class FieldsSectionComponent {
  protected readonly phase = signal(12);
  protected readonly hexMode = signal<EvaHexFieldMode>('operation');
  protected readonly hexModes: readonly EvaSegment[] = [
    { value: 'operation', label: 'Operation' },
    { value: 'breach', label: 'Breach', tone: 'alert' },
    { value: 'spread', label: 'Spread' },
  ];

  protected readonly surface: TopoSurface = {
    type: 'custom',
    seed: 7,
    features: [
      { kind: 'peak', x: -0.3, z: -0.2, radius: 0.45, height: 1 },
      { kind: 'caldera', x: 0.4, z: 0.3, radius: 0.35, height: 0.7 },
    ],
  };

  /** Реальный рельеф: DEM-тайлы Terrarium вокруг Маттерхорна (нужна сеть и CORS на тайлах). */
  protected readonly geoSurface: TopoSurface = { type: 'geo', lat: 45.9763, lng: 7.6586, radiusKm: 8, tiles: 2 };
  protected readonly geoMarkers: EvaTopoMarker[] = [{ id: 'summit', label: 'Matterhorn', x: 0, z: 0, detail: '4478 M' }];
  protected readonly geoMeta = signal<TopoSurfaceMeta | null>(null);
  protected readonly geoError = signal('');

  protected setHexMode(v: string | null): void {
    this.hexMode.set((v ?? 'operation') as EvaHexFieldMode);
  }

  protected readonly waveformCode = `<eva-waveform title="WAVEFORM" [phase]="phase()" [height]="220" [readout]="true" [reference]="true" />`;

  protected readonly hexCode = `<eva-hex-field title="FIELD ACTIVE" mode="spread" [spreadLoop]="true" [spreadDuration]="6" />
<!-- mode: 'operation' | 'breach' | 'spread'; [alarm]="{ word: 'BREACH' }", [tags]="[{ code: 'A1', label: 'CORE' }]" -->`;

  protected readonly topoCode = `readonly surface: TopoSurface = {
  type: 'custom',
  seed: 7,
  features: [
    { kind: 'peak', x: -0.3, z: -0.2, radius: 0.45, height: 1 },
    { kind: 'caldera', x: 0.4, z: 0.3, radius: 0.35, height: 0.7 },
  ],
};

<eva-topo-map [surface]="surface" renderer="3d" [height]="420" heading="TOPO" [autoRotate]="true" />`;

  protected readonly geoCode = `readonly geoSurface: TopoSurface = { type: 'geo', lat: 45.9763, lng: 7.6586, radiusKm: 8, tiles: 2 };
readonly markers: EvaTopoMarker[] = [{ id: 'summit', label: 'Matterhorn', x: 0, z: 0, detail: '4478 M' }];

<eva-topo-map
  [surface]="geoSurface" [markers]="markers" [height]="420"
  heading="GEO · MATTERHORN" unit="M"
  [elevationRuler]="true" [fullscreen]="true" defaultView="low"
  (surfaceLoad)="meta.set($event)" (surfaceError)="error.set($event.message)"
>
  <ng-template evaTopoFullscreenFooter let-close="close">
    <button type="button" (click)="close()">EXIT</button>
  </ng-template>
</eva-topo-map>`;
}
