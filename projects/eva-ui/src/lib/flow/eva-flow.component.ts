import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  EVA_FLOW_GEOMETRY,
  EVA_FLOW_LISTING_LINE,
  EVA_FLOW_LISTING_ROLL,
  type EvaFlowCell,
  type EvaFlowCellState,
  type EvaFlowGraph,
  type EvaFlowListingNode,
  type EvaFlowNodePosition,
  type EvaFlowNodeSpec,
  type EvaFlowStackNode,
  evaFlowLinkTravel,
  evaFlowListing,
  evaFlowSplitRef,
} from './eva-flow.model';

/** Точка в координатах графа (до зума и сдвига вида). */
interface EvaFlowPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Точка связи: узел-владелец и смещение от его угла в координатах графа. Смещение не зависит от
 * позиции узла, поэтому при перетаскивании линии пересчитываются без повторного измерения DOM.
 */
interface EvaFlowAnchor {
  readonly nodeId: string;
  readonly dx: number;
  readonly dy: number;
}

/**
 * Жест указателя. `nodeId === null` — панорама фона (активна сразу, `originX/Y` — сдвиг вида).
 * Иначе — перетаскивание узла: `originX/Y` — его позиция в начале жеста, `active` — порог пройден.
 */
interface EvaFlowGesture {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly nodeId: string | null;
  readonly originX: number;
  readonly originY: number;
  active: boolean;
}

/** Порог начала перетаскивания узла, экранные px: меньший сдвиг остаётся кликом. */
const DRAG_THRESHOLD = 4;
/** Шаг стрелок для перемещения узла с клавиатуры, единицы графа; Shift — крупный шаг. */
const KEY_STEP = 10;
const KEY_STEP_LARGE = 50;
/** Направления стрелок для перемещения узла: [dx, dy] в единицах шага. */
const NODE_KEY_DIRS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Готовая к выводу линия: пути, состояние и пакет. */
interface EvaFlowEdgeView {
  readonly id: string;
  readonly state: 'ok' | 'breach';
  readonly weight: 1 | 2 | 3;
  readonly double: boolean;
  readonly path: string;
  readonly pathA: string;
  readonly pathB: string;
  readonly packetDir: 'fwd' | 'rev' | null;
  readonly travel: number;
}

/** Вид: сдвиг и масштаб контейнера. */
interface EvaFlowView {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;
const FIT_MAX_ZOOM = 2;
const NARROW_QUERY = '(max-width: 600px)';

/**
 * Схема логики: стеки регистров и листинги псевдоассемблера, соединённые линиями.
 * Линии красные и толстые, когда ячейки на их концах пробиты. Клик по ячейке переключает её состояние
 * (при `interactive`). Перетаскивание фона — панорама, Ctrl + колесо — масштаб.
 *
 * Узлы перетаскиваются мышью или пальцем (при `interactive`): порог 4 px отделяет drag от клика,
 * линии следуют за узлом, позиции хранятся локально поверх `graph`. По окончании перетаскивания
 * отдаётся `nodesChange`. Клавиатура: узел фокусируется, стрелки двигают его на шаг, Shift — крупный шаг.
 * `resetNodePositions()` возвращает узлы в позиции из `graph`.
 *
 * Точки связи измеряются по DOM (как точки React Flow): каждая ячейка и порт несёт невидимый handle.
 * Смещения точек считаются от узла, поэтому перетаскивание не требует повторного измерения.
 *
 * ```html
 * <eva-flow [graph]="graph" [breached]="intrusion.breached()" [height]="360" (nodesChange)="save($event)" />
 * ```
 */
@Component({
  selector: 'eva-flow',
  template: `
    <div class="eu-flow" [style.height]="heightCss()" [attr.data-intrusion]="anyHot() ? '' : null">
      <div
        #host
        class="react-flow"
        style="position: relative; width: 100%; height: 100%; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="onPointerEnd($event)"
        (pointercancel)="onPointerEnd($event)"
        (pointerleave)="onPointerEnd($event)"
        (wheel)="onWheel($event)"
      >
        <div
          #viewport
          class="react-flow__viewport"
          style="position: absolute; left: 0; top: 0; transform-origin: 0 0; z-index: 2"
          [style.transform]="transform()"
        >
          <svg
            class="react-flow__edges"
            style="position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none"
            aria-hidden="true"
          >
            @for (e of edgeViews(); track e.id) {
              <path
                class="react-flow__edge eu-flow-edge"
                fill="none"
                [attr.d]="e.pathA"
                [attr.data-state]="e.state"
                [attr.data-weight]="e.weight"
              ></path>
              @if (e.double) {
                <path
                  class="react-flow__edge eu-flow-edge"
                  fill="none"
                  [attr.d]="e.pathB"
                  [attr.data-state]="e.state"
                  [attr.data-weight]="e.weight"
                ></path>
              }
              @if (e.packetDir === 'fwd') {
                <path
                  class="eu-flow-packet"
                  fill="none"
                  pathLength="1"
                  [attr.d]="e.path"
                  data-dir="fwd"
                  [attr.data-weight]="e.weight"
                  [style.--eu-flow-travel]="e.travel + 'ms'"
                ></path>
              } @else if (e.packetDir === 'rev') {
                <path
                  class="eu-flow-packet"
                  fill="none"
                  pathLength="1"
                  [attr.d]="e.path"
                  data-dir="rev"
                  [attr.data-weight]="e.weight"
                  [style.--eu-flow-travel]="e.travel + 'ms'"
                ></path>
              }
            }
          </svg>

          @for (n of graph().nodes; track n.id) {
            @if (asStack(n); as s) {
              @let g = geom(s);
              @let xy = pos(s);
              <div
                class="react-flow__node react-flow__node-evaStack"
                style="position: absolute; transform-origin: 0 0"
                [attr.data-node-id]="s.id"
                [attr.role]="draggable() ? 'group' : null"
                [attr.tabindex]="draggable() ? 0 : null"
                [attr.aria-label]="draggable() ? (s.name ?? s.id) : null"
                [style.cursor]="draggable() ? (draggingId() === s.id ? 'grabbing' : 'grab') : null"
                [style.left.px]="xy.x"
                [style.top.px]="xy.y"
                (keydown)="onNodeKey($event, s.id)"
              >
                <div
                  class="eu-flow-stack"
                  [attr.data-size]="s.size ?? 'md'"
                  [attr.data-hot]="hotOf(s)"
                  [style.--eu-flow-pitch]="g.pitch + 'px'"
                  [style.--eu-flow-gap]="g.gap + 'px'"
                  [style.--eu-flow-gutter]="g.gutter + 'px'"
                  [style.--eu-flow-cellw]="g.cell + 'px'"
                >
                  @if (s.name && s.namePosition === 'top') {
                    <div class="eu-flow-name">{{ s.name }}</div>
                  }
                  <div class="eu-flow-body">
                    <div class="eu-flow-gutter" aria-hidden="true">
                      @for (t of s.tags ?? []; track t.at + t.label) {
                        <span class="eu-flow-tag" [style.top.px]="t.at * g.pitch">{{ t.label }}</span>
                      }
                    </div>
                    <div class="eu-flow-column" aria-hidden="true"></div>
                    <div class="eu-flow-rows">
                      @for (c of s.cells; track c.id; let i = $index) {
                        <div class="eu-flow-row" [attr.data-state]="cellState(c)" [attr.data-index]="i">
                          <span
                            class="react-flow__handle react-flow__handle-left eu-flow-handle"
                            style="position: absolute"
                            [attr.data-handle]="c.id + ':l'"
                          ></span>
                          <span class="eu-flow-row-gutter" aria-hidden="true"></span>
                          <span
                            class="eu-flow-cell"
                            data-bloom
                            [attr.role]="interactive() ? 'switch' : null"
                            [attr.tabindex]="interactive() ? 0 : null"
                            [attr.aria-checked]="interactive() ? cellState(c) === 'breach' : null"
                            [attr.aria-label]="interactive() ? (c.label ?? c.id) + ': ' + cellState(c) : null"
                            (click)="onCellClick($event, c.id)"
                            (keydown)="onCellKey($event, c.id)"
                          ></span>
                          @if (c.label) {
                            <span class="eu-flow-label">
                              {{ c.label }}
                              <span
                                class="react-flow__handle react-flow__handle-right eu-flow-handle"
                                style="position: absolute"
                                [attr.data-handle]="c.id + ':r'"
                              ></span>
                            </span>
                          } @else {
                            <span class="eu-flow-label-anchor">
                              <span
                                class="react-flow__handle react-flow__handle-right eu-flow-handle"
                                style="position: absolute"
                                [attr.data-handle]="c.id + ':r'"
                              ></span>
                            </span>
                          }
                        </div>
                      }
                    </div>
                  </div>
                  @if (s.name && s.namePosition !== 'top') {
                    <div class="eu-flow-name">{{ s.name }}</div>
                  }
                  @if (s.banner; as b) {
                    <div class="eu-flow-banner">
                      <div class="eu-flow-banner-word">
                        @for (ch of letters(b.text); track $index) {
                          <span>{{ ch }}</span>
                        }
                      </div>
                      @if (b.sub?.length) {
                        <div class="eu-flow-banner-sub">
                          @for (line of b.sub; track $index) {
                            <span>{{ line }}</span>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            } @else if (asListing(n); as l) {
              @let count = listingCount(l);
              @let xy = pos(l);
              <div
                class="react-flow__node react-flow__node-evaListing"
                style="position: absolute; transform-origin: 0 0"
                [attr.data-node-id]="l.id"
                [attr.role]="draggable() ? 'group' : null"
                [attr.tabindex]="draggable() ? 0 : null"
                [attr.aria-label]="draggable() ? (l.title ?? l.id) : null"
                [style.cursor]="draggable() ? (draggingId() === l.id ? 'grabbing' : 'grab') : null"
                [style.left.px]="xy.x"
                [style.top.px]="xy.y"
                (keydown)="onNodeKey($event, l.id)"
              >
                <div
                  class="eu-flow-listing"
                  [attr.data-state]="listingState(l)"
                  [style.--eu-flow-line]="lineHeight + 'px'"
                  [style.--eu-flow-side]="sideWidth(l) + 'px'"
                >
                  @if (l.title) {
                    <div class="eu-flow-listing-title">{{ l.title }}</div>
                  }
                  <div class="eu-flow-listing-main">
                    @if (sideWidth(l) > 0) {
                      <div
                        class="eu-flow-listing-side"
                        [style.width.px]="sideWidth(l)"
                        [style.height.px]="count * lineHeight"
                      >
                        @for (s of l.sections ?? []; track s.at + s.label) {
                          <div class="eu-flow-section" [style.top.px]="s.at * lineHeight">
                            <span class="eu-flow-section-label">{{ s.label }}</span>
                            @for (r of s.rows ?? []; track $index) {
                              <span class="eu-flow-section-row">{{ r }}</span>
                            }
                          </div>
                        }
                      </div>
                    }
                    <div class="eu-flow-listing-box" [style.width.px]="l.width ?? 220">
                      <div
                        class="eu-flow-lines"
                        [style.height.px]="count * lineHeight"
                        [style.--eu-flow-count]="count"
                      >
                        <div class="eu-flow-lines-roll">
                          @for (line of listingLines(l); track $index; let i = $index) {
                            <div class="eu-flow-line" [style.--l]="lineVar(i, count)">{{ line || ' ' }}</div>
                          }
                        </div>
                      </div>
                      @for (p of l.ports ?? []; track p.id) {
                        <span
                          class="eu-flow-port"
                          [attr.data-state]="portState(p.id)"
                          [style.top.px]="p.at * lineHeight"
                        >
                          <span
                            class="react-flow__handle react-flow__handle-left eu-flow-handle"
                            style="position: absolute"
                            [attr.data-handle]="p.id + ':l'"
                          ></span>
                          <span
                            class="react-flow__handle react-flow__handle-right eu-flow-handle"
                            style="position: absolute"
                            [attr.data-handle]="p.id + ':r'"
                          ></span>
                        </span>
                      }
                    </div>
                  </div>
                </div>
              </div>
            }
          }
        </div>
      </div>

      @if (showControls()) {
        <div class="react-flow__controls eu-flow-controls" style="position: absolute; top: 0; right: 0">
          <button type="button" class="react-flow__controls-button" aria-label="Zoom in" (click)="zoomBy(1.2)">
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1v10M1 6h10" /></svg>
          </button>
          <button type="button" class="react-flow__controls-button" aria-label="Zoom out" (click)="zoomBy(1 / 1.2)">
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10" /></svg>
          </button>
          <button type="button" class="react-flow__controls-button" aria-label="Fit view" (click)="fit()">
            <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 4.5V1h3.5M7.5 1H11v3.5M11 7.5V11H7.5M4.5 11H1V7.5" /></svg>
          </button>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-flow' },
})
export class EvaFlowComponent {
  /** Граф: узлы (`stack`, `listing`) и линии. Новый объект сбрасывает позиции и заново измеряет связи. */
  readonly graph = input.required<EvaFlowGraph>();
  /** Пробитые id ячеек и портов (управляемый режим). */
  readonly breached = input<readonly string[] | null>(null);
  /** Начальные пробитые id в неуправляемом режиме. */
  readonly defaultBreached = input<readonly string[]>([]);
  /** Когда `interactive`, клик по ячейке отдаёт новый список пробитых id. */
  readonly breachedChange = output<string[]>();
  /** Панорама, зум и переключение ячеек. `false` — неподвижная картинка. */
  readonly interactive = input<boolean>(true);
  /** Кнопки зума и подгонки; по умолчанию равно `interactive`. */
  readonly controls = input<boolean | null>(null);
  /**
   * Когда загорается линия: `both` (по умолчанию) — когда упали оба конца; `either` — когда упал любой;
   * `source` — когда упала исходная ячейка.
   */
  readonly edgeBreach = input<'both' | 'either' | 'source'>('both');
  /** Высота рамки: число (px) или CSS-строка. По умолчанию 560. */
  readonly height = input<number | string>(560);
  /** На экранах 600 px и уже первый вид показывает только левый стек, если узлов не меньше трёх. */
  readonly phoneFit = input<boolean>(true);
  /**
   * Можно ли перетаскивать узлы (как `nodesDraggable` в React Flow). Действует только при `interactive`.
   * Если выключено, жест на узле двигает вид, как и жест на фоне.
   */
  readonly nodesDraggable = input<boolean>(true);
  /**
   * Позиции всех узлов в координатах графа: после перетаскивания, стрелками с клавиатуры
   * и после `resetNodePositions()`.
   */
  readonly nodesChange = output<EvaFlowNodePosition[]>();

  /** Высота строки листинга, px. */
  protected readonly lineHeight = EVA_FLOW_LISTING_LINE;

  protected readonly hostRef = viewChild.required<ElementRef<HTMLDivElement>>('host');
  protected readonly viewportRef = viewChild.required<ElementRef<HTMLDivElement>>('viewport');

  private readonly internal = signal<readonly string[] | null>(null);
  private readonly breachedList = computed<readonly string[]>(
    () => this.breached() ?? this.internal() ?? this.defaultBreached(),
  );
  private readonly breachedSet = computed(() => new Set(this.breachedList()));

  protected readonly showControls = computed(() => this.controls() ?? this.interactive());
  protected readonly heightCss = computed(() => {
    const h = this.height();
    return typeof h === 'number' ? `${h}px` : h;
  });
  protected readonly anyHot = computed(
    () =>
      this.breachedList().length > 0 ||
      this.graph().nodes.some((n) => n.type === 'stack' && n.cells.some((c) => c.state === 'breach')),
  );

  /** Локальные переопределения позиций узлов (по id) поверх `graph`. Сбрасываются новым графом. */
  private readonly overrides = signal<ReadonlyMap<string, EvaFlowPoint>>(new Map());
  /** Текущие позиции всех узлов: переопределение или позиция из `graph`. */
  protected readonly placed = computed<ReadonlyMap<string, EvaFlowPoint>>(() => {
    const ov = this.overrides();
    const out = new Map<string, EvaFlowPoint>();
    for (const n of this.graph().nodes) out.set(n.id, ov.get(n.id) ?? n.position);
    return out;
  });
  /** Узел перетаскивается мышью или пальцем (нужно для курсора). */
  protected readonly draggingId = signal<string | null>(null);
  /** Перетаскивание узлов разрешено: нужны `interactive` и `nodesDraggable`. */
  protected readonly draggable = computed(() => this.interactive() && this.nodesDraggable());

  /** Точки связи: узел-владелец и смещение от его угла, ключ `cellId:l|r`. */
  private readonly anchors = signal<ReadonlyMap<string, EvaFlowAnchor>>(new Map());
  protected readonly view = signal<EvaFlowView>({ x: 0, y: 0, zoom: 1 });
  protected readonly transform = computed(() => {
    const v = this.view();
    return `translate(${v.x}px, ${v.y}px) scale(${v.zoom})`;
  });

  /** Заранее сгенерированные листинги: по id узла. */
  private readonly listingCache = computed(() => {
    const out = new Map<string, string[]>();
    for (const n of this.graph().nodes) {
      if (n.type !== 'listing') continue;
      out.set(n.id, evaFlowListing(n.seed ?? 11, this.listingCount(n) + EVA_FLOW_LISTING_ROLL));
    }
    return out;
  });

  protected readonly edgeViews = computed<EvaFlowEdgeView[]>(() => {
    const pts = this.anchors();
    const at = this.placed();
    const set = this.breachedSet();
    const mode = this.edgeBreach();
    const out: EvaFlowEdgeView[] = [];
    for (const l of this.graph().links) {
      const sc = evaFlowSplitRef(l.from)[1];
      const tc = evaFlowSplitRef(l.to)[1];
      const a = this.resolveAnchor(pts, at, `${sc}:${l.fromSide === 'left' ? 'l' : 'r'}`);
      const b = this.resolveAnchor(pts, at, `${tc}:${l.toSide === 'right' ? 'r' : 'l'}`);
      if (!a || !b) continue;
      const hitA = set.has(sc);
      const hitB = set.has(tc);
      const state = mode === 'source' ? hitA : mode === 'either' ? hitA || hitB : hitA && hitB;
      const double = !!l.double;
      const path = `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
      let pathA = path;
      let pathB = path;
      if (double) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const off = 3.2;
        const nx = (-dy / len) * off;
        const ny = (dx / len) * off;
        pathA = `M ${a.x + nx} ${a.y + ny} L ${b.x + nx} ${b.y + ny}`;
        pathB = `M ${a.x - nx} ${a.y - ny} L ${b.x - nx} ${b.y - ny}`;
      }
      out.push({
        id: l.id,
        state: state ? 'breach' : 'ok',
        weight: l.weight ?? 1,
        double,
        path,
        pathA,
        pathB,
        packetDir: hitA !== hitB ? (hitA ? 'fwd' : 'rev') : null,
        travel: evaFlowLinkTravel(sc, tc),
      });
    }
    return out;
  });

  private gesture: EvaFlowGesture | null = null;
  private readonly injector = inject(Injector);

  constructor() {
    // новый граф: сбросить локальные позиции, заново измерить связи и подогнать вид после рендера
    effect(() => {
      this.graph();
      untracked(() => {
        this.overrides.set(new Map());
        this.draggingId.set(null);
        afterNextRender(
          () => {
            this.measure();
            this.fit();
          },
          { injector: this.injector },
        );
      });
    });
  }

  /** Узел-стек или `null`. Нужен шаблону, чтобы сузить тип. */
  protected asStack(n: EvaFlowGraph['nodes'][number]): EvaFlowStackNode | null {
    return n.type === 'stack' ? n : null;
  }

  /** Узел-листинг или `null`. */
  protected asListing(n: EvaFlowGraph['nodes'][number]): EvaFlowListingNode | null {
    return n.type === 'listing' ? n : null;
  }

  /** Геометрия стека с учётом переопределений. */
  protected geom(s: EvaFlowStackNode): { pitch: number; gap: number; gutter: number; cell: number } {
    const g = EVA_FLOW_GEOMETRY[s.size ?? 'md'];
    return {
      pitch: g.pitch,
      gap: g.gap,
      gutter: s.gutterWidth ?? g.gutter,
      cell: s.cellWidth ?? g.cell,
    };
  }

  /** Есть ли в стеке пробитые ячейки: none, some или all. */
  protected hotOf(s: EvaFlowStackNode): 'none' | 'some' | 'all' {
    const hot = s.cells.filter((c) => this.isBreached(c)).length;
    if (hot === 0) return 'none';
    return hot === s.cells.length ? 'all' : 'some';
  }

  /** Состояние ячейки: `breach` по фиксированному состоянию или по списку пробитых. */
  protected cellState(c: EvaFlowCell): EvaFlowCellState {
    return this.isBreached(c) ? 'breach' : 'ok';
  }

  /** Состояние порта по списку пробитых. */
  protected portState(id: string): EvaFlowCellState {
    return this.breachedSet().has(id) ? 'breach' : 'ok';
  }

  /** Листинг красный, если помечен `breach` или пробит любой его порт. */
  protected listingState(l: EvaFlowListingNode): EvaFlowCellState {
    const hit = l.state === 'breach' || (l.ports ?? []).some((p) => this.breachedSet().has(p.id));
    return hit ? 'breach' : 'ok';
  }

  /** Число строк листинга (по умолчанию 64). */
  protected listingCount(l: EvaFlowListingNode): number {
    return l.lines ?? 64;
  }

  /** Ширина колонки слева от коробки (по умолчанию 96). */
  protected sideWidth(l: EvaFlowListingNode): number {
    return l.sideWidth ?? 96;
  }

  /** Строки листинга для шаблона (с запасом на прокрутку). */
  protected listingLines(l: EvaFlowListingNode): string[] {
    return this.listingCache().get(l.id) ?? [];
  }

  /** Значение CSS-переменной `--l` для строки: не больше числа строк. */
  protected lineVar(i: number, count: number): string {
    return String(Math.min(i, count));
  }

  /** Буквы баннера (с учётом кодовых точек). */
  protected letters(text: string): string[] {
    return Array.from(text);
  }

  /** Клик по ячейке: переключить пробитость. */
  protected onCellClick(e: MouseEvent, id: string): void {
    if (!this.interactive()) return;
    e.stopPropagation();
    this.toggle(id);
  }

  /** Клавиатура: Enter или пробел переключают ячейку. */
  protected onCellKey(e: KeyboardEvent, id: string): void {
    if (!this.interactive()) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    this.toggle(id);
  }

  /** Текущая позиция узла в координатах графа (с учётом перетаскивания). */
  protected pos(n: EvaFlowNodeSpec): EvaFlowPoint {
    return this.placed().get(n.id) ?? n.position;
  }

  /**
   * Начало жеста левой кнопкой или касанием. На узле (если `draggable`) — перетаскивание узла,
   * иначе — панорама фона. Панорама активна сразу, узел — только после порога.
   */
  protected onPointerDown(e: PointerEvent): void {
    if (!this.interactive() || e.button !== 0) return;
    const owner = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-node-id]') : null;
    const nodeId = owner?.getAttribute('data-node-id') ?? null;
    const at = nodeId === null ? undefined : this.placed().get(nodeId);
    if (nodeId !== null && at && this.draggable()) {
      this.gesture = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        nodeId,
        originX: at.x,
        originY: at.y,
        active: false,
      };
      return;
    }
    const v = this.view();
    this.gesture = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      nodeId: null,
      originX: v.x,
      originY: v.y,
      active: true,
    };
  }

  /**
   * Движение указателя: панорама сдвигает вид; перетаскивание узла начинается после порога
   * `DRAG_THRESHOLD`, захватывает указатель и переносит узел на дельту, делённую на масштаб.
   */
  protected onPointerMove(e: PointerEvent): void {
    const g = this.gesture;
    if (!g || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (g.nodeId === null) {
      this.view.update((v) => ({ ...v, x: g.originX + dx, y: g.originY + dy }));
      return;
    }
    if (!g.active) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      g.active = true;
      this.hostRef().nativeElement.setPointerCapture?.(e.pointerId);
      this.draggingId.set(g.nodeId);
    }
    const zoom = this.view().zoom;
    const x = g.originX + dx / zoom;
    const y = g.originY + dy / zoom;
    const nodeId = g.nodeId;
    this.overrides.update((m) => new Map(m).set(nodeId, { x, y }));
  }

  /**
   * Конец жеста (отпускание, отмена, уход указателя). Если узел был перетащен, отдаёт `nodesChange`.
   */
  protected onPointerEnd(e: PointerEvent): void {
    const g = this.gesture;
    if (!g || g.pointerId !== e.pointerId) return;
    this.gesture = null;
    if (g.nodeId === null || !g.active) return;
    const host = this.hostRef().nativeElement;
    if (host.hasPointerCapture?.(e.pointerId)) host.releasePointerCapture(e.pointerId);
    this.draggingId.set(null);
    this.emitPositions();
  }

  /**
   * Клавиатура на узле: стрелки двигают его на шаг `KEY_STEP`, Shift — на `KEY_STEP_LARGE`.
   * Отключено вместе с перетаскиванием; узел остаётся фокусируемым.
   */
  protected onNodeKey(e: KeyboardEvent, id: string): void {
    if (!this.draggable()) return;
    const dir = NODE_KEY_DIRS[e.key];
    const at = this.placed().get(id);
    if (!dir || !at) return;
    e.preventDefault();
    const step = e.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const next = { x: at.x + dir[0] * step, y: at.y + dir[1] * step };
    this.overrides.update((m) => new Map(m).set(id, next));
    this.emitPositions();
  }

  /**
   * Вернуть все узлы в позиции из `graph`: локальные перетаскивания сбрасываются.
   * Отдаёт `nodesChange` с итоговыми позициями.
   */
  resetNodePositions(): void {
    this.overrides.set(new Map());
    this.emitPositions();
  }

  /** Отдать текущие позиции всех узлов в порядке `graph`. */
  private emitPositions(): void {
    this.nodesChange.emit([...this.placed()].map(([id, p]) => ({ id, x: p.x, y: p.y })));
  }

  /** Точка связи в координатах графа: текущая позиция владельца плюс смещение. */
  private resolveAnchor(
    anchors: ReadonlyMap<string, EvaFlowAnchor>,
    at: ReadonlyMap<string, EvaFlowPoint>,
    key: string,
  ): EvaFlowPoint | null {
    const a = anchors.get(key);
    const p = a ? at.get(a.nodeId) : undefined;
    return a && p ? { x: p.x + a.dx, y: p.y + a.dy } : null;
  }

  /** Ctrl/Cmd + колесо — масштаб вокруг курсора; обычное колесо прокручивает страницу. */
  protected onWheel(e: WheelEvent): void {
    if (!this.interactive() || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const rect = this.hostRef().nativeElement.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    this.zoomAt(factor, e.clientX - rect.left, e.clientY - rect.top);
  }

  /** Зум по кнопкам: вокруг центра контейнера. */
  protected zoomBy(factor: number): void {
    const host = this.hostRef().nativeElement;
    this.zoomAt(factor, host.clientWidth / 2, host.clientHeight / 2);
  }

  /** Подогнать вид под узлы: при узком экране — под левый стек. */
  protected fit(): void {
    const host = this.hostRef().nativeElement;
    const viewport = this.viewportRef().nativeElement;
    const hostW = host.clientWidth;
    const hostH = host.clientHeight;
    if (!hostW || !hostH) return;

    const narrow = typeof window.matchMedia === 'function' && window.matchMedia(NARROW_QUERY).matches;
    let nodes = this.graph().nodes;
    if (narrow && this.phoneFit() && nodes.length >= 3) {
      const byX = [...nodes].sort((a, b) => a.position.x - b.position.x);
      const first = byX.find((n) => n.type === 'stack') ?? byX[0];
      if (first) nodes = [first];
    }
    const ids = new Set(nodes.map((n) => n.id));
    const pos = this.placed();

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    viewport.querySelectorAll<HTMLElement>('[data-node-id]').forEach((el) => {
      const id = el.getAttribute('data-node-id') ?? '';
      const p = pos.get(id);
      if (!p || !ids.has(id)) return;
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + el.offsetWidth);
      maxY = Math.max(maxY, p.y + el.offsetHeight);
    });
    if (!Number.isFinite(minX)) return;

    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const pad = narrow && this.phoneFit() ? 0.1 : 0.06;
    const zoom = Math.max(
      MIN_ZOOM,
      Math.min(FIT_MAX_ZOOM, (hostW * (1 - 2 * pad)) / bw, (hostH * (1 - 2 * pad)) / bh),
    );
    this.view.set({
      x: (hostW - bw * zoom) / 2 - minX * zoom,
      y: (hostH - bh * zoom) / 2 - minY * zoom,
      zoom,
    });
  }

  private isBreached(c: EvaFlowCell): boolean {
    return c.state === 'breach' || this.breachedSet().has(c.id);
  }

  private toggle(id: string): void {
    const list = this.breachedList();
    const next = this.breachedSet().has(id) ? list.filter((x) => x !== id) : [...list, id];
    if (this.breached() === null) this.internal.set(next);
    this.breachedChange.emit(next);
  }

  private zoomAt(factor: number, sx: number, sy: number): void {
    const v = this.view();
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * factor));
    const wx = (sx - v.x) / v.zoom;
    const wy = (sy - v.y) / v.zoom;
    this.view.set({ x: sx - wx * zoom, y: sy - wy * zoom, zoom });
  }

  /**
   * Измеряет handles в DOM. Позиция узла делится на текущий масштаб, поэтому результат не зависит
   * от зума и не нуждается в порядке обновления вида.
   */
  private measure(): void {
    const viewport = this.viewportRef().nativeElement;
    const byId = new Set(this.graph().nodes.map((n) => n.id));
    const next = new Map<string, EvaFlowAnchor>();
    viewport.querySelectorAll<HTMLElement>('[data-handle]').forEach((h) => {
      const key = h.getAttribute('data-handle') ?? '';
      const owner = h.closest<HTMLElement>('[data-node-id]');
      const nodeId = owner?.getAttribute('data-node-id') ?? '';
      if (!owner || !byId.has(nodeId)) return;
      const nodeRect = owner.getBoundingClientRect();
      const scale = owner.offsetWidth ? nodeRect.width / owner.offsetWidth : 1;
      const r = h.getBoundingClientRect();
      const dx = (r.left + r.width / 2 - nodeRect.left) / (scale || 1);
      const dy = (r.top + r.height / 2 - nodeRect.top) / (scale || 1);
      next.set(key, { nodeId, dx, dy });
    });
    this.anchors.set(next);
  }
}
