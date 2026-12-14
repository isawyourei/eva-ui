import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaFlowComponent } from './eva-flow.component';
import { type EvaFlowGraph, planEvaFlowIntrusion } from './eva-flow.model';

const GRAPH: EvaFlowGraph = {
  nodes: [
    {
      id: 'a',
      type: 'stack',
      position: { x: 0, y: 0 },
      name: 'IOQsys',
      cells: [{ id: 'a0', label: 'ldwrd' }, { id: 'a1' }, { id: 'a2', label: 'close' }],
    },
    {
      id: 'b',
      type: 'stack',
      position: { x: 260, y: 40 },
      name: 'RXsys',
      cells: [{ id: 'b0', label: 'popq' }, { id: 'b1', label: 'rts' }],
    },
  ],
  links: [{ id: 'a-b', from: 'a.a2', to: 'b.b0', weight: 2 }],
};

@Component({
  imports: [EvaFlowComponent],
  template: `<eva-flow [graph]="graph" [breached]="breached()" (breachedChange)="last = $event" [height]="360" />`,
})
class HostComponent {
  graph = GRAPH;
  breached = signal<string[]>([]);
  last: string[] = [];
}

describe('eva-flow', () => {
  it('рисует стеки и ячейки с подписями', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.eu-flow-stack').length).toBe(2);
    expect(el.querySelectorAll('.eu-flow-cell').length).toBe(5);
    expect(el.querySelector('.eu-flow')?.getAttribute('data-intrusion')).toBeNull();
  });

  it('клик по ячейке отдаёт новый список пробитых id', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    const cell = (f.nativeElement as HTMLElement).querySelector<HTMLElement>('.eu-flow-cell');
    cell?.click();
    f.detectChanges();
    expect(f.componentInstance.last).toEqual(['a0']);
  });

  it('план вторжения детерминирован и включает точку попадания', () => {
    const p1 = planEvaFlowIntrusion(GRAPH, { origin: 'b', seed: 4 });
    const p2 = planEvaFlowIntrusion(GRAPH, { origin: 'b', seed: 4 });
    expect(p1.steps.flat()).toEqual(p2.steps.flat());
    expect(p1.steps.flat()).toContain('b0');
  });
});
