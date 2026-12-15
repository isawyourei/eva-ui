import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  EVA_THEMES,
  EvaHexFieldComponent,
  EvaShellComponent,
  EvaThemeService,
  EvaTopoMapComponent,
  EvaWaveformComponent,
  type EvaTheme,
  type TopoSurface,
} from '@isawyourei/eva-ui';

/** Демо-страница: тема, waveform, hex-field и TopoMap (3D) для визуальной проверки. */
@Component({
  selector: 'app-demo',
  imports: [EvaShellComponent, EvaWaveformComponent, EvaHexFieldComponent, EvaTopoMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-shell>
      <div style="padding: 24px; display: grid; gap: 24px; min-height: 100vh; box-sizing: border-box">
        <div style="display: flex; gap: 8px">
          @for (t of themes; track t.id) {
            <button type="button" [attr.data-theme-btn]="t.id" (click)="set(t.id)">{{ t.label }}</button>
          }
        </div>
        <eva-waveform title="WAVEFORM" [height]="220" />
        <eva-hex-field title="FIELD ACTIVE" />
        <eva-topo-map [surface]="surface" renderer="3d" [height]="420" heading="TOPO" [autoRotate]="true" />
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

  protected set(t: EvaTheme): void {
    this.svc.setTheme(t);
  }
}
