import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { EvaFlowComponent } from './eva-flow.component';
import { type EvaFlowGraph, type EvaFlowNodePosition, planEvaFlowIntrusion } from './eva-flow.model';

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

@Component({
  imports: [EvaFlowComponent],
  template: `
    <eva-flow
      [graph]="graph"
      [interactive]="interactive"
      [nodesDraggable]="nodesDraggable"
      (nodesChange)="changes = [...changes, $event]"
      [height]="360"
    />
  `,
})
class DragHostComponent {
  graph = GRAPH;
  interactive = true;
  nodesDraggable = true;
  changes: EvaFlowNodePosition[][] = [];
}

/** Заглушка PointerEvent для jsdom: MouseEvent с pointerId (jsdom его не реализует). */
function pointer(el: Element, type: string, x: number, y: number, pointerId = 1): void {
  const ev = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(ev, 'pointerId', { value: pointerId });
  el.dispatchEvent(ev);
}

function nodeEl(root: HTMLElement, id: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
  if (!el) throw new Error(`нет узла ${id}`);
  return el;
}

function setup(configure: (h: DragHostComponent) => void = () => undefined) {
  const f = TestBed.createComponent(DragHostComponent);
  configure(f.componentInstance);
  f.detectChanges();
  const flow = f.debugElement.query(By.directive(EvaFlowComponent)).componentInstance as EvaFlowComponent;
  return { f, el: f.nativeElement as HTMLElement, flow };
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

  describe('перетаскивание узлов', () => {
    it('pointerdown → pointermove → pointerup двигает узел и отдаёт nodesChange', async () => {
      const { f, el } = setup();
      await f.whenStable();
      const node = nodeEl(el, 'a');
      pointer(node, 'pointerdown', 100, 100);
      pointer(node, 'pointermove', 140, 130);
      f.detectChanges();
      expect(node.style.left).toBe('40px');
      expect(node.style.top).toBe('30px');
      pointer(node, 'pointerup', 140, 130);
      f.detectChanges();
      expect(f.componentInstance.changes.length).toBe(1);
      const a = f.componentInstance.changes[0].find((p) => p.id === 'a');
      expect(a).toEqual({ id: 'a', x: 40, y: 30 });
    });

    it('линия следует за перетащенным узлом', async () => {
      const { f, el } = setup();
      await f.whenStable();
      const node = nodeEl(el, 'a');
      const before = el.querySelector('.react-flow__edge')?.getAttribute('d');
      pointer(node, 'pointerdown', 100, 100);
      pointer(node, 'pointermove', 100, 160);
      f.detectChanges();
      const after = el.querySelector('.react-flow__edge')?.getAttribute('d');
      expect(after).toBeDefined();
      expect(after).not.toBe(before);
      pointer(node, 'pointerup', 100, 160);
    });

    it('сдвиг меньше порога не двигает узел и не отдаёт nodesChange', async () => {
      const { f, el } = setup();
      await f.whenStable();
      const node = nodeEl(el, 'a');
      pointer(node, 'pointerdown', 100, 100);
      pointer(node, 'pointermove', 102, 101);
      pointer(node, 'pointerup', 102, 101);
      f.detectChanges();
      expect(node.style.left).toBe('0px');
      expect(f.componentInstance.changes.length).toBe(0);
    });

    it('клик по узлу без движения не двигает его', async () => {
      const { f, el } = setup();
      await f.whenStable();
      const node = nodeEl(el, 'b');
      pointer(node, 'pointerdown', 50, 50);
      pointer(node, 'pointerup', 50, 50);
      f.detectChanges();
      expect(node.style.left).toBe('260px');
      expect(f.componentInstance.changes.length).toBe(0);
    });

    it('interactive=false отключает перетаскивание', async () => {
      const { f, el } = setup((h) => {
        h.interactive = false;
      });
      await f.whenStable();
      const node = nodeEl(el, 'a');
      pointer(node, 'pointerdown', 100, 100);
      pointer(node, 'pointermove', 200, 200);
      pointer(node, 'pointerup', 200, 200);
      f.detectChanges();
      expect(node.style.left).toBe('0px');
      expect(f.componentInstance.changes.length).toBe(0);
    });

    it('nodesDraggable=false отключает перетаскивание узлов, но не панораму', async () => {
      const { f, el } = setup((h) => {
        h.nodesDraggable = false;
      });
      await f.whenStable();
      const node = nodeEl(el, 'a');
      pointer(node, 'pointerdown', 100, 100);
      pointer(node, 'pointermove', 200, 200);
      pointer(node, 'pointerup', 200, 200);
      f.detectChanges();
      expect(node.style.left).toBe('0px');
      expect(f.componentInstance.changes.length).toBe(0);
    });

    it('сброс через resetNodePositions возвращает позиции из графа', async () => {
      const { f, el, flow } = setup();
      await f.whenStable();
      const node = nodeEl(el, 'a');
      pointer(node, 'pointerdown', 100, 100);
      pointer(node, 'pointermove', 140, 130);
      pointer(node, 'pointerup', 140, 130);
      f.detectChanges();
      expect(node.style.left).toBe('40px');
      flow.resetNodePositions();
      f.detectChanges();
      expect(node.style.left).toBe('0px');
      expect(node.style.top).toBe('0px');
      const last = f.componentInstance.changes[f.componentInstance.changes.length - 1];
      expect(last.find((p) => p.id === 'a')).toEqual({ id: 'a', x: 0, y: 0 });
    });

    it('клавиатура: стрелка двигает узел на шаг, Shift — на крупный шаг', async () => {
      const { f, el } = setup();
      await f.whenStable();
      const node = nodeEl(el, 'a');
      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      f.detectChanges();
      expect(node.style.left).toBe('10px');
      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true }));
      f.detectChanges();
      expect(node.style.top).toBe('50px');
      expect(node.getAttribute('tabindex')).toBe('0');
    });

    it('узлы фокусируемы и не получают tabindex при interactive=false', async () => {
      const { f, el } = setup((h) => {
        h.interactive = false;
      });
      await f.whenStable();
      expect(nodeEl(el, 'a').hasAttribute('tabindex')).toBe(false);
    });
  });
});
