import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  AreaCurve,
  AreaDatum,
  AreaSeries,
  AreaTone,
  Pt,
  linePath,
  niceMax,
  observeElementWidth,
} from '../area-chart/eva-area-chart.component';
import type { BarStatus } from '../bar-chart/eva-bar-chart.component';

const LINE_TONES: readonly AreaTone[] = ['amber', 'mint', 'blue', 'red'];

/** Тон серии линейного графика: явный `tone` либо циклический выбор по индексу. */
function lineToneOf(s: AreaSeries, k: number): AreaTone {
  return s.tone ?? LINE_TONES[k % LINE_TONES.length];
}

const defaultFormatY = (v: number): string =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : Number.isInteger(v) ? String(v) : v.toFixed(1);

/**
 * Карточка с линейным графиком: сигнальная «линейка» слева, колонки-правила и
 * поле «+» (тема Original), либо горизонтальная сетка (Modern, Mono). Линия
 * рисуется по данным, при достижении `limit` включается блок тревоги.
 *
 * @example
 * `<eva-line-chart [data]="rows" xKey="t" [series]="series" [limit]="10" [alarm]="['NEAR LIMIT']" />`
 */
@Component({
  selector: 'eva-line-chart',
  template: `
    @let g = geo();
    @let h = hover();
    @let lim = limit();
    <div class="eu-ac eu-lc">
      @if (title() || status()?.length) {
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
        </div>
      }
      <div class="eu-ac-plot" #plot>
        <svg
          [attr.width]="g.W"
          [attr.height]="g.H"
          [attr.viewBox]="'0 0 ' + g.W + ' ' + g.H"
          data-bloom
          role="img"
          [attr.aria-label]="title() || 'Line chart'"
          (pointermove)="onMove($event)"
          (pointerleave)="hover.set(null)"
        >
          @for (t of g.yTicks; track $index) {
            <line class="eu-ac-grid eu-lc-row" [attr.x1]="g.padL" [attr.x2]="g.W - 10" [attr.y1]="g.y(t)" [attr.y2]="g.y(t)" />
          }
          <g class="eu-lc-cols">
            @for (cx of g.cols; track $index) {
              <line [attr.x1]="cx" [attr.x2]="cx" [attr.y1]="g.padT - 6" [attr.y2]="g.base" />
            }
          </g>
          <g class="eu-lc-cross">
            @for (cx of g.crossX; track $index) {
              @for (cy of g.crossY; track $index) {
                <path [attr.d]="crossD(cx, cy)" />
              }
            }
          </g>
          <g class="eu-lc-ruler">
            <line class="eu-lc-ruler-spine" [attr.x1]="g.padL - 8" [attr.x2]="g.padL - 8" [attr.y1]="g.padT - 6" [attr.y2]="g.base" />
            @for (my of g.minor; track $index) {
              <line class="eu-lc-ruler-tick" [attr.x1]="g.padL - 12" [attr.x2]="g.padL - 8" [attr.y1]="my" [attr.y2]="my" />
            }
          </g>
          @for (t of g.yTicks; track $index) {
            <text class="eu-ac-tick eu-lc-ylabel" [attr.x]="g.padL - 14" [attr.y]="g.y(t)" text-anchor="end" dominant-baseline="central">
              {{ formatY()(t) }}
            </text>
          }
          <line class="eu-lc-floor" [attr.x1]="g.padL - 8" [attr.x2]="g.W - 10" [attr.y1]="g.base" [attr.y2]="g.base" />
          @for (r of data(); track $index; let i = $index) {
            @if (i % g.every === 0) {
              <text class="eu-ac-tick eu-lc-xlabel" [attr.x]="g.xs[i]" [attr.y]="g.H - 6" [attr.text-anchor]="i === 0 ? 'start' : 'middle'">
                {{ formatX()(r[xKey()]) }}
              </text>
            }
          }
          @if (lim !== null) {
            <line class="eu-lc-limit" [attr.x1]="g.padL" [attr.x2]="g.W - 10" [attr.y1]="g.y(lim)" [attr.y2]="g.y(lim)" />
          }
          @for (pts of g.lines; track $index; let k = $index) {
            <g class="eu-ac-series" [attr.data-tone]="toneAt(k)">
              <path class="eu-lc-line" [attr.d]="lineD(pts)" pathLength="1" [style.--k]="k" />
              @if (dots()) {
                @for (p of pts; track $index) {
                  <circle class="eu-lc-dot" [attr.cx]="p[0]" [attr.cy]="p[1]" r="3" />
                }
              }
            </g>
          }
          @if (h !== null) {
            <g class="eu-ac-cursor">
              <line [attr.x1]="hx()" [attr.x2]="hx()" [attr.y1]="g.padT" [attr.y2]="g.base" />
              @for (pts of g.lines; track $index; let k = $index) {
                <circle [attr.cx]="hx()" [attr.cy]="pts[h][1]" r="3.5" [attr.data-tone]="toneAt(k)" />
              }
            </g>
          }
        </svg>
        <div class="eu-lc-alarm" aria-live="polite">
          @if (g.tripped) {
            @for (a of alarm(); track a) {
              <span>{{ a }}</span>
            }
          }
        </div>
        @if (h !== null) {
          <div class="eu-ac-tip" [style.right.px]="tipLeft() ? g.W - hx() + 12 : null" [style.left.px]="tipLeft() ? null : hx() + 12">
            <div class="eu-ac-tip-x">{{ formatX()(data()[h][xKey()]) }}</div>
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
  host: { class: 'eva-line-chart' },
})
export class EvaLineChartComponent {
  readonly data = input.required<AreaDatum[]>();
  /** Поле строки с подписью по оси X. */
  readonly xKey = input.required<string>();
  readonly series = input.required<AreaSeries[]>();
  readonly curve = input<AreaCurve>('natural');
  /** Значение-линия: при достижении его включается блок тревоги. */
  readonly limit = input<number | null>(null);
  /** Слова блока тревоги, видимого, пока хотя бы одно значение не ниже лимита. */
  readonly alarm = input<string[]>(['NEAR LIMIT', 'DANGER']);
  /** Строки статуса в шапке. */
  readonly status = input<BarStatus[] | null>(null);
  /** Число делений оси Y. */
  readonly ticks = input(6);
  /** Фиксированный максимум оси Y; по умолчанию — красивое округление данных. */
  readonly max = input<number | null>(null);
  /** Точки в каждом значении. */
  readonly dots = input(false, { transform: booleanAttribute });
  readonly legend = input(false, { transform: booleanAttribute });
  readonly height = input(260);
  readonly title = input<string>('');
  readonly titleJp = input<string>('');
  readonly description = input<string>('');
  readonly footer = input<string>('');
  readonly footerNote = input<string>('');
  readonly formatX = input<(v: number | string) => string>((v) => String(v));
  readonly formatY = input<(v: number) => string>(defaultFormatY);

  private readonly plot = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly destroyRef = inject(DestroyRef);
  protected readonly width = signal(560);
  protected readonly hover = signal<number | null>(null);

  /** Геометрия: координаты точек, сетка, линейка и флаг тревоги. */
  protected readonly geo = computed(() => {
    const series = this.series();
    const data = this.data();
    const limit = this.limit();
    const ticks = this.ticks();
    const padL = 46;
    const padR = 10;
    const padT = 10;
    const padB = 26;
    const W = this.width();
    const H = this.height();
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const base = padT + ih;
    const n = data.length;
    const xs = data.map((_, i) => padL + (n > 1 ? (i * iw) / (n - 1) : iw / 2));
    const vals = data.map((r) => series.map((s) => Number(r[s.key]) || 0));
    const fixedMax = this.max();
    const top = fixedMax ?? niceMax(Math.max(1, limit ?? 0, ...vals.flat()) * 1.05);
    const y = (v: number): number => base - (Math.min(v, top) / top) * ih;
    const lines: Pt[][] = series.map((_, k) => vals.map((v, i) => [xs[i], y(v[k])] as Pt));
    const yTicks = Array.from({ length: ticks + 1 }, (_, i) => (top * i) / ticks);
    const minor = Array.from({ length: ticks * 4 + 1 }, (_, i) => base - (i * ih) / (ticks * 4));
    // column rules every quarter, + marks on the eighths
    const cols = Array.from({ length: 5 }, (_, i) => padL + (i * iw) / 4);
    const crossX = Array.from({ length: 8 }, (_, i) => padL + ((i + 0.5) * iw) / 8);
    const crossY = yTicks.slice(1).map((t) => y(t));
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 64))));
    const tripped = limit != null && vals.some((v) => v.some((q) => q >= limit));
    return { W, H, padL, padT, iw, ih, base, xs, y, lines, yTicks, minor, cols, crossX, crossY, every, vals, tripped };
  });

  protected readonly hx = computed(() => {
    const h = this.hover();
    return h !== null ? this.geo().xs[h] ?? 0 : 0;
  });
  protected readonly tipLeft = computed(() => this.hover() !== null && this.hx() > this.geo().W * 0.62);

  constructor() {
    afterNextRender(() => {
      const stop = observeElementWidth(this.plot().nativeElement, (w) => this.width.set(w));
      this.destroyRef.onDestroy(stop);
    });
  }

  /** Ближайшая к курсору точка X. */
  protected onMove(e: PointerEvent): void {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    const x = e.clientX - r.left;
    const g = this.geo();
    let best = 0;
    let bd = Infinity;
    g.xs.forEach((gx, i) => {
      const d = Math.abs(gx - x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    this.hover.set(best);
  }

  protected toneAt(k: number): AreaTone {
    const s = this.series()[k];
    return s ? lineToneOf(s, k) : LINE_TONES[k % LINE_TONES.length];
  }

  protected lineD(pts: Pt[]): string {
    return linePath(pts, this.curve());
  }

  /** Крестик «+» в узле поля (тема Original). */
  protected crossD(cx: number, cy: number): string {
    return `M${cx - 4},${cy}H${cx + 4}M${cx},${cy - 4}V${cy + 4}`;
  }
}
