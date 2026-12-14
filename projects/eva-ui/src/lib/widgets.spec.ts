import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaDialogComponent } from './dialog/eva-dialog.component';
import { EvaProgressComponent } from './progress/eva-progress.component';
import { EvaTabComponent, EvaTabsComponent } from './tabs/eva-tabs.component';
import { EvaToastService } from './toast/eva-toast.service';

@Component({
  imports: [EvaTabsComponent, EvaTabComponent, EvaDialogComponent, EvaProgressComponent],
  template: `
    <eva-tabs [(value)]="tab">
      <eva-tab value="a" label="A">Alpha</eva-tab>
      <eva-tab value="b" label="B">Beta</eva-tab>
    </eva-tabs>
    <eva-dialog heading="Окно" (closed)="closes = closes + 1">тело</eva-dialog>
    <eva-progress label="Загрузка" [value]="42" />
  `,
})
class HostComponent {
  tab = signal('b');
  closes = 0;
}

describe('eva-ui виджеты', () => {
  it('показывает панель выбранной вкладки и переключает по клику', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.eu-tabpanel')?.textContent).toContain('Beta');
    el.querySelectorAll<HTMLElement>('.eu-tab')[0].click();
    f.detectChanges();
    expect(el.querySelector('.eu-tabpanel')?.textContent).toContain('Alpha');
    expect(f.componentInstance.tab()).toBe('a');
  });

  it('диалог эмитит closed по клику на фон и Esc', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    el.querySelector<HTMLElement>('.eu-dialog-backdrop')?.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(f.componentInstance.closes).toBe(2);
  });

  it('прогресс выставляет aria-valuenow', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelector('[role=progressbar]').getAttribute('aria-valuenow')).toBe('42');
  });

  it('тост автоматически закрывается', () => {
    vi.useFakeTimers();
    const svc = TestBed.inject(EvaToastService);
    svc.show('ok', { durationMs: 1000 });
    expect(svc.toasts().length).toBe(1);
    vi.advanceTimersByTime(1100);
    expect(svc.toasts().length).toBe(0);
    vi.useRealTimers();
  });
});
