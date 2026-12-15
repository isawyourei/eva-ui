import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  createEvaTheme,
  EVA_PRESET_CRIMSON,
  EVA_THEMES,
  EvaHexFieldComponent,
  EvaShellComponent,
  EvaThemeService,
  EvaTopoFullscreenFooterDirective,
  EvaTopoMapComponent,
  EvaWaveformComponent,
  type EvaTheme,
  type EvaThemePreset,
  type EvaTopoMarker,
  type TopoSurface,
  type TopoSurfaceMeta,
} from '@isawyourei/eva-ui';

/** Демо-страница: тема, waveform, hex-field и TopoMap (3D) для визуальной проверки. */
@Component({
  selector: 'app-demo',
  imports: [
    EvaShellComponent,
    EvaWaveformComponent,
    EvaHexFieldComponent,
    EvaTopoMapComponent,
    EvaTopoFullscreenFooterDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-shell>
      <div style="padding: 24px; display: grid; gap: 24px; min-height: 100vh; box-sizing: border-box">
        <div style="display: flex; gap: 8px">
          @for (t of themes; track t.id) {
            <button type="button" [attr.data-theme-btn]="t.id" (click)="set(t.id)">{{ t.label }}</button>
          }
          @for (p of presets; track p.id) {
            <button type="button" [attr.data-theme-btn]="p.id" (click)="setPreset(p)">{{ p.label }}</button>
          }
        </div>
        <eva-waveform title="WAVEFORM" [height]="220" />
        <eva-hex-field title="FIELD ACTIVE" />
        <eva-topo-map [surface]="surface" renderer="3d" [height]="420" heading="TOPO" [autoRotate]="true" />
        <eva-topo-map
          [surface]="geoSurface"
          [markers]="geoMarkers"
          [height]="420"
          heading="GEO · MATTERHORN"
          unit="M"
          [elevationRuler]="true"
          [fullscreen]="true"
          defaultView="low"
          (surfaceLoad)="geoMeta = $event"
          (surfaceError)="geoError = $event.message"
        >
          <ng-template evaTopoFullscreenFooter let-close="close">
            <div style="display: flex; justify-content: space-between; padding: 8px 12px; font: 12px monospace">
              <span>DEM TERRARIUM · {{ geoMeta ? geoMeta.min + '..' + geoMeta.max + ' M' : geoError || 'LOADING' }}</span>
              <button type="button" (click)="close()">EXIT</button>
            </div>
          </ng-template>
        </eva-topo-map>
      </div>
    </eva-shell>
  `,
})
export class DemoComponent {
  private readonly svc = inject(EvaThemeService);
  protected readonly themes = EVA_THEMES;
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
  protected geoMeta: TopoSurfaceMeta | null = null;
  protected geoError = '';

  /** Пресеты поверх Original: готовый Crimson и тема, собранная из одного цвета. */
  protected readonly presets: readonly EvaThemePreset[] = [
    EVA_PRESET_CRIMSON,
    createEvaTheme({ id: 'cyan', label: 'Cyan (из #00c8ff)', accent: '#00c8ff' }),
    createEvaTheme({ id: 'violet', label: 'Violet (из #9b6bff)', accent: '#9b6bff', base: 'modern' }),
  ];

  protected set(t: EvaTheme): void {
    this.svc.setTheme(t);
  }

  protected setPreset(p: EvaThemePreset): void {
    this.svc.setPreset(p);
  }
}
