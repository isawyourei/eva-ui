import { TestBed } from '@angular/core/testing';
import { EvaPhasePlotComponent } from './eva-phase-plot.component';

describe('eva-phase-plot', () => {
  const channels = [
    { id: 'a', label: 'LINK 01' },
    { id: 'b', label: 'LINK 02' },
  ];

  it('строит линию строки от начала шкалы к смещению канала', () => {
    const f = TestBed.createComponent(EvaPhasePlotComponent);
    f.componentRef.setInput('channels', channels);
    f.detectChanges();
    const fan = f.nativeElement.querySelector('[data-sync-fan]') as SVGPathElement;
    // первая строка: лид 84, изгиб 150, смещение 0 градусов в центре шкалы (x 243), ось на 226
    expect(fan.getAttribute('d')).toBe('M84 38.0H150L243.0 226');
    expect(f.nativeElement.querySelectorAll('.eu-sync-fan-row').length).toBe(2);
  });

  it('полоса допуска скрывается при showLimit=false', () => {
    const f = TestBed.createComponent(EvaPhasePlotComponent);
    f.componentRef.setInput('channels', channels);
    f.componentRef.setInput('showLimit', false);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-sync-band')).toBeNull();
  });
});
