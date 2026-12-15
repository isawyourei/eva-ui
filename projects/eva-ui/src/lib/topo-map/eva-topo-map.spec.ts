import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaTopoMapComponent } from './eva-topo-map.component';
import { EvaTopoMarker, TopoSurface, topoBandIndex, topoResolveSurface } from './topo-map-model';

@Component({
  imports: [EvaTopoMapComponent],
  template: `<eva-topo-map [surface]="surface()" [markers]="markers()" [selectedMarkerId]="sel()" />`,
})
class HostComponent {
  readonly surface = signal<TopoSurface>([
    [0, 10],
    [0, 10],
  ]);
  readonly markers = signal<EvaTopoMarker[]>([{ id: 'peak', label: 'Peak', x: 1, z: 0, detail: 'ridge' }]);
  readonly sel = signal<string | null>('peak');
}

describe('eva-topo-map', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    });
    HTMLCanvasElement.prototype.getContext = (): null => null;
  });

  afterEach(() => vi.unstubAllGlobals());

  it('подпись выбранного маркера берёт высоту в его точке', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('canvas')).not.toBeNull();
    expect(el.textContent).toContain('Peak · 10 M · ridge');
  });

  it('ресэмплинг сетки и полосы изолиний', () => {
    const res = topoResolveSurface([[0, 10]], 3);
    expect(res.min).toBe(0);
    expect(res.max).toBe(10);
    expect(res.cells[0]?.[2]).toBe(10);
    expect(topoBandIndex(10, 0, 10, 4)).toBe(3);
    expect(topoBandIndex(2.5, 0, 10, 99, 2.5)).toBe(1);
  });
});

describe('eva-topo-map: выбор рендерера', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    });
    HTMLCanvasElement.prototype.getContext = (): null => null;
  });

  afterEach(() => vi.unstubAllGlobals());

  it('в jsdom нет WebGL2: auto и 3d остаются на 2D canvas с data-bloom', async () => {
    for (const mode of ['auto', '3d'] as const) {
      const f = TestBed.createComponent(EvaTopoMapComponent);
      f.componentRef.setInput('surface', 'flat');
      f.componentRef.setInput('renderer', mode);
      f.detectChanges();
      await f.whenStable();
      const el = f.nativeElement as HTMLElement;
      expect(f.componentInstance.activeRenderer()).toBe('2d');
      expect(el.querySelector('.eu-tm')?.getAttribute('data-renderer')).toBe('2d');
      expect(el.querySelector('canvas')).not.toBeNull();
      f.destroy();
    }
  });
});
