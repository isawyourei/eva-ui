import { TestBed } from '@angular/core/testing';
import { EvaCountdownComponent } from './eva-countdown.component';

describe('eva-countdown', () => {
  it('рисует пять цифр семисегментно и подписывает время', () => {
    const f = TestBed.createComponent(EvaCountdownComponent);
    f.componentRef.setInput('mins', '4');
    f.componentRef.setInput('secs', '54');
    f.componentRef.setInput('centis', '08');
    f.detectChanges();
    const el: HTMLElement = f.nativeElement.querySelector('svg');
    expect(el.getAttribute('aria-label')).toBe('4:54.08');
    // пять цифр по семь сегментов, двоеточия рисуются кружками
    expect(el.querySelectorAll('polygon').length).toBe(35);
  });

  it('сегменты цифры 1 включают только два правых', () => {
    const f = TestBed.createComponent(EvaCountdownComponent);
    f.componentRef.setInput('mins', '1');
    f.componentRef.setInput('secs', '00');
    f.componentRef.setInput('centis', '00');
    f.detectChanges();
    const first = f.nativeElement.querySelector('polygon') as SVGPolygonElement;
    expect(first.getAttribute('class')).toBe('eu-7seg-off');
    expect(f.nativeElement.querySelectorAll('polygon.eu-7seg-on').length).toBeGreaterThan(0);
  });
});
