import { TestBed } from '@angular/core/testing';
import { EvaWaveformComponent } from './eva-waveform.component';

/* jsdom не умеет canvas, matchMedia и наблюдателей: заглушки только в тесте */
function stubBrowser(): void {
  const noopCtx = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(noopCtx as never);
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal('ResizeObserver', class { observe(): void { /* заглушка */ } unobserve(): void { /* заглушка */ } disconnect(): void { /* заглушка */ } });
  vi.stubGlobal('IntersectionObserver', class { observe(): void { /* заглушка */ } unobserve(): void { /* заглушка */ } disconnect(): void { /* заглушка */ } });
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
}

describe('eva-waveform', () => {
  beforeEach(() => {
    stubBrowser();
  });

  // заглушки глобальные: без снятия они протекают в другие спеки того же воркера (например, sync-block)
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('ставит тревогу при |phase| выше допуска и показывает знаковое значение', () => {
    const f = TestBed.createComponent(EvaWaveformComponent);
    f.componentRef.setInput('phase', 30);
    f.componentRef.setInput('title', 'Фаза');
    f.componentRef.setInput('readout', true);
    f.detectChanges();
    const root = f.nativeElement.querySelector('.eu-wf') as HTMLElement;
    expect(root.hasAttribute('data-alert')).toBe(true);
    expect(f.nativeElement.querySelector('.eu-wf-readout-val').textContent).toContain('+30');
  });

  it('в режиме эталона легенда показывает два пункта', () => {
    const f = TestBed.createComponent(EvaWaveformComponent);
    f.componentRef.setInput('reference', true);
    f.componentRef.setInput('legend', true);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.eu-wf-legend span').length).toBe(2);
    expect(f.nativeElement.querySelector('canvas').getAttribute('role')).toBe('img');
  });
});
