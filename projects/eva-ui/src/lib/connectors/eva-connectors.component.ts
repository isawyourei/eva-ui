import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Signal,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { EvaSfxService } from '../sfx/eva-sfx.service';

/* ---- геометрия (единицы стены; 1 единица = 0.1cqw) ----------------------- */
const VIEW_H = 520;
const WALL_W = 1060;
const L = 78; // длина планки
const T = 26; // толщина планки
const R = 25; // на сколько планка поднимается по длине
const P = 44; // шаг рядов
const SKEW = (Math.atan(R / L) * 180) / Math.PI;

/** задержки свипа: между колонками и между рядами внутри колонки (мс) */
const COL_STEP = 230;
const ROW_STEP = 16;

type Slope = '/' | '\\' | '-';

interface Column {
  readonly id: string;
  readonly x: number;
  readonly y0: number;
  readonly n: number;
  readonly slope: Slope;
  /** порядок в свипе (слева направо) */
  readonly step: number;
  readonly pitch?: number;
  readonly code: (i: number) => string;
  /** слот, занятый плашкой BORDER-LINE */
  readonly plateAt?: number;
}

const pad = (n: number, w: number): string => String(n).padStart(w, '0');

const COLUMNS: readonly Column[] = [
  { id: 'a', x: -6, y0: -34, n: 13, slope: '\\', step: 0, code: (i) => `R-${pad(301 + i, 4)}` },
  { id: 'b', x: 124, y0: 4, n: 10, slope: '/', step: 1, code: (i) => `E${13 + i}` },
  { id: 'c', x: 240, y0: -18, n: 12, slope: '/', step: 2, code: (i) => `F${21 + i}`, plateAt: 6 },
  { id: 'd', x: 356, y0: -4, n: 8, slope: '\\', step: 3, code: (i) => `C${40 + i}` },
  { id: 'e', x: 446, y0: -4, n: 8, slope: '/', step: 4, code: (i) => `C${48 + i}` },
  { id: 'f', x: 362, y0: 394, n: 2, slope: '-', step: 5, pitch: 36, code: (i) => `MTA-${pad(31 + i, 3)}` },
  { id: 'g', x: 452, y0: 394, n: 2, slope: '-', step: 5, pitch: 36, code: (i) => `MTA-${pad(41 + i, 3)}` },
  { id: 'h', x: 640, y0: 6, n: 10, slope: '/', step: 6, code: (i) => `KS-${pad(2351 + i, 5)}` },
  { id: 'i', x: 782, y0: 6, n: 8, slope: '\\', step: 7, code: (i) => `KS-${pad(2451 + i, 5)}` },
  { id: 'j', x: 892, y0: -26, n: 12, slope: '\\', step: 8, code: (i) => `G${22 + i}` },
  { id: 'k', x: 980, y0: -26, n: 12, slope: '/', step: 9, code: (i) => `G${40 + i}` },
];

interface Bar {
  readonly id: string;
  readonly col: Column;
  readonly index: number;
  readonly code: string;
  /** левый верхний угол до наклона */
  readonly x: number;
  readonly y: number;
  /** верх полосы ряда: самая высокая точка планки */
  readonly band: number;
  readonly skew: number;
  readonly delay: number;
}

function barsOf(col: Column): Bar[] {
  const out: Bar[] = [];
  const pitch = col.pitch ?? P;
  for (let i = 0; i < col.n; i++) {
    // плашка занимает свой слот и оставляет следующий открытым под подпись
    if (col.plateAt !== undefined && (i === col.plateAt || i === col.plateAt + 1)) continue;
    const band = col.y0 + i * pitch;
    // skewY сохраняет левый край на месте, поэтому растущая планка начинается ниже
    const y = col.slope === '/' ? band + R : band;
    out.push({
      id: `${col.id}${i}`,
      col,
      index: i,
      code: col.code(i),
      x: col.x,
      y,
      band,
      skew: col.slope === '/' ? -SKEW : col.slope === '\\' ? SKEW : 0,
      delay: col.step * COL_STEP + i * ROW_STEP,
    });
  }
  return out;
}

const BARS: readonly Bar[] = COLUMNS.flatMap(barsOf);
const ALL_IDS: readonly string[] = BARS.map((b) => b.id);
const LAST_STEP = Math.max(...COLUMNS.map((c) => c.step));

/** полная длительность свипа, мс */
export const CONNECTORS_SWEEP_MS = (LAST_STEP + 1) * COL_STEP + 12 * ROW_STEP + 160;

/** сколько соединителей на стене */
export const CONNECTORS_TOTAL: number = BARS.length;

/** Все id соединителей в порядке стены: колонка за колонкой слева направо, сверху вниз. */
export const CONNECTORS_ORDER: readonly string[] = [...BARS]
  .sort((p, q) => p.col.step - q.col.step || p.col.x - q.col.x || p.index - q.index)
  .map((b) => b.id);
const ORDER_INDEX = new Map<string, number>(CONNECTORS_ORDER.map((id, n) => [id, n]));

/** Уровень тревоги для пресета. */
export type ConnectorsLevel = 'standby' | 'contact' | 'critical' | 'berserk';

const where = (test: (col: string, i: number) => boolean): string[] =>
  ALL_IDS.filter((id) => test(id[0], Number(id.slice(1))));

/** Какие соединители посажены на каждом уровне тревоги. Правый банк — враждебный. */
export function connectorsPreset(level: ConnectorsLevel): string[] {
  if (level === 'standby') return [...ALL_IDS];
  if (level === 'contact')
    return where(
      (c, i) => !(c === 'j' && i >= 8) && !(c === 'k' && i >= 9) && !(c === 'i' && i === 7) && !(c === 'c' && i >= 9),
    );
  if (level === 'critical')
    return where(
      (c, i) => c !== 'j' && c !== 'k' && !(c === 'i' && i >= 4) && !(c === 'c' && i > 6) && !(c === 'g' && i === 1),
    );
  return where((c, i) => c === 'a' || c === 'b' || (c === 'c' && i < 6) || (c === 'd' && i < 3));
}

/** Параметры автоплея. */
export interface ConnectorsAutoplayOptions {
  /** `false` останавливает цикл и показывает `target` как есть */
  readonly running?: boolean;
  /** время между двумя соединителями, мс */
  readonly stepMs?: number;
  /** сколько стена держит полностью посаженной, мс */
  readonly holdMs?: number;
  /** сколько стена держит полностью разомкнутой, мс */
  readonly severedHoldMs?: number;
}

/**
 * Автоплей стены без участия пользователя. Начиная с `target` (id, посаженные в покое),
 * разрывает их по одному в порядке стены, держит паузу, сажает обратно в том же порядке и зацикливает.
 * Возвращает сигнал с id, посаженными в данный момент: передайте его в `[value]`.
 *
 * Вызывать в контексте инжектора (поле класса). При `prefers-reduced-motion` цикл не запускается.
 * Пока вкладка скрыта, тики пропускаются.
 */
export function evaConnectorsAutoplay(
  target: Signal<readonly string[]>,
  destroyRef: DestroyRef,
  options: ConnectorsAutoplayOptions = {},
): Signal<string[]> {
  const running = options.running ?? true;
  const stepMs = options.stepMs ?? 60;
  const holdMs = options.holdMs ?? 2600;
  const severedHoldMs = options.severedHoldMs ?? 900;
  const tick = signal(0);

  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (running && !reduce) {
    const id = setInterval(() => {
      if (!document.hidden) tick.update((t) => t + 1);
    }, stepMs);
    destroyRef.onDestroy(() => clearInterval(id));
  }

  return computed(() => {
    const seq = [...target()].sort((p, q) => (ORDER_INDEX.get(p) ?? 0) - (ORDER_INDEX.get(q) ?? 0));
    const t = tick();
    if (!running || t === 0) return seq;
    const n = seq.length;
    const rest = Math.max(1, Math.round(holdMs / stepMs));
    const dark = Math.max(1, Math.round(severedHoldMs / stepMs));
    const at = t % (rest + n + dark + n);
    if (at < rest) return seq; // покой, посажены
    if (at < rest + n) return seq.slice(at - rest + 1); // разрыв слева направо
    if (at < rest + n + dark) return []; // покой, разомкнуты
    return seq.slice(0, at - rest - n - dark + 1); // посадка слева направо
  });
}

/* ---- проводка: трассы, узлы и подписи в единицах стены ----------------------- */
interface Trace {
  readonly d: string;
  readonly tone?: 'red';
}

interface Label {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly kind: 'code' | 'num' | 'note' | 'cap' | 'vert';
  readonly align?: 'r' | 'c';
  /** подписи красных ABSOLUTE-LINE линий */
  readonly absolute?: true;
}

const colOf = (id: string): Column => {
  const c = COLUMNS.find((col) => col.id === id);
  if (!c) throw new Error(`eva-connectors: нет колонки ${id}`);
  return c;
};
const bandOf = (c: Column, i: number): number => c.y0 + i * (c.pitch ?? P);

function buildWiring(): { traces: Trace[]; nodes: [number, number][]; labels: Label[] } {
  const traces: Trace[] = [];
  const nodes: [number, number][] = [];
  const labels: Label[] = [];
  const b = colOf('b');
  const c = colOf('c');
  const d = colOf('d');
  const e = colOf('e');
  const h = colOf('h');
  const iCol = colOf('i');
  const j = colOf('j');
  const k = colOf('k');
  const plateAt = c.plateAt ?? 0;

  // вертикальный ход за каждой высокой колонкой, виден в зазорах между планками
  for (const col of [b, c, h, j]) {
    traces.push({ d: `M${col.x + L * 0.82} -10 V${VIEW_H + 10}` });
  }

  // колонка b: крупные номера рядов на линейке, код над каждой вкладкой
  for (let i = 0; i < b.n; i++) {
    const low = bandOf(b, i) + R + T;
    traces.push({ d: `M${b.x - 58} ${low - 1} H${b.x}` });
    labels.push({ x: b.x - 6, y: low - 14, text: String(61 + i), kind: 'num', align: 'r' });
    labels.push({ x: b.x - 3, y: bandOf(b, i) + R - 4, text: b.code(i), kind: 'code', align: 'r' });
  }

  // b → c: шина с диагональным переходом
  traces.push({ d: `M${b.x + L} ${bandOf(b, 1) + 8} L${c.x - 4} ${bandOf(c, 0) + R + 4}` });
  traces.push({ d: `M${b.x + L} ${bandOf(b, 2) + 8} L${c.x - 4} ${bandOf(c, 1) + R + 4}` });
  labels.push({ x: 214, y: bandOf(b, 1) + 30, text: 'KGTC01001', kind: 'note', align: 'c' });

  // колонка c: коды слева от каждой вкладки
  for (let i = 0; i < c.n; i++) {
    if (i === plateAt || i === plateAt + 1) continue;
    labels.push({ x: c.x - 4, y: bandOf(c, i) + R + 6, text: c.code(i), kind: 'code', align: 'r' });
  }
  // красный фидер плашки: из нижнего конца влево и вниз
  const pl = bandOf(c, plateAt);
  traces.push({
    d: `M${c.x - 16} ${pl + R + 14} H${c.x - 42} V${pl + R + 26} H${c.x - 30} V${VIEW_H + 10}`,
    tone: 'red',
  });
  traces.push({ d: `M${c.x - 30} ${pl + R + 14} V${pl + R + 4}`, tone: 'red' });
  labels.push({ x: c.x + 4, y: pl + P + R + 10, text: 'ABSOLUTE-L', kind: 'cap', absolute: true });
  // два красных вывода от верхнего конца плашки к верхнему краю
  traces.push({ d: `M${c.x + L + 6} ${pl + 12} H${c.x + L + 16} V-10`, tone: 'red' });
  traces.push({ d: `M${c.x + L + 6} ${pl + 20} H${c.x + L + 30} V-10`, tone: 'red' });
  labels.push({ x: c.x + L + 9, y: pl - 74, text: 'ABSOLUTE-LINE', kind: 'vert', absolute: true });
  labels.push({ x: c.x + L + 23, y: pl - 74, text: 'ABSOLUTE-LINE', kind: 'vert', absolute: true });

  // шина C между c и шевронами d/e с отводом к каждому ряду
  const cBus = 344;
  traces.push({ d: `M${cBus} ${bandOf(d, 0) + 6} V${bandOf(d, d.n - 1) + 40}` });
  for (let i = 0; i < d.n; i++) {
    const y = bandOf(d, i) + 8;
    traces.push({ d: `M${cBus} ${y} H${d.x}` });
    nodes.push([cBus, y]);
  }
  labels.push({ x: cBus + 4, y: bandOf(d, d.n - 1) + 58, text: 'ATCK01100', kind: 'note' });

  // плоский банк у основания шевронов d/e, подключён с обеих сторон
  const f = colOf('f');
  const g = colOf('g');
  for (let r = 0; r < 2; r++) {
    const y = bandOf(f, r) + T / 2;
    traces.push({ d: `M${cBus} ${y} H${f.x}` });
    traces.push({ d: `M${f.x + L} ${y} H${g.x}` });
    traces.push({ d: `M${g.x + L} ${y} H${g.x + L + 18} V${y + 30 - r * 15} H${h.x - 60}` });
    nodes.push([g.x + L + 18, y]);
  }
  traces.push({ d: `M${cBus} ${bandOf(d, d.n - 1) + 40} V${bandOf(f, 1) + T / 2}` });
  labels.push({ x: f.x + 6, y: bandOf(f, 1) + T + 22, text: 'GTGA0110101', kind: 'note' });

  // шина адресов с двоичным отсчётом, уходящая в h
  const aBus = 590;
  traces.push({ d: `M${aBus} ${bandOf(h, 0) + R + 6} V${VIEW_H + 10}` });
  for (let i = 0; i < 8; i++) {
    const y = bandOf(h, i) + R + 8;
    traces.push({ d: `M${aBus} ${y} H${h.x}` });
    labels.push({ x: aBus - 6, y, text: `K${pad(131 + i, 4)}`, kind: 'code', align: 'r' });
    labels.push({ x: aBus + 6, y: y - 10, text: (9 + i).toString(2).padStart(5, '0'), kind: 'note' });
  }
  // правые концы e входят в шину адресов, скобка над тремя рядами
  for (let i = 0; i < e.n; i += 2) {
    const y = bandOf(e, i) + 8;
    traces.push({ d: `M${e.x + L} ${y} H${e.x + L + 18} V${y + 10} H${aBus - 46}` });
  }
  const br = bandOf(h, 8) + R + 8;
  traces.push({
    d: `M${aBus} ${br} H${aBus + 22} M${aBus + 22} ${br - 20} V${br + 40} M${aBus + 22} ${br - 20} H${h.x} M${aBus + 22} ${br + 40} H${h.x}`,
  });
  nodes.push([aBus, br], [aBus, bandOf(h, 0) + R + 8]);

  // коды вершин между h и i
  for (let i = 0; i < iCol.n; i++) {
    labels.push({ x: (h.x + L + iCol.x) / 2, y: bandOf(h, i) + 8, text: h.code(i), kind: 'code', align: 'c' });
  }
  labels.push({ x: iCol.x + 10, y: bandOf(iCol, iCol.n - 1) + 72, text: 'GTGC0100 1010', kind: 'note' });
  traces.push({ d: `M${h.x + L} ${bandOf(h, 8) + 10} H${iCol.x + L + 6} V${bandOf(iCol, iCol.n - 1) + 56}` });
  labels.push({ x: iCol.x + 30, y: bandOf(iCol, iCol.n - 1) + 100, text: 'KTA', kind: 'code' });
  labels.push({ x: iCol.x + 30, y: bandOf(iCol, iCol.n - 1) + 116, text: '01011', kind: 'code' });
  traces.push({
    d: `M${iCol.x + 22} ${bandOf(iCol, iCol.n - 1) + 92} V${bandOf(iCol, iCol.n - 1) + 126} H${iCol.x + 4}`,
  });

  // коды G на собственной шине рядом с враждебным банком
  const gBus = 878;
  traces.push({ d: `M${gBus} -10 V${VIEW_H + 10}` });
  for (let i = 0; i < j.n; i++) {
    const y = bandOf(j, i) + 9;
    traces.push({ d: `M${gBus} ${y} H${j.x}` });
    if (i > 0 && i < j.n - 1) labels.push({ x: gBus - 5, y, text: j.code(i), kind: 'code', align: 'r' });
  }
  // правые концы i спускаются в шину G
  for (let r = 0; r < iCol.n; r += 3) {
    const y = bandOf(iCol, r) + R + 10;
    traces.push({ d: `M${iCol.x + L} ${y} H${iCol.x + L + 8} V${y + 14} H${gBus}` });
    nodes.push([gBus, y + 14]);
  }
  // дальний край: обратная шина от враждебного банка
  traces.push({ d: `M${k.x + L + 2} ${bandOf(k, 1)} V${bandOf(k, 10)} H${k.x + L - 40}` });

  return { traces, nodes, labels };
}

const WIRING = buildWiring();

/** Перевод единиц стены в CSS-длину (cqw контейнера). */
const u = (v: number): string => `${(v / 10).toFixed(2)}cqw`;

/** Как рисуется соединитель: одна полоса или разъём (вилка и розетка). */
export type EvaConnectorsVariant = 'slab' | 'coupling';

/** Какие подписи печатать: все, только номера и коды, или ни одной. */
export type EvaConnectorsLabels = 'all' | 'codes' | 'none';

/**
 * Стена соединителей: плотная решётка шевронных колонок, соединённая трассами.
 * Каждый соединитель посажен (мятный) или разомкнут (красный). Клик переключает его.
 *
 * ```html
 * <eva-connectors [value]="seated()" (valueChange)="seated.set($event)" [sweepKey]="sweep" />
 * ```
 */
@Component({
  selector: 'eva-connectors',
  template: `
    <div
      #wrap
      class="eu-cb-wrap"
      role="group"
      aria-label="Connector wall"
      tabindex="0"
      (pointerdown)="onPointerDown($event)"
      (pointermove)="onPointerMove($event)"
      (pointerup)="endDrag($event)"
      (pointerleave)="endDrag($event)"
    >
      <div class="eu-cb-track">
        <div
          class="eu-cb"
          [attr.data-phase]="phase()"
          [attr.data-variant]="variant()"
          [attr.data-seated]="seatedCount()"
          [style.--cb-sweep]="sweepCss"
        >
          @for (k of wallKeys(); track k) {
            <div class="eu-cb-wall">
              <svg class="eu-cb-wiring" [attr.viewBox]="viewBox" aria-hidden="true" data-bloom="">
                @for (t of shownTraces(); track $index) {
                  <path class="eu-cb-trace" [attr.d]="t.d" [attr.data-tone]="t.tone ?? null"></path>
                }
                @if (traces()) {
                  @for (n of wiringNodes; track $index) {
                    <rect class="eu-cb-node" [attr.x]="n[0] - 2.5" [attr.y]="n[1] - 2.5" width="5" height="5"></rect>
                  }
                }
              </svg>

              @for (l of shownLabels(); track $index) {
                <span
                  class="eu-cb-tx"
                  [attr.data-kind]="l.kind"
                  [attr.data-align]="l.align ?? null"
                  [style.left]="u(l.x)"
                  [style.top]="u(l.y)"
                  aria-hidden="true"
                >{{ l.text }}</span>
              }

              @for (bar of bars; track bar.id) {
                <button
                  type="button"
                  class="eu-cb-bar"
                  [attr.data-slope]="slopeAttr(bar)"
                  [attr.data-engaged]="isSeated(bar.id) ? 'true' : 'false'"
                  [attr.data-flip]="touched().has(bar.id) ? '' : null"
                  [attr.aria-pressed]="isSeated(bar.id)"
                  [attr.data-bloom]="variant() === 'slab' ? '::before' : null"
                  [attr.aria-label]="bar.code + (isSeated(bar.id) ? ' seated' : ' severed')"
                  [disabled]="!interactive()"
                  (click)="onBarClick(bar.id)"
                  [style.left]="u(bar.x)"
                  [style.top]="u(bar.y)"
                  [style.transform]="'skewY(' + bar.skew.toFixed(2) + 'deg)'"
                  [style.--cb-delay]="bar.delay + 'ms'"
                >
                  @if (variant() === 'coupling') {
                    <i class="eu-cb-half" data-side="plug" data-bloom=""><i class="eu-cb-tab"></i></i>
                    <i class="eu-cb-half" data-side="socket" data-bloom=""></i>
                    <i class="eu-cb-latch"></i>
                  } @else {
                    <i class="eu-cb-tab"></i>
                  }
                </button>
              }

              @if (borderLine()) {
                <div
                  class="eu-cb-plate"
                  [style.left]="u(plateX)"
                  [style.top]="plateTop"
                  [style.transform]="plateTransform"
                  aria-hidden="true"
                >
                  <i class="eu-cb-hz"></i>
                  <span>BORDER-LINE</span>
                  <i class="eu-cb-hz"></i>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-connectors' },
})
export class EvaConnectorsComponent {
  /** id посаженных соединителей; если не задан, компонент управляет состоянием сам. */
  readonly value = input<readonly string[] | null>(null);
  /** посаженные id при неконтролируемом режиме */
  readonly defaultValue = input<readonly string[] | null>(null);
  /** меняется ли `sweepKey`, стена проигрывает свип заново */
  readonly sweepKey = input<string | number>(0);
  /** проиграть свип один раз при монтировании */
  readonly sweepOnMount = input<boolean>(false);
  /** клик сажает или разрывает один соединитель */
  readonly interactive = input<boolean>(true);
  /** `slab`: одна полоса меняет цвет. `coupling`: вилка и розетка, сажаются с защёлкой. */
  readonly variant = input<EvaConnectorsVariant>('slab');
  /** янтарная проводка за стеной: шины, переходы и узлы */
  readonly traces = input<boolean>(true);
  /** плашка BORDER-LINE поперёк колонки c */
  readonly borderLine = input<boolean>(true);
  /** красные ABSOLUTE-LINE выводы и фидер с подписями */
  readonly absoluteLines = input<boolean>(true);
  /** какие подписи печатать */
  readonly labels = input<EvaConnectorsLabels>('all');

  /** Вызывается с новым списком посаженных id при каждом переключении. */
  readonly valueChange = output<string[]>();

  protected readonly bars = BARS;
  protected readonly wiringNodes = WIRING.nodes;
  protected readonly viewBox = `0 0 ${WALL_W} ${VIEW_H}`;
  protected readonly sweepCss = `${CONNECTORS_SWEEP_MS}ms`;
  protected readonly u = u;
  protected readonly plateX = colOf('c').x - 18;
  protected readonly plateTop = u(
    bandOf(colOf('c'), colOf('c').plateAt ?? 0) + R + 2 + 18 * Math.tan((SKEW * Math.PI) / 180),
  );
  protected readonly plateTransform = `skewY(${(-SKEW).toFixed(2)}deg)`;

  protected readonly shownTraces = computed(() =>
    WIRING.traces.filter((t) => (t.tone === 'red' ? this.absoluteLines() : this.traces())),
  );
  protected readonly shownLabels = computed(() => {
    const mode = this.labels();
    return WIRING.labels.filter((l) => {
      if (mode === 'none') return false;
      if (l.absolute) return this.absoluteLines() && mode === 'all';
      return mode === 'all' || l.kind === 'code' || l.kind === 'num';
    });
  });

  private readonly internal = signal<readonly string[] | null>(null);
  private readonly seated = computed<readonly string[]>(
    () => this.value() ?? this.internal() ?? this.defaultValue() ?? connectorsPreset('critical'),
  );
  protected readonly seatedSet = computed(() => new Set(this.seated()));
  protected readonly seatedCount = computed(() => `${this.seated().length}/${ALL_IDS.length}`);

  /** `sweep` пока идёт проигрыш, затем `done`. */
  protected readonly phase = signal<'sweep' | 'done'>('done');
  /** id, которые меняли состояние после свипа: они мигают при переключении. */
  protected readonly touched = signal<ReadonlySet<string>>(new Set());
  /** ключ для пересоздания стены (перезапуск CSS-анимаций). */
  protected readonly wallKeys = signal<readonly number[]>([0]);

  private readonly wrapRef = viewChild.required<ElementRef<HTMLDivElement>>('wrap');
  private readonly destroyRef = inject(DestroyRef);
  private readonly sfx = inject(EvaSfxService);
  private sweepTimer: ReturnType<typeof setTimeout> | undefined;
  private lastKey: string | number | undefined;
  private prevSeated: ReadonlySet<string> | null = null;
  private drag: { x: number; left: number; moved: boolean } | null = null;
  private swallowClick = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearSweepTimer());

    // смена ключа свипа: проиграть заново, очистить «тронутые»
    effect(() => {
      const key = this.sweepKey();
      untracked(() => {
        if (this.lastKey === undefined) {
          this.lastKey = key;
          if (this.sweepOnMount()) this.startSweep();
          this.prevSeated = this.seatedSet();
          return;
        }
        if (key !== this.lastKey) {
          this.lastKey = key;
          this.prevSeated = this.seatedSet();
          this.startSweep();
        }
      });
    });

    // изменение посадки после свипа помечает соединители для мигания
    effect(() => {
      const cur = this.seatedSet();
      untracked(() => {
        const prev = this.prevSeated;
        this.prevSeated = cur;
        if (!prev || prev === cur) return;
        const seen = this.touched();
        const changed = ALL_IDS.filter((id) => cur.has(id) !== prev.has(id) && !seen.has(id));
        if (changed.length) this.touched.set(new Set([...seen, ...changed]));
      });
    });
  }

  protected isSeated(id: string): boolean {
    return this.seatedSet().has(id);
  }

  protected slopeAttr(bar: Bar): string {
    return bar.col.slope === '-' ? 'flat' : bar.col.slope === '/' ? 'rise' : 'fall';
  }

  /** Клик по соединителю: посадить или разомкнуть. Клик после перетаскивания игнорируется. */
  protected onBarClick(id: string): void {
    if (this.swallowClick) {
      this.swallowClick = false;
      return;
    }
    if (!this.interactive()) return;
    const current = this.seated();
    const on = this.seatedSet().has(id);
    const next = on ? current.filter((x) => x !== id) : [...current, id];
    if (this.value() === null) this.internal.set(next);
    this.sfx.play(on ? 'cut' : 'click');
    this.valueChange.emit(next);
  }

  /** Начало перетаскивания стены мышью. */
  protected onPointerDown(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const wrap = this.wrapRef().nativeElement;
    this.swallowClick = false;
    this.drag = { x: e.clientX, left: wrap.scrollLeft, moved: false };
  }

  /** Прокрутка стены перетаскиванием (порог 5 px). */
  protected onPointerMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 5) return;
    d.moved = true;
    const wrap = this.wrapRef().nativeElement;
    wrap.setAttribute('data-dragging', '');
    wrap.scrollLeft = d.left - dx;
  }

  /** Конец перетаскивания: если тянули, следующий клик гасится. */
  protected endDrag(_e: PointerEvent): void {
    if (this.drag?.moved) this.swallowClick = true;
    this.drag = null;
    this.wrapRef().nativeElement.removeAttribute('data-dragging');
  }

  private startSweep(): void {
    this.clearSweepTimer();
    this.touched.set(new Set());
    this.wallKeys.set([(this.wallKeys()[0] ?? 0) + 1]);
    this.phase.set('sweep');
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sweepTimer = setTimeout(
      () => {
        this.sweepTimer = undefined;
        this.phase.set('done');
      },
      reduce ? 0 : CONNECTORS_SWEEP_MS,
    );
  }

  private clearSweepTimer(): void {
    if (this.sweepTimer !== undefined) {
      clearTimeout(this.sweepTimer);
      this.sweepTimer = undefined;
    }
  }
}
