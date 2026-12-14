import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CONNECTORS_TOTAL, EvaConnectorsComponent, connectorsPreset } from './eva-connectors.component';

@Component({
  imports: [EvaConnectorsComponent],
  template: `<eva-connectors [value]="seated()" (valueChange)="last = $event" />`,
})
class HostComponent {
  seated = signal<string[]>(connectorsPreset('standby'));
  last: string[] = [];
}

describe('eva-connectors', () => {
  it('пресет standby посаживает все соединители, стена рисует каждый', async () => {
    expect(connectorsPreset('standby').length).toBe(CONNECTORS_TOTAL);
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.eu-cb-bar').length).toBe(CONNECTORS_TOTAL);
    expect(el.querySelector('.eu-cb')?.getAttribute('data-seated')).toBe(`${CONNECTORS_TOTAL}/${CONNECTORS_TOTAL}`);
  });

  it('клик по соединителю разрывает его и отдаёт новый список', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    const bar = (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.eu-cb-bar');
    bar?.click();
    f.detectChanges();
    expect(f.componentInstance.last.length).toBe(CONNECTORS_TOTAL - 1);
    expect(bar?.getAttribute('aria-pressed')).toBe('true');
  });
});
