import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaSystemMapComponent } from './eva-system-map.component';
import { SystemMapNode, EvaSystemMapData } from './system-map-model';
import { systemMapFail, systemMapTriad } from './system-map-presets';

@Component({
  imports: [EvaSystemMapComponent],
  template: `
    <eva-system-map
      [nodes]="data().nodes"
      [links]="data().links ?? []"
      [center]="data().center"
      [plate]="data().plate"
      [layout]="data().layout ?? 'auto'"
      (nodeSelect)="picked = $event"
    />
  `,
})
class HostComponent {
  readonly data = signal<EvaSystemMapData>(systemMapTriad('contact'));
  picked: SystemMapNode | null = null;
}

describe('eva-system-map', () => {
  beforeEach(() => {
    // заглушки браузерных API, которых нет в jsdom
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    });
    HTMLCanvasElement.prototype.getContext = (): null => null;
  });

  afterEach(() => vi.unstubAllGlobals());

  it('рисует триаду: три камеры и центральную плашку', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.eu-sysmap')?.getAttribute('data-layout')).toBe('triad');
    expect(el.querySelectorAll('.eu-sm-slab').length).toBe(3);
    expect(el.querySelectorAll('.eu-sm-core').length).toBe(1);
    expect(el.querySelector('.eu-sm-title-jp')?.textContent).toContain('決議');
  });

  it('клик по слэбу выбирает узел, повторный клик снимает выбор', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const slab = el.querySelector<SVGGElement>('.eu-sm-slab');
    slab?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    f.detectChanges();
    expect(f.componentInstance.picked?.kind).toBe('chamber');
    slab?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    f.detectChanges();
    expect(f.componentInstance.picked).toBeNull();
  });

  it('systemMapFail рвёт группу: хаб фейлится, остальные уходят в offline', () => {
    const data = systemMapFail(
      {
        nodes: [
          { id: 'hub', label: 'HUB', group: 'g', hub: true },
          { id: 'a', label: 'A', group: 'g' },
        ],
      },
      ['hub'],
    );
    expect(data.nodes.find((n) => n.id === 'hub')?.status).toBe('fail');
    expect(data.nodes.find((n) => n.id === 'a')?.status).toBe('offline');
  });
});
