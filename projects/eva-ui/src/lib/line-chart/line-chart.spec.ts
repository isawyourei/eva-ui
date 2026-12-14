import { TestBed } from '@angular/core/testing';
import { EvaLineChartComponent } from './eva-line-chart.component';

/** Заглушка ResizeObserver: в тестовом окружении размеры не меняются. */
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe('eva-line-chart', () => {
  beforeAll(() => {
    Object.defineProperty(globalThis, 'ResizeObserver', { value: ResizeObserverStub, configurable: true });
  });

  it('включает блок тревоги, когда значение достигает лимита', () => {
    const f = TestBed.createComponent(EvaLineChartComponent);
    f.componentRef.setInput('data', [
      { t: 'a', v: 2 },
      { t: 'b', v: 9 },
    ]);
    f.componentRef.setInput('xKey', 't');
    f.componentRef.setInput('series', [{ key: 'v', label: 'V' }]);
    f.componentRef.setInput('limit', 8);
    f.detectChanges();
    const labels = Array.from(f.nativeElement.querySelectorAll('.eu-lc-alarm span') as NodeListOf<HTMLElement>).map((s) => s.textContent?.trim());
    expect(labels).toEqual(['NEAR LIMIT', 'DANGER']);
  });

  it('без лимита блок тревоги пуст', () => {
    const f = TestBed.createComponent(EvaLineChartComponent);
    f.componentRef.setInput('data', [{ t: 'a', v: 50 }]);
    f.componentRef.setInput('xKey', 't');
    f.componentRef.setInput('series', [{ key: 'v', label: 'V' }]);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.eu-lc-alarm span').length).toBe(0);
  });
});
