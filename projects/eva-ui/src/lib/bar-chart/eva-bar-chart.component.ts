import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  AreaDatum,
  AreaRange,
  AreaSeries,
  AreaTone,
  niceMax,
  observeElementWidth,
} from '../area-chart/eva-area-chart.component';

/** Строка статуса в шапке, например `{ label: "RADIATION", value: "NEGATIVE" }`. */
export interface BarStatus {
  label: string;
  value: string;
  tone?: 'amber' | 'red' | 'mint';
}

/** Фаза анимации всплеска: покой, подъём колонок или «живые» подрагивания. */
interface SpikeClock {
  phase: 'rest' | 'rise' | 'live';
  /** мс с начала подъёма; Infinity в фазе live */
  t: number;
  tick: number;
}

/** Тайминги всплеска, мс: подъём колонки, разброс каскада, белая вспышка и период подрагивания. */
const SPIKE_RISE = 150;
const SPIKE_SPREAD = 150;
const SPIKE_STRIKE = 40;
const SPIKE_JITTER_MS = 83;
const REST: SpikeClock = { phase: 'rest', t: 0, tick: 0 };
const BAR_TONES: readonly AreaTone[] = ['mint', 'blue', 'amber', 'red'];
const GRADIENTS: readonly AreaTone[] = ['mint', 'blue', 'amber', 'red', 'grey'];

let uidCounter = 0;

/** Повторяемое значение 0..1 для колонки на каждом тике; тик 0 — сама посадка. */
function jitter(i: number, tick: number): number {
  if (!tick) return 0.5;
  const x = Math.sin(i * 12.9898 + tick * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const defaultFormatY = (v: number): string =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v));

/**
 * Карточка со столбчатой диаграммой. Тема Original рисует «энергетическую
 * пластину» (слитый ступенчатый силуэт, капсулы подсветки, линейки), Modern и
 * Mono — отдельные скруглённые столбцы. С `warn` / `alert` колонка по порогу
 * становится янтарной, затем красной. С `spike` все колонки «выстреливают»
 * вверх каскадом и затем подрагивают, пока не сбросятся.
 *
 * @example
 * `<eva-bar-chart [data]="rows" xKey="hour" [series]="series" [warn]="90" [alert]="110" [spike]="spiking()" />`
 */
@Component({
  selector: 'eva-bar-chart',
  template: `
    @let g = geo();
    @let h = hover();
    <div class="eu-ac eu-bc" [attr.data-spike]="spike() ? '' : null">
      @if (title() || ranges() || status()) {
        <div class="eu-ac-head">
          <div class="eu-ac-titles">
            @if (title()) {
              <div class="eu-ac-title">
                {{ title() }}
                @if (titleJp()) {
                  <span class="eu-ac-jp">{{ titleJp() }}</span>
                }
              </div>
            }
            @if (description()) {
              <div class="eu-ac-desc">{{ description() }}</div>
            }
          </div>
          @if (status(); as st) {
            @if (st.length > 0) {
              <ul class="eu-chart-status" aria-label="Status">
                @for (s of st; track s.label; let i = $index) {
                  <li [attr.data-tone]="s.tone ?? 'amber'" [style.--i]="i">
                    <span>{{ s.label }}</span>
                    <b>{{ s.value }}</b>
                  </li>
                }
              </ul>
            }
          }
          @if (ranges(); as rs) {
            <div class="eu-ac-ranges" role="group" aria-label="Range">
              @for (r of rs; track r.label) {
                <button
                  type="button"
                  class="eu-ac-range"
                  [attr.aria-pressed]="activeRange() === r.points"
                  (click)="range.set(r.points)"
                >
                  {{ r.label }}
                </button>
              }
            </div>
          }
        </div>
      }
      <div class="eu-ac-plot" #plot>
        @for (rk of rangeKey(); track rk) {
          <svg
            [attr.width]="g.W"
            [attr.height]="g.H"
            [attr.viewBox]="'0 0 ' + g.W + ' ' + g.H"
            data-bloom
            role="img"
            [attr.aria-label]="title() || 'Bar chart'"
            (pointermove)="onMove($event)"
            (pointerleave)="hover.set(null)"
          >
            <defs>
              <clipPath [attr.id]="uid + '-clip'">
                <rect [attr.x]="g.padL" y="0" [attr.width]="g.iw" [attr.height]="g.base" />
              </clipPath>
              @for (tone of gradients; track tone) {
                <linearGradient [attr.id]="uid + '-' + tone" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" class="eu-bc-stop-top" [attr.data-tone]="tone" />
                  <stop offset="1" class="eu-bc-stop-low" [attr.data-tone]="tone" />
                </linearGradient>
              }
            </defs>

            @for (t of g.yTicks; track $index) {
              <line class="eu-ac-grid" [attr.x1]="g.padL" [attr.x2]="g.W - 6" [attr.y1]="g.y(t)" [attr.y2]="g.y(t)" />
            }
            @if (axes()) {
              @for (t of g.yTicks; track $index) {
                <text class="eu-ac-tick" [attr.x]="g.padL - 8" [attr.y]="g.y(t)" text-anchor="end" dominant-baseline="central">
                  {{ formatY()(t) }}
                </text>
              }
            }

            @if (h !== null) {
              <rect class="eu-bc-hover" [attr.x]="g.x0(h)" [attr.y]="g.padT" [attr.width]="g.band" [attr.height]="g.ih" />
            }

            <g class="eu-bc-bars">
              @for (col of g.bars; track $index; let i = $index) {
                @for (b of col; track $index; let k = $index) {
                  <rect
                    class="eu-bc-bar"
                    [attr.data-tone]="g.hi.has(i) ? 'amber' : toneAt(k)"
                    [attr.data-level]="g.level(i)"
                    [attr.data-top]="k === col.length - 1 ? '' : null"
                    [attr.x]="b.x"
                    [attr.width]="b.w"
                    [attr.rx]="k === col.length - 1 ? 4 : 0"
                    [style.y.px]="b.y"
                    [style.height.px]="math.max(0, b.h)"
                    [style.--i]="i"
                  />
                }
              }
              @for (i of g.impacts; track $index) {
                <rect class="eu-bc-impact" [attr.x]="g.bars[i][0].x" [attr.width]="g.bars[i][0].w" y="0" [attr.height]="g.padT + g.ih * 0.08" />
              }
            </g>

            <g class="eu-bc-plate" [attr.clip-path]="'url(#' + uid + '-clip)'">
              <g>
                <g class="eu-bc-guides">
                  @for (gx of g.guides; track $index) {
                    <line [attr.x1]="gx" [attr.x2]="gx" [attr.y1]="g.padT + 16" [attr.y2]="g.base" />
                  }
                </g>
                <g class="eu-bc-ruler">
                  @for (t of g.topTicks; track $index) {
                    @if (!t.skip) {
                      <line [attr.data-major]="t.major ? '' : null" [attr.x1]="t.x" [attr.x2]="t.x" [attr.y1]="g.padT" [attr.y2]="g.padT + (t.major ? 11 : 8)" />
                    }
                  }
                </g>
                <g class="eu-bc-rise">
                  @for (c of g.plate; track $index) {
                    <rect
                      class="eu-bc-step"
                      [attr.data-level]="g.level(c.i)"
                      [attr.x]="c.x"
                      [attr.width]="c.w"
                      [attr.fill]="plateFill(c.i, c.k)"
                      [style.y.px]="c.y"
                      [style.height.px]="math.max(0, c.h)"
                      [style.--i]="c.i"
                    />
                  }
                </g>
                @for (i of g.impacts; track $index) {
                  <rect class="eu-bc-impact" [attr.x]="g.x0(i) - 0.3" [attr.width]="g.band + 0.6" y="0" [attr.height]="g.padT + g.ih * 0.08" />
                }
                <g class="eu-bc-caps">
                  @for (c of g.caps; track c.i) {
                    @for (p of c.pills; track $index; let j = $index) {
                      <rect class="eu-bc-cap" [attr.x]="p.x" [attr.y]="p.y" [attr.width]="p.w" [attr.height]="p.h" [attr.rx]="p.h / 2" [style.--j]="j" />
                    }
                  }
                </g>
              </g>
            </g>

            @if (spike() !== undefined) {
              <line class="eu-bc-ceiling" [attr.data-hit]="g.ceilingHit ? '' : null" [attr.x1]="g.padL" [attr.x2]="g.padL + g.iw" [attr.y1]="g.padT" [attr.y2]="g.padT" />
            }

            <g class="eu-bc-axis">
              <line class="eu-bc-axis-line" [attr.x1]="g.padL" [attr.x2]="g.padL + g.iw" [attr.y1]="g.base + 1" [attr.y2]="g.base + 1" />
              <line class="eu-bc-axis-line2" [attr.x1]="g.padL" [attr.x2]="g.padL + g.iw" [attr.y1]="g.base + 12" [attr.y2]="g.base + 12" />
              @for (t of g.axisTicks; track $index) {
                <line
                  class="eu-bc-axis-tick"
                  [attr.data-major]="t.major ? '' : null"
                  [attr.x1]="t.x"
                  [attr.x2]="t.x"
                  [attr.y1]="g.base + (t.major ? 2 : 5)"
                  [attr.y2]="g.base + (t.major ? 12 : 9)"
                />
              }
            </g>
            @for (r of rows(); track $index; let i = $index) {
              @if (i % g.every === 0) {
                <text class="eu-ac-tick eu-bc-xlabel" [attr.x]="g.x0(i) + g.band / 2" [attr.y]="g.H - 8" text-anchor="middle">
                  {{ formatX()(r[xKey()]) }}
                </text>
              }
            }
          </svg>
        }
        @if (h !== null) {
          <div class="eu-ac-tip" [style.right.px]="tipLeft() ? g.W - hx() + 12 : null" [style.left.px]="tipLeft() ? null : hx() + 12">
            <div class="eu-ac-tip-x">{{ formatX()(rows()[h][xKey()]) }}</div>
            @for (s of series(); track s.key; let k = $index) {
              <div class="eu-ac-tip-row" [attr.data-tone]="toneAt(k)">
                <i></i>
                <span>{{ s.label }}</span>
                <b>{{ formatY()(g.vals[h][k]) }}</b>
              </div>
            }
          </div>
        }
      </div>
      @if (tags(); as tg) {
        @if (tg.length > 0) {
          <ul class="eu-chart-tags">
            @for (t of tg; track t) {
              <li>{{ t }}</li>
            }
          </ul>
        }
      }
      @if (legend()) {
        <div class="eu-ac-legend">
          @for (s of series(); track s.key; let k = $index) {
            <span [attr.data-tone]="toneAt(k)"><i></i>{{ s.label }}</span>
          }
        </div>
      }
      @if (footer() || footerNote()) {
        <div class="eu-ac-foot">
          @if (footer()) {
            <div class="eu-ac-foot-main">{{ footer() }}</div>
          }
          @if (footerNote()) {
            <div class="eu-ac-foot-note">{{ footerNote() }}</div>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-bar-chart' },
})
export class EvaBarChartComponent {
  readonly data = input.required<AreaDatum[]>();
  /** Поле строки с подписью по оси X. */
  readonly xKey = input.required<string>();
  /** Серии, складываемые снизу вверх в порядке перечисления. */
  readonly series = input.required<AreaSeries[]>();
  /** Индексы колонок, рисуемых янтарными капсулами (Original) или акцентными столбцами. */
  readonly highlight = input<number[]>([]);
  /** Сумма колонки от этого значения становится янтарной. */
  readonly warn = input<number | null>(null);
  /** Сумма колонки от этого значения становится красной. */
  readonly alert = input<number | null>(null);
  /**
   * Всплеск: колонки выстреливают слева направо примерно за 300 мс, каждая
   * вспыхивает белым при ударе в 94–106% плоскости, затем подрагивают.
   * Передайте `false` (а не опускайте вход), чтобы показать спокойную шкалу
   * до всплеска. `undefined` — без потолка всплеска.
   */
  readonly spike = input<boolean | undefined>(undefined);
  /** Запас по высоте для всплеска: самая высокая колонка стоит на 1/spikeScale плоскости. */
  readonly spikeScale = input(2.8);
  readonly status = input<BarStatus[] | null>(null);
  /** Контурные метки под графиком. */
  readonly tags = input<string[] | null>(null);
  /** Ось Y с делениями. */
  readonly axes = input(false, { transform: booleanAttribute });
  readonly legend = input(false, { transform: booleanAttribute });
  readonly height = input(240);
  readonly title = input<string>('');
  readonly titleJp = input<string>('');
  readonly description = input<string>('');
  readonly footer = input<string>('');
  readonly footerNote = input<string>('');
  readonly ranges = input<AreaRange[] | null>(null);
  readonly formatX = input<(v: number | string) => string>((v) => String(v));
  readonly formatY = input<(v: number) => string>(defaultFormatY);

  protected readonly math = Math;
  protected readonly uid = `eva-bc-${++uidCounter}`;
  protected readonly gradients = GRADIENTS;
  private readonly plot = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly destroyRef = inject(DestroyRef);
  protected readonly width = signal(560);
  protected readonly hover = signal<number | null>(null);
  protected readonly range = signal<number | null>(null);
  protected readonly activeRange = computed(() => this.range() ?? this.ranges()?.[0]?.points ?? 0);
  protected readonly rangeKey = computed(() => [this.activeRange()]);
  protected readonly rows = computed(() => {
    const r = this.activeRange();
    return r ? this.data().slice(-r) : this.data();
  });
  protected readonly cols = computed(() => this.rows().length);
  protected readonly stagger = computed(() => Math.min(26, SPIKE_SPREAD / Math.max(1, this.cols() - 1)));

  /** Часы всплеска: JavaScript ведёт высоты, CSS лишь возвращает их вниз. */
  protected readonly clock = signal<SpikeClock>(REST);

  /** Геометрия: столбцы, пластина, капсулы, линейки и уровни тревоги. */
  protected readonly geo = computed(() => {
    const rows = this.rows();
    const series = this.series();
    const axes = this.axes();
    const spike = this.spike();
    const spikeScale = this.spikeScale();
    const warn = this.warn();
    const alert = this.alert();
    const clock = this.clock();
    const stagger = this.stagger();
    const offset = this.data().length - rows.length;
    const hi = new Set(this.highlight().map((i) => i - offset));
    const W = this.width();
    const H = this.height();
    const padL = axes ? 40 : 6;
    const padR = 6;
    const padT = 6;
    const padB = 40;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const base = padT + ih;
    const n = rows.length;
    const band = iw / Math.max(1, n);
    const base0 = rows.map((r) => series.map((s) => Number(r[s.key]) || 0));
    // спокойная шкала: при заданном spike самая высокая колонка на 1/spikeScale плоскости
    const sum = (v: number[]): number => v.reduce((a, b) => a + b, 0);
    const baseTot = base0.map(sum);
    const spiking = spike !== undefined;
    const ymax = spiking ? Math.max(1, ...baseTot) * Math.max(1.2, spikeScale) : niceMax(Math.max(1, ...baseTot) * 1.08);
    // точка посадки: 94–106% плоскости, часть колонок пробивает потолок
    const reach = (i: number): number => 0.94 + ((i * 37) % 11) / 80;
    const goal = baseTot.map((_, i) => reach(i) * ymax);
    const progress = (i: number): number =>
      clock.phase === 'live' ? 1 : clock.phase === 'rise' ? Math.min(1, Math.max(0, (clock.t - i * stagger) / SPIKE_RISE)) : 0;
    const now = baseTot.map((b, i) => {
      if (!spike || clock.phase === 'rest') return b;
      if (clock.phase === 'rise') return b + (goal[i] - b) * progress(i);
      return goal[i] * (1 + (jitter(i, clock.tick) - 0.5) * 0.07);
    });
    const vals = base0.map((v, i) =>
      now[i] === baseTot[i] ? v : v.map((q) => (baseTot[i] ? (q * now[i]) / baseTot[i] : now[i] / v.length)),
    );
    const tot = vals.map(sum);
    // живые колонки удерживают уровень посадки, чтобы подрагивание не перезапускало вспышку
    const shown = spike && clock.phase === 'live' ? goal : tot;
    const level = (i: number): 'warn' | 'alert' | undefined =>
      alert != null && shown[i] >= alert ? 'alert' : warn != null && shown[i] >= warn ? 'warn' : undefined;
    const strike = (i: number): boolean => {
      const since = clock.t - (i * stagger + SPIKE_RISE);
      return !!spike && clock.phase === 'rise' && since >= 0 && since < SPIKE_STRIKE;
    };
    const y = (v: number): number => base - (v / ymax) * ih;
    const x0 = (i: number): number => padL + i * band;

    // shadcn-столбцы: по прямоугольнику на серию и колонку, в стопку
    const bars = vals.map((v, i) => {
      let acc = 0;
      return v.map((val) => {
        const r = { x: x0(i) + band * 0.16, w: band * 0.68, y: y(acc + val), h: y(acc) - y(acc + val) };
        acc += val;
        return r;
      });
    });

    // энергетическая пластина: соприкасающиеся колонки; подсвеченные оставлены под капсулы
    const plate = vals.flatMap((v, i) => {
      if (hi.has(i)) return [];
      let acc = 0;
      return v.map((val, k) => {
        const r = { i, k, x: x0(i) - 0.3, w: band + 0.6, y: y(acc + val), h: y(acc) - y(acc + val) };
        acc += val;
        return r;
      });
    });

    const CAP = 15;
    const caps = [...hi]
      .filter((i) => i >= 0 && i < n)
      .map((i) => {
        const count = Math.max(1, Math.round((tot[i] / ymax) * (ih / CAP)));
        return {
          i,
          pills: Array.from({ length: count }, (_, j) => ({
            x: x0(i) + band * 0.06,
            w: band * 0.88,
            y: base - (j + 1) * CAP + 2,
            h: CAP - 4,
          })),
        };
      });

    // линейки
    const topTicks = Array.from({ length: Math.floor(iw / 9) }, (_, j) => ({
      x: padL + 4 + j * 9,
      major: j % 6 === 0,
      skip: j % 12 === 11,
    }));
    const axisTicks = Array.from({ length: Math.floor(iw / 6) + 1 }, (_, j) => ({
      x: padL + j * 6,
      major: j % 5 === 0,
    }));
    const guides = Array.from({ length: Math.ceil(iw / 36) + 2 }, (_, j) => padL + j * 36);

    const yTicks = Array.from({ length: 5 }, (_, i) => (ymax * i) / 4);
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 56))));
    // колонки, достигшие потолка в этом кадре: белая шапка в месте удара
    const impacts = tot.map((_, i) => i).filter(strike);
    const ceilingHit = impacts.length > 0;
    return {
      W, H, padL, padT, iw, ih, base, band, x0, y, bars, plate, level, impacts, ceilingHit,
      caps, topTicks, axisTicks, guides, yTicks, every, vals, tot, hi, n,
    };
  });

  protected readonly hx = computed(() => {
    const h = this.hover();
    return h !== null ? this.geo().x0(h) + this.geo().band / 2 : 0;
  });
  protected readonly tipLeft = computed(() => this.hover() !== null && this.hx() > this.geo().W * 0.62);

  constructor() {
    afterNextRender(() => {
      const stop = observeElementWidth(this.plot().nativeElement, (w) => this.width.set(w));
      this.destroyRef.onDestroy(stop);
    });

    // Часы всплеска: подъём каскадом слева направо, затем подрагивание.
    // Очистка (cleanup эффекта) отменяет кадр и интервал при смене входов и при уничтожении.
    effect((onCleanup) => {
      const on = this.spike();
      const cols = this.cols();
      const stagger = this.stagger();
      let raf = 0;
      let iv = 0;
      onCleanup(() => {
        cancelAnimationFrame(raf);
        window.clearInterval(iv);
      });
      if (!on) {
        raf = requestAnimationFrame(() => this.clock.set(REST));
        return;
      }
      const live = (): void => {
        this.clock.set({ phase: 'live', t: Infinity, tick: 0 });
        let tick = 0;
        iv = window.setInterval(() => this.clock.set({ phase: 'live', t: Infinity, tick: ++tick }), SPIKE_JITTER_MS);
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        raf = requestAnimationFrame(() => this.clock.set({ phase: 'live', t: Infinity, tick: 0 }));
        return;
      }
      const t0 = performance.now();
      const end = (cols - 1) * stagger + SPIKE_RISE + SPIKE_STRIKE;
      const frame = (): void => {
        const t = performance.now() - t0;
        if (t >= end) {
          live();
          return;
        }
        this.clock.set({ phase: 'rise', t, tick: 0 });
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    });
  }

  /** Ближайшая к курсору колонка. */
  protected onMove(e: PointerEvent): void {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const g = this.geo();
    const i = Math.floor((e.clientX - r.left - g.padL) / g.band);
    this.hover.set(i >= 0 && i < g.n ? i : null);
  }

  protected toneAt(k: number): AreaTone {
    const s = this.series()[k];
    return s ? (s.tone ?? BAR_TONES[k % BAR_TONES.length]) : BAR_TONES[k % BAR_TONES.length];
  }

  /** Заливка пластины: тревожные колонки краснеют или желтеют, иначе — тон серии. */
  protected plateFill(i: number, k: number): string {
    const g = this.geo();
    const lv = g.level(i);
    const tone: AreaTone = lv === 'alert' ? 'red' : lv === 'warn' ? 'amber' : this.toneAt(k);
    return `url(#${this.uid}-${tone})`;
  }
}
