import { TestBed } from '@angular/core/testing';
import { EvaAreaChartComponent, linePath, niceMax } from './eva-area-chart.component';

/** Заглушка ResizeObserver: в тестовом окружении размеры не меняются. */
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe('eva-area-chart', () => {
  beforeAll(() => {
    Object.defineProperty(globalThis, 'ResizeObserver', { value: ResizeObserverStub, configurable: true });
  });

  it('округляет шкалу вверх и строит путь по точкам', () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(3.2)).toBe(5);
    expect(linePath([[0, 0], [10, 5]], 'linear')).toBe('M0.0,0.0L10.0,5.0');
  });

  it('рисует по одной области на каждую серию', () => {
    const f = TestBed.createComponent(EvaAreaChartComponent);
    f.componentRef.setInput('data', [
      { m: 'JAN', a: 10, b: 4 },
      { m: 'FEB', a: 20, b: 8 },
      { m: 'MAR', a: 15, b: 6 },
    ]);
    f.componentRef.setInput('xKey', 'm');
    f.componentRef.setInput('series', [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B', tone: 'mint' },
    ]);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelectorAll('.eu-ac-area').length).toBe(2);
    expect(el.querySelector('.eu-ac-series[data-tone="mint"]')).not.toBeNull();
  });
});
