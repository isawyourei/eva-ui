import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { EvaAccordionComponent, EvaAccordionItemComponent } from './accordion/eva-accordion.component';
import { EvaAlertDialogComponent } from './alert-dialog/eva-alert-dialog.component';
import { EvaCollapsibleComponent } from './collapsible/eva-collapsible.component';
import { EvaSegmentedComponent } from './segmented/eva-segmented.component';
import { EvaSliderComponent } from './slider/eva-slider.component';
import { EvaToggleGroupComponent } from './toggle-group/eva-toggle-group.component';

@Component({
  imports: [FormsModule, EvaAccordionComponent, EvaAccordionItemComponent, EvaCollapsibleComponent, EvaSegmentedComponent,
    EvaToggleGroupComponent, EvaSliderComponent, EvaAlertDialogComponent],
  template: `
    <eva-accordion [(value)]="open">
      <eva-accordion-item value="a" heading="A">Alpha</eva-accordion-item>
      <eva-accordion-item value="b" heading="B">Beta</eva-accordion-item>
    </eva-accordion>
    <eva-collapsible heading="C" [(open)]="coll">Gamma</eva-collapsible>
    <eva-segmented [options]="segs" [(ngModel)]="seg" />
    <eva-toggle-group [options]="segs" multiple [(ngModel)]="tg" />
    <eva-slider [min]="0" [max]="10" [(ngModel)]="num" />
    <eva-alert-dialog heading="Q" (confirmed)="ok = ok + 1" (cancelled)="no = no + 1" />
  `,
})
class HostComponent {
  open = signal<readonly string[]>(['a']);
  coll = signal(false);
  segs = [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }];
  seg = 'x';
  tg: string[] = [];
  num = 3;
  ok = 0;
  no = 0;
}

describe('eva-ui виджеты 2', () => {
  async function setup() {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return { f, el: f.nativeElement as HTMLElement };
  }

  it('аккордеон открывает один элемент за раз', async () => {
    const { f, el } = await setup();
    expect(el.querySelector('.eu-acc-panel')?.textContent).toContain('Alpha');
    el.querySelectorAll<HTMLElement>('.eu-acc-trigger')[1].click();
    f.detectChanges();
    expect(f.componentInstance.open()).toEqual(['b']);
    expect(el.querySelectorAll('.eu-acc-panel').length).toBe(1);
  });

  it('collapsible раскрывается', async () => {
    const { f, el } = await setup();
    expect(el.querySelector('.eu-coll-panel')).toBeNull();
    el.querySelector<HTMLElement>('.eu-coll-head button')?.click();
    f.detectChanges();
    expect(el.querySelector('.eu-coll-panel')?.textContent).toContain('Gamma');
  });

  it('segmented и toggle-group обновляют модель', async () => {
    const { f, el } = await setup();
    el.querySelectorAll<HTMLElement>('.eu-seg-item')[1].click();
    el.querySelectorAll<HTMLElement>('.eu-toggle')[0].click();
    el.querySelectorAll<HTMLElement>('.eu-toggle')[1].click();
    f.detectChanges();
    expect(f.componentInstance.seg).toBe('y');
    expect(f.componentInstance.tg).toEqual(['x', 'y']);
  });

  it('slider меняется с клавиатуры и ограничивается диапазоном', async () => {
    const { f, el } = await setup();
    const thumb = el.querySelector<HTMLElement>('[role=slider]')!;
    expect(thumb.getAttribute('aria-valuenow')).toBe('3');
    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    thumb.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    f.detectChanges();
    expect(f.componentInstance.num).toBe(10);
  });

  it('alert-dialog эмитит confirmed / cancelled', async () => {
    const { f, el } = await setup();
    const btns = el.querySelectorAll<HTMLElement>('.eu-dialog-actions button');
    btns[1].click();
    btns[0].click();
    expect(f.componentInstance.ok).toBe(1);
    expect(f.componentInstance.no).toBe(1);
  });
});
