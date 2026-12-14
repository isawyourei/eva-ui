import { TestBed } from '@angular/core/testing';
import { EvaEmergencyHexComponent } from './eva-emergency-hex.component';

describe('eva-emergency-hex', () => {
  it('рисует плашку, два знака-треугольника и слово', () => {
    const f = TestBed.createComponent(EvaEmergencyHexComponent);
    f.componentRef.setInput('word', 'EMERGENCY');
    f.detectChanges();
    const el: HTMLElement = f.nativeElement.querySelector('svg');
    expect(el.querySelectorAll('polygon.eu-hex-mark').length).toBe(2);
    expect(el.querySelector('.eu-hex-word')?.textContent).toBe('EMERGENCY');
    expect(el.getAttribute('role')).toBe('img');
  });

  it('декоративная плитка скрыта от вспомогательных технологий', () => {
    const f = TestBed.createComponent(EvaEmergencyHexComponent);
    f.componentRef.setInput('decorative', true);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement.querySelector('svg');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('role')).toBeNull();
  });
});
