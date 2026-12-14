import { TestBed } from '@angular/core/testing';
import { EvaAlertFlashComponent } from './eva-alert-flash.component';

describe('eva-alert-flash', () => {
  it('в варианте danger показывает слово по умолчанию и метки в углах', () => {
    const f = TestBed.createComponent(EvaAlertFlashComponent);
    f.componentRef.setInput('variant', 'danger');
    f.componentRef.setInput('contained', true);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.eu-af')?.getAttribute('data-variant')).toBe('danger');
    expect(el.querySelector('.eu-af-word')?.textContent?.trim()).toBe('DANGER');
    expect(el.querySelectorAll('.eu-af-tag').length).toBe(2);
  });

  it('при open=false ничего не рисует', () => {
    const f = TestBed.createComponent(EvaAlertFlashComponent);
    f.componentRef.setInput('open', false);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-af')).toBeNull();
  });
});
