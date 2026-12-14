import { TestBed } from '@angular/core/testing';
import { EvaScopeComponent } from './eva-scope.component';

describe('eva-scope', () => {
  const channels = [
    { id: 'a', label: 'LINK 01' },
    { id: 'b', label: 'LINK 02' },
  ];

  it('рисует трассу на каждый канал и отдаёт худшее состояние', () => {
    const f = TestBed.createComponent(EvaScopeComponent);
    f.componentRef.setInput('channels', channels);
    f.componentRef.setInput('frame', {
      t: 0,
      offsets: { a: 0, b: 40 },
      states: { a: 'lock', b: 'out' },
      loss: 0,
      controlled: true,
      history: {},
    });
    f.detectChanges();
    const svg = f.nativeElement.querySelector('svg') as SVGSVGElement;
    expect(svg.getAttribute('data-state')).toBe('out');
    const traces = f.nativeElement.querySelectorAll('[data-sync-scope]');
    expect(traces.length).toBe(2);
    expect((traces[0] as SVGPathElement).getAttribute('d')?.startsWith('M')).toBe(true);
  });

  it('скрывает эталон и плашку тревоги, когда они отключены', () => {
    const f = TestBed.createComponent(EvaScopeComponent);
    f.componentRef.setInput('channels', channels);
    f.componentRef.setInput('showReference', false);
    f.componentRef.setInput('alarm', null);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-sync-ref')).toBeNull();
    expect(f.nativeElement.querySelector('.eu-sync-alarm')).toBeNull();
  });
});
