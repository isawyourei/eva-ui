import { DestroyRef, type Signal, computed, signal } from '@angular/core';

/* ---------------------------------------------------------------------------
 * Модель данных схемы логики: узлы «stack» и «listing», связи между ячейками.
 * Чистые функции и драйвер вторжения; компонент — в eva-flow.component.ts.
 * ------------------------------------------------------------------------- */

/** Состояние ячейки: в норме или пробита. */
export type EvaFlowCellState = 'ok' | 'breach';

/** Ячейка стека. `id` уникален во всём графе и именует её точки связи. */
export interface EvaFlowCell {
  readonly id: string;
  /** Мнемоника рядом с ячейкой; линии справа начинаются с конца подписи. */
  readonly label?: string;
  /** Фиксированное состояние; ячейка также пробита, если её id есть в `breached`. */
  readonly state?: EvaFlowCellState;
}

/** Адресная метка в поле слева от стека. */
export interface EvaFlowTag {
  /** Индекс ячейки, против которой стоит метка. */
  readonly at: number;
  readonly label: string;
}

/** Узел-стек регистров. */
export interface EvaFlowStackNode {
  readonly id: string;
  readonly type: 'stack';
  readonly position: { readonly x: number; readonly y: number };
  /** Имя плиты под стеком или над ним («SYNCsys»). */
  readonly name?: string;
  readonly namePosition?: 'top' | 'bottom';
  /** `lg` — главный стек: выше ячейки и шире колонка. */
  readonly size?: 'md' | 'lg';
  readonly tags?: readonly EvaFlowTag[];
  readonly cells: readonly EvaFlowCell[];
  /** Крупное вертикальное слово под стеком с мелким текстом. */
  readonly banner?: { readonly text: string; readonly sub?: readonly string[] };
  readonly gutterWidth?: number;
  readonly cellWidth?: number;
}

/** Раздел листинга: подпись и строки слева от коробки. */
export interface EvaFlowListingSection {
  /** Индекс строки листинга, на которой стоит подпись. */
  readonly at: number;
  readonly label: string;
  readonly rows?: readonly string[];
}

/** Узел-листинг: коробка сгенерированного псевдоассемблера. */
export interface EvaFlowListingNode {
  readonly id: string;
  readonly type: 'listing';
  readonly position: { readonly x: number; readonly y: number };
  readonly title?: string;
  /** Число строк листинга, по умолчанию 64. */
  readonly lines?: number;
  /** Зерно генерации листинга. */
  readonly seed?: number;
  /** Ширина коробки, по умолчанию 220. */
  readonly width?: number;
  readonly sections?: readonly EvaFlowListingSection[];
  /** Ширина колонки слева от коробки; 0 скрывает её, по умолчанию 96. */
  readonly sideWidth?: number;
  /** Точки подключения на левом крае коробки по индексу строки. */
  readonly ports?: readonly { readonly id: string; readonly at: number }[];
  /** `breach` красит весь листинг в красный. */
  readonly state?: EvaFlowCellState;
}

export type EvaFlowNodeSpec = EvaFlowStackNode | EvaFlowListingNode;

/** Линия между двумя ячейками. Ссылки вида `nodeId.cellId`. */
export interface EvaFlowLink {
  readonly id: string;
  /** `nodeId.cellId` */
  readonly from: string;
  /** `nodeId.cellId` или `nodeId.portId` */
  readonly to: string;
  /** С какой стороны исходной ячейки выходит линия; по умолчанию `right`. */
  readonly fromSide?: 'left' | 'right';
  /** На какую сторону целевой ячейки она садится; по умолчанию `left`. */
  readonly toSide?: 'left' | 'right';
  /** Две параллельные линии. */
  readonly double?: boolean;
  /** 1 — волосок, 2 — трасса, 3 — магистраль. По умолчанию 1. */
  readonly weight?: 1 | 2 | 3;
}

export interface EvaFlowGraph {
  readonly nodes: readonly EvaFlowNodeSpec[];
  readonly links: readonly EvaFlowLink[];
}

/** Позиция узла в координатах графа; отдаётся в `nodesChange` после перетаскивания. */
export interface EvaFlowNodePosition {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

/** Геометрия (одинакова во всех темах). */
export const EVA_FLOW_GEOMETRY = {
  md: { pitch: 16, gap: 3, gutter: 34, cell: 70 },
  lg: { pitch: 19, gap: 3.5, gutter: 36, cell: 82 },
} as const;

/** Высота строки листинга, px. */
export const EVA_FLOW_LISTING_LINE = 10;
/** Строки «за кадром», которые листинг докручивает при падении. Совпадает с steps(12) в CSS. */
export const EVA_FLOW_LISTING_ROLL = 12;

/** Генератор mulberry32: маленький, быстрый и детерминированный. */
export function evaFlowRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OPS = [
  'mov.l', 'mov.w', 'ldq', 'stq', 'add', 'sub', 'cmp/eq', 'cmp/hs', 'bf', 'bt', 'jsr', 'rts', 'lds',
  'sts.l', 'shll2', 'and', 'or', 'xor', 'tst', 'nop', 'bra', 'mova', 'extu.b', 'dt', 'trapa',
];
const REGS = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r12', 'r14', 'r15', 'pr', 'gbr', 'mach'];
const SYMS = [
  'kq_vect', 'dmactl', 'sync_tab', 'rdbuf', 'irq_mask', 'kst_hdr', 'lp_cnt', 'vbr_base', 'frm_ofs',
  'kio_req', 'sem_wait', 'blk_tbl', 'trc_ptr', 'cfg_word', 'page_lo',
];

function pick<T>(rng: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rng() * xs.length)] as T;
}

function listingLine(rng: () => number): string {
  const r = rng();
  if (r < 0.08) return '';
  if (r < 0.16) return `${pick(rng, SYMS)}:`;
  if (r < 0.26) return `  .data.l ${pick(rng, SYMS)}, ${Math.floor(rng() * 0xffff).toString(16).padStart(4, '0')}`;
  if (r < 0.34) return `  ; ${pick(rng, SYMS)} ${pick(rng, ['chk', 'save', 'init', 'wait', 'flush'])} ${Math.floor(rng() * 99)}`;
  const op = pick(rng, OPS);
  const a =
    rng() < 0.3 ? `#${Math.floor(rng() * 64)}` : rng() < 0.5 ? `@(${Math.floor(rng() * 32) * 4},${pick(rng, REGS)})` : pick(rng, REGS);
  const b = rng() < 0.15 ? pick(rng, SYMS) : pick(rng, REGS);
  const tail = rng() < 0.22 ? `   ${pick(rng, SYMS)}` : '';
  return `  ${op.padEnd(7, ' ')}${a},${b}${tail}`;
}

/** Генерирует `count` строк псевдоассемблера из зерна. */
export function evaFlowListing(seed: number, count: number): string[] {
  const rng = evaFlowRng(seed);
  return Array.from({ length: count }, () => listingLine(rng));
}

/** Разбирает ссылку `node.cell` на пару [узел, ячейка]. Без точки оба значения равны ссылке. */
export function evaFlowSplitRef(ref: string): [string, string] {
  const i = ref.indexOf('.');
  return i < 0 ? [ref, ref] : [ref.slice(0, i), ref.slice(i + 1)];
}

/** Время перехода пакета по линии, 150–250 мс, фиксировано для каждой пары ячеек. */
export function evaFlowLinkTravel(from: string, to: string): number {
  let h = 2166136261;
  for (const ch of `${from}>${to}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 150 + ((h >>> 0) % 101);
}

/** Параметры вторжения. */
export interface EvaFlowIntrusionOptions {
  /** Зерно распространения; тот же граф и зерно дают ту же последовательность. По умолчанию 4. */
  readonly seed?: number;
  /** Откуда начинается: id узла (весь стек заливается первым) или id ячейки. */
  readonly origin?: string;
  /** Узлы, в которые вторжение не входит. */
  readonly protect?: readonly string[];
  /** Миллисекунды между переворотами внутри узла (каскад от точки попадания). По умолчанию 66. */
  readonly interval?: number;
  /** Доля достижимых ячеек, которые падают до остановки. По умолчанию 0.9. */
  readonly extent?: number;
}

/** План вторжения: шаги переворотов, паузы между ними и моменты от старта. */
export interface EvaFlowIntrusionPlan {
  readonly steps: readonly (readonly string[])[];
  readonly delays: readonly number[];
  readonly times: readonly number[];
}

/**
 * Строит детерминированный план: список переворотов ячеек (несколько могут упасть в одном тике),
 * паузу перед каждым и время от старта. Узел падает каскадом от точки попадания; упавшая ячейка
 * посылает пакет по каждой своей линии, и ячейка на другом конце падает, когда пакет приходит.
 */
export function planEvaFlowIntrusion(graph: EvaFlowGraph, opts: EvaFlowIntrusionOptions = {}): EvaFlowIntrusionPlan {
  const rng = evaFlowRng(opts.seed ?? 4);
  const interval = opts.interval ?? 66;
  const protect = new Set(opts.protect ?? []);
  const owner = new Map<string, string>();
  const order = new Map<string, string[]>(); // узел → его ячейки сверху вниз
  for (const n of graph.nodes) {
    if (protect.has(n.id)) continue;
    const ids =
      n.type === 'stack'
        ? n.cells.map((c) => c.id)
        : [...(n.ports ?? [])].sort((p, q) => p.at - q.at).map((p) => p.id);
    ids.forEach((c) => owner.set(c, n.id));
    order.set(n.id, ids);
  }
  const links = new Map<string, { to: string; travel: number }[]>();
  for (const l of graph.links) {
    const a = evaFlowSplitRef(l.from)[1];
    const b = evaFlowSplitRef(l.to)[1];
    const travel = evaFlowLinkTravel(a, b);
    links.set(a, [...(links.get(a) ?? []), { to: b, travel }]);
    links.set(b, [...(links.get(b) ?? []), { to: a, travel }]);
  }
  const all = [...owner.keys()];
  const first = all[0] ?? '';
  const originNode = opts.origin && !owner.has(opts.origin) ? opts.origin : undefined;
  let start: string;
  if (opts.origin && owner.has(opts.origin)) {
    start = opts.origin;
  } else {
    const nodeId = originNode ?? owner.get(first);
    const cells = all.filter((c) => owner.get(c) === nodeId);
    start = cells[Math.floor(rng() * cells.length)] ?? first;
  }
  const target = Math.max(1, Math.round(all.length * (opts.extent ?? 0.9)));

  // маленькая очередь событий: [время, ячейка]
  const due = new Map<string, number>();
  const hitAt = new Map<string, number>();
  const cascading = new Set<string>();
  const queue: [number, string][] = [];
  const push = (t: number, c: string): void => {
    if (!owner.has(c) || hitAt.has(c)) return;
    if ((due.get(c) ?? Infinity) <= t) return;
    due.set(c, t);
    queue.push([t, c]);
  };
  const lead = Math.round(interval * 0.5);
  push(lead, start);
  while (queue.length && hitAt.size < target) {
    queue.sort((p, q) => p[0] - q[0] || (p[1] < q[1] ? -1 : 1));
    const [t, c] = queue.shift() as [number, string];
    if (hitAt.has(c) || due.get(c) !== t) continue;
    hitAt.set(c, t);
    for (const l of links.get(c) ?? []) push(t + l.travel, l.to);
    // каскад: на каждом тике запавшая часть узла растёт на две-три ячейки с каждого конца
    const node = owner.get(c) ?? '';
    if (!cascading.has(node)) {
      cascading.add(node);
      const ids = order.get(node) ?? [];
      let tick = t;
      let lo = ids.indexOf(c);
      let hi = lo;
      while (lo > 0 || hi < ids.length - 1) {
        tick += Math.round(interval * (0.85 + rng() * 0.4));
        const nlo = Math.max(0, lo - 2 - (rng() < 0.5 ? 1 : 0));
        const nhi = Math.min(ids.length - 1, hi + 2 + (rng() < 0.5 ? 1 : 0));
        for (let j = nlo; j < lo; j++) push(tick, ids[j] as string);
        for (let j = hi + 1; j <= nhi; j++) push(tick, ids[j] as string);
        lo = nlo;
        hi = nhi;
      }
    }
  }

  // перевороты в пределах 16 мс объединяются в один тик
  const flips = [...hitAt].sort((p, q) => p[1] - q[1]);
  const steps: string[][] = [];
  const times: number[] = [];
  for (const [c, t] of flips) {
    if (times.length && t - (times[times.length - 1] ?? 0) < 16) {
      (steps[steps.length - 1] ?? []).push(c);
    } else {
      steps.push([c]);
      times.push(t);
    }
  }
  const delays = times.map((t, i) => t - (i ? (times[i - 1] ?? 0) : 0));
  return { steps, delays, times };
}

/** Состояние драйвера вторжения. */
export interface EvaFlowIntrusion {
  /** Пробитые ячейки и порты на текущем шаге. Передайте в `[breached]`. */
  readonly breached: Signal<readonly string[]>;
  /** Идёт ли вторжение сейчас. */
  readonly running: Signal<boolean>;
  /** Номер текущего шага. */
  readonly step: Signal<number>;
  /** Всего шагов в плане. */
  readonly total: Signal<number>;
  /** Вторжение закончилось. */
  readonly done: Signal<boolean>;
  /** Запустить по таймеру (при `prefers-reduced-motion` сразу в конец). */
  start(): void;
  /** Остановить на текущем шаге. */
  stop(): void;
  /** Сбросить: все ячейки снова в норме. */
  purge(): void;
  /** Сразу дойти до конца. */
  complete(): void;
}

/**
 * Драйвер вторжения: `start()` идёт по таймеру от момента старта, поэтому опоздание таймеров
 * не копится и перевороты совпадают с пакетами на линиях. Таймер снимается в `destroyRef`.
 */
export function evaFlowIntrusion(
  graph: Signal<EvaFlowGraph>,
  opts: EvaFlowIntrusionOptions,
  destroyRef: DestroyRef,
): EvaFlowIntrusion {
  const plan = computed(() => planEvaFlowIntrusion(graph(), opts));
  const total = computed(() => plan().steps.length);
  const step = signal(0);
  const requested = signal(false);
  const running = computed(() => requested() && step() < total());
  const done = computed(() => step() >= total());
  const breached = computed<readonly string[]>(() => plan().steps.slice(0, step()).flat());
  let t0 = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const clear = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  const schedule = (): void => {
    clear();
    const p = plan();
    const i = step();
    if (!requested() || i >= p.steps.length) return;
    const wait = Math.max(0, t0 + (p.times[i] ?? 0) - performance.now());
    timer = setTimeout(() => {
      timer = undefined;
      const now = performance.now() - t0;
      let next = i + 1;
      while (next < p.steps.length && (p.times[next] ?? Infinity) <= now) next++;
      step.set(next);
      schedule();
    }, wait);
  };

  destroyRef.onDestroy(clear);

  return {
    breached,
    running,
    step: step.asReadonly(),
    total,
    done,
    start: () => {
      const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) {
        clear();
        requested.set(false);
        step.set(total());
        return;
      }
      t0 = performance.now();
      step.set(0);
      requested.set(true);
      schedule();
    },
    stop: () => {
      clear();
      requested.set(false);
    },
    purge: () => {
      clear();
      requested.set(false);
      step.set(0);
    },
    complete: () => {
      clear();
      requested.set(false);
      step.set(total());
    },
  };
}
