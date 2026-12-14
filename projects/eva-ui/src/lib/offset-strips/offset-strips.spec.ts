import { TestBed } from '@angular/core/testing';
import { EvaOffsetStripsComponent } from './eva-offset-strips.component';

describe('eva-offset-strips', () => {
  beforeEach(() => {
    // ResizeObserver нет в jsdom: заглушка только для теста (широкая раскладка)
    vi.stubGlobal('ResizeObserver', class { observe(): void { /* заглушка */ } disconnect(): void { /* заглушка */ } });
  });

  it('показывает значение со знаком и тег состояния для каждой полосы', () => {
    const f = TestBed.createComponent(EvaOffsetStripsComponent);
    f.componentRef.setInput('channels', [{ id: 'a', label: 'LINK 01' }]);
    f.componentRef.setInput('frame', {
      t: 0,
      offsets: { a: 5 },
      states: { a: 'out' },
      loss: 0,
      controlled: true,
      history: { a: [0, 2, 5] },
    });
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-sync-val').textContent).toBe('+5.0°');
    expect(f.nativeElement.querySelector('.eu-sync-tag text').textContent).toContain('OUT OF PHASE');
    expect((f.nativeElement.querySelector('[data-sync-hist-in]') as SVGPathElement).getAttribute('d')?.startsWith('M')).toBe(true);
  });

  it('без тегов не выводит блок тегов', () => {
    const f = TestBed.createComponent(EvaOffsetStripsComponent);
    f.componentRef.setInput('channels', [{ id: 'a', label: 'LINK 01' }]);
    f.componentRef.setInput('showTags', false);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-sync-tag')).toBeNull();
  });
});
