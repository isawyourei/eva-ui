import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaLevelBarsComponent } from './level-bars/eva-level-bars.component';
import { EvaMeterComponent, evaMeterLevel } from './meter/eva-meter.component';
import { EvaStatTileComponent } from './stat-tile/eva-stat-tile.component';
import { EvaStatusPlateComponent } from './status-plate/eva-status-plate.component';

@Component({
  imports: [EvaStatTileComponent, EvaStatusPlateComponent, EvaLevelBarsComponent, EvaMeterComponent],
  template: `
    <eva-stat-tile label="Users" [value]="12" unit="шт" caption="ok" tone="ok" />
    <eva-status-plate tone="warn" />
    <eva-level-bars [columns]="cols" [segments]="4" [threshold]="50" />
    <eva-meter [value]="90" [low]="20" [high]="80" [optimum]="100" label="M" showValue />
  `,
})
class HostComponent {
  cols = [{ key: 'a', label: 'A', value: 100 }, { key: 'b', label: 'B', value: 20 }];
}

describe('eva-ui виджеты 3', () => {
  it('рендерит плитку, плашку, уровни и шкалу', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.eu-sync-ro-v b')?.textContent).toBe('12');
    expect(el.querySelector('.eu-sync-plate')?.textContent).toContain('WARNING');
    const cols = el.querySelectorAll('.eu-life-segs');
    expect(cols[0].querySelectorAll('[data-lit=true]').length).toBe(4);
    expect(cols[1].querySelectorAll('[data-bad=true]').length).toBe(4);
    expect(el.querySelector('.eu-mtr-val')?.textContent).toBe('90%');
  });

  it('evaMeterLevel следует алгоритму <meter>', () => {
    expect(evaMeterLevel(90, { low: 20, high: 80, optimum: 100 })).toBe('optimum');
    expect(evaMeterLevel(10, { low: 20, high: 80, optimum: 100 })).toBe('critical');
    expect(evaMeterLevel(50, { low: 20, high: 80, optimum: 100 })).toBe('suboptimal');
  });
});
