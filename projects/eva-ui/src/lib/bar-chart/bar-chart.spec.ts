import { TestBed } from '@angular/core/testing';
import { EvaBarChartComponent } from './eva-bar-chart.component';

/** Заглушка ResizeObserver: в тестовом окружении размеры не меняются. */
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe('eva-bar-chart', () => {
  beforeAll(() => {
    Object.defineProperty(globalThis, 'ResizeObserver', { value: ResizeObserverStub, configurable: true });
  });

  it('рисует прямоугольник на каждую серию и колонку', () => {
    const f = TestBed.createComponent(EvaBarChartComponent);
    f.componentRef.setInput('data', [
      { h: '00', core: 60, aux: 20 },
      { h: '01', core: 70, aux: 25 },
      { h: '02', core: 50, aux: 10 },
    ]);
    f.componentRef.setInput('xKey', 'h');
    f.componentRef.setInput('series', [
      { key: 'core', label: 'Core' },
      { key: 'aux', label: 'Aux' },
    ]);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.eu-bc-bar').length).toBe(6);
    expect(f.nativeElement.querySelector('.eu-bc-ceiling')).toBeNull();
  });

  it('с spike рисует потолок всплеска', () => {
    const f = TestBed.createComponent(EvaBarChartComponent);
    f.componentRef.setInput('data', [{ h: '00', core: 60 }]);
    f.componentRef.setInput('xKey', 'h');
    f.componentRef.setInput('series', [{ key: 'core', label: 'Core' }]);
    f.componentRef.setInput('spike', false);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-bc-ceiling')).not.toBeNull();
  });
});
