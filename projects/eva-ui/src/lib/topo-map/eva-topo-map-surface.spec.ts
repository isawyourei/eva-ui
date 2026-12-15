import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EVA_TOPO_SURFACE_LOADER, EvaTopoMapComponent, type EvaTopoSurfaceLoader } from './eva-topo-map.component';
import { EvaTopoFullscreenFooterDirective } from './topo-map-fullscreen-footer.directive';
import type { TopoLoadedSurface } from './topo-map-dem';
import type { TopoSurface, TopoSurfaceMeta, TopoViewPreset } from './topo-map-model';

/** Отложенный результат загрузчика: управляется из теста. */
interface Pending {
  signal: AbortSignal;
  resolve: (v: TopoLoadedSurface) => void;
  reject: (e: Error) => void;
}

function loaded(max: number): TopoLoadedSurface {
  return {
    data: [
      [0, max],
      [0, max],
    ],
    range: [0, max],
    aspect: 1,
    meta: { min: 0, max, width: 2, height: 2, source: 'heightmap' },
  };
}

@Component({
  imports: [EvaTopoMapComponent, EvaTopoFullscreenFooterDirective],
  template: `
    <eva-topo-map
      [surface]="surface()"
      [fullscreen]="true"
      [defaultView]="dv()"
      (surfaceLoad)="loads.push($event)"
      (surfaceError)="errors.push($event)"
    >
      <ng-template evaTopoFullscreenFooter let-close="close">
        <span class="fs-foot-probe">FOOT</span><button class="fs-foot-close" (click)="close()">x</button>
      </ng-template>
    </eva-topo-map>
  `,
})
class SurfaceHost {
  readonly surface = signal<TopoSurface>({ type: 'heightmap', src: 'a.png' });
  readonly dv = signal<TopoViewPreset>('top');
  readonly loads: TopoSurfaceMeta[] = [];
  readonly errors: Error[] = [];
}

describe('eva-topo-map: асинхронная поверхность', () => {
  let pending: Pending[];

  beforeEach(() => {
    pending = [];
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    });
    HTMLCanvasElement.prototype.getContext = (): null => null;
    const loader: EvaTopoSurfaceLoader = (_s, o) =>
      new Promise<TopoLoadedSurface>((resolve, reject) => {
        pending.push({ signal: o.signal, resolve, reject });
      });
    TestBed.configureTestingModule({ providers: [{ provide: EVA_TOPO_SURFACE_LOADER, useValue: loader }] });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function settle(f: { detectChanges: () => void; whenStable: () => Promise<unknown> }): Promise<void> {
    f.detectChanges();
    await f.whenStable();
    await Promise.resolve();
    f.detectChanges();
  }

  it('пока грузится — LOADING, после загрузки — surfaceLoad с метой', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.eu-tm-status')?.textContent).toContain('LOADING');
    expect(pending.length).toBe(1);
    pending[0]?.resolve(loaded(900));
    await settle(f);
    expect(el.querySelector('.eu-tm-status')).toBeNull();
    expect(f.componentInstance.loads).toEqual([{ min: 0, max: 900, width: 2, height: 2, source: 'heightmap' }]);
  });

  it('ошибка загрузки -> surfaceError и сообщение в HUD, компонент жив', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    pending[0]?.reject(new Error('CORS blocked'));
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(f.componentInstance.errors.map((e) => e.message)).toEqual(['CORS blocked']);
    expect(el.querySelector('.eu-tm-status[data-state="error"]')?.textContent).toContain('CORS blocked');
    expect(el.querySelector('canvas')).not.toBeNull();
  });

  it('смена входа отменяет прошлый запрос и отбрасывает его результат', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    f.componentInstance.surface.set({ type: 'heightmap', src: 'b.png' });
    await settle(f);
    expect(pending.length).toBe(2);
    expect(pending[0]?.signal.aborted).toBe(true);
    expect(pending[1]?.signal.aborted).toBe(false);
    // устаревший запрос завершается позже — игнорируется (ни меты, ни ошибки)
    pending[0]?.resolve(loaded(111));
    pending[0]?.reject(new Error('late'));
    await settle(f);
    expect(f.componentInstance.loads.length).toBe(0);
    expect(f.componentInstance.errors.length).toBe(0);
    pending[1]?.resolve(loaded(222));
    await settle(f);
    expect(f.componentInstance.loads.map((m) => m.max)).toEqual([222]);
  });

  it('равный по содержимому новый объект не перезапускает загрузку', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    f.componentInstance.surface.set({ type: 'heightmap', src: 'a.png' });
    await settle(f);
    expect(pending.length).toBe(1);
  });

  it('defaultView задаёт начальный вид, если view не управляется снаружи', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    const map = f.debugElement.children[0]?.componentInstance as EvaTopoMapComponent;
    expect(map.view()).toBe('top');
    // дальнейшая смена defaultView вид не перетирает
    f.componentInstance.dv.set('low');
    await settle(f);
    expect(map.view()).toBe('top');
  });

  it('fullscreenFooter виден только в fullscreen, карта переезжает в диалог и возвращается', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.fs-foot-probe')).toBeNull();
    expect(el.querySelector('eva-dialog')).toBeNull();
    const root = el.querySelector('.eu-tm');
    const canvas = el.querySelector('canvas');

    el.querySelector<HTMLElement>('.eu-tm-fs-btn')?.click();
    await settle(f);
    await settle(f);
    expect(el.querySelector('.fs-foot-probe')?.textContent).toBe('FOOT');
    const slot = el.querySelector('eva-dialog .eu-tm-fs-slot');
    expect(slot?.contains(root ?? null)).toBe(true);
    // тот же узел canvas, не пересоздан
    expect(el.querySelector('canvas')).toBe(canvas);

    // Esc закрывает диалог, подвал исчезает, узлы возвращаются в хост
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(f);
    expect(el.querySelector('eva-dialog')).toBeNull();
    expect(el.querySelector('.fs-foot-probe')).toBeNull();
    expect(el.querySelector('eva-topo-map')?.contains(el.querySelector('.eu-tm'))).toBe(true);
    expect(el.querySelector('.eu-tm')).toBe(root);
  });

  it('кнопка из контекста подвала закрывает fullscreen', async () => {
    const f = TestBed.createComponent(SurfaceHost);
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    el.querySelector<HTMLElement>('.eu-tm-fs-btn')?.click();
    await settle(f);
    await settle(f);
    el.querySelector<HTMLElement>('.fs-foot-close')?.click();
    await settle(f);
    expect(el.querySelector('eva-dialog')).toBeNull();
  });
});
