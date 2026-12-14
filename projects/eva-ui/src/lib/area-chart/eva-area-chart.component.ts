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

/** Цвета серий графиков: только тональные классы темы, без произвольных цветов. */
export type AreaTone = 'amber' | 'red' | 'blue' | 'mint' | 'grey';
/** Форма линии: сглаженная монотонная кривая, прямые отрезки или ступени. */
export type AreaCurve = 'natural' | 'linear' | 'step';
/** Точка на плоскости графика в пикселях. */
export type Pt = [number, number];

/** Серия данных: ключ поля строки, подпись и (опционально) тон. */
export interface AreaSeries {
  key: string;
  label: string;
  tone?: AreaTone;
}

/** Строка данных: поле-подпись по оси X и числовые значения серий. */
export type AreaDatum = Record<string, number | string>;

/** Переключатель диапазона: показывать последние `points` строк. */
export interface AreaRange {
  label: string;
  points: number;
}

const AREA_TONES: readonly AreaTone[] = ['amber', 'blue', 'red', 'mint'];

/** Тон серии: явный `tone` либо циклический выбор по индексу. */
export function areaToneOf(s: AreaSeries, k: number): AreaTone {
  return s.tone ?? AREA_TONES[k % AREA_TONES.length];
}

/** Монотонная кубическая интерполяция (Fritsch-Carlson): гладко, без выбросов за данные. */
function monotonePath(p: Pt[]): string {
  const n = p.length;
  if (n < 2) return '';
  if (n === 2) return `M${p[0][0]},${p[0][1]}L${p[1][0]},${p[1][1]}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(p[i + 1][0] - p[i][0]);
    m.push((p[i + 1][1] - p[i][1]) / (dx[i] || 1));
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${(p[i][0] + h).toFixed(1)},${(p[i][1] + t[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)},${(p[i + 1][1] - t[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`;
  }
  return d;
}

/** SVG-путь линии по точкам в выбранной форме кривой. */
export function linePath(p: Pt[], curve: AreaCurve): string {
  if (curve === 'natural') return monotonePath(p);
  if (curve === 'step') {
    let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
    for (let i = 1; i < p.length; i++) {
      const mx = (p[i - 1][0] + p[i][0]) / 2;
      d += `H${mx.toFixed(1)}V${p[i][1].toFixed(1)}`;
    }
    return d + `H${p[p.length - 1][0].toFixed(1)}`;
  }
  return p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('');
}

/** Замкнутый путь области между верхней и нижней линиями (слева направо). */
function bandPath(top: Pt[], base: Pt[], curve: AreaCurve): string {
  const up = linePath(top, curve);
  const back = linePath([...base].reverse(), curve).replace(/^M/, 'L');
  return `${up}${back}Z`;
}

/** Округление максимума оси вверх до «красивого» значения (1, 2, 2.5, 5, 10 × 10^n). */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e;
}

/**
 * Следит за шириной элемента (ResizeObserver) и передаёт её в `onWidth`.
 * Возвращает функцию остановки наблюдения; вызывается из `DestroyRef`.
 */
export function observeElementWidth(el: HTMLElement, onWidth: (w: number) => void): () => void {
  const ro = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) onWidth(Math.max(240, Math.round(entry.contentRect.width)));
  });
  ro.observe(el);
  return () => ro.disconnect();
}

/**
 * Карточка с областной диаграммой (natural / linear / step, стек и 100%),
 * нарисованная чистым SVG: оси, легенда, подсказка при наведении и переключатель диапазона.
 * Стили — из `eu-ac-*` (темы управляют ими через CSS).
 *
 * @example
 * `<eva-area-chart [data]="rows" xKey="month" [series]="series" [stacked]="true" axes legend />`
 */
@Component({
  selector: 'eva-area-chart',
  template: `
    @let g = geo();
    @let h = hover();
    <div class="eu-ac">
      @if (title() || ranges()) {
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
        <svg
          [attr.width]="g.W"
          [attr.height]="g.H"
          [attr.viewBox]="'0 0 ' + g.W + ' ' + g.H"
          data-bloom
          role="img"
          [attr.aria-label]="title() || 'Area chart'"
          (pointermove)="onMove($event)"
          (pointerleave)="hover.set(null)"
        >
          @for (t of g.ticks; track $index) {
            <line class="eu-ac-grid" [attr.x1]="g.padL" [attr.x2]="g.W - 8" [attr.y1]="g.y(t)" [attr.y2]="g.y(t)" />
          }
          @if (axes()) {
            @for (t of g.ticks; track $index) {
              <text class="eu-ac-tick" [attr.x]="g.padL - 8" [attr.y]="g.y(t)" text-anchor="end" dominant-baseline="central">
                {{ expanded() ? round(t * 100) + '%' : formatY()(t) }}
              </text>
            }
          }
          @for (r of rows(); track $index; let i = $index) {
            @if (i % g.every === 0) {
              <text class="eu-ac-tick" [attr.x]="g.xs[i]" [attr.y]="g.H - 8" [attr.text-anchor]="i === 0 ? 'start' : 'middle'">
                {{ formatX()(r[xKey()]) }}
              </text>
            }
          }
          @for (b of g.bands; track $index; let k = $index) {
            <g class="eu-ac-series" [attr.data-tone]="toneAt(k)">
              <path class="eu-ac-area" [attr.d]="bandD(b.top, b.base)" />
              <path class="eu-ac-line" [attr.d]="lineD(b.top)" />
            </g>
          }
          @if (h !== null) {
            <g class="eu-ac-cursor">
              <line [attr.x1]="hx()" [attr.x2]="hx()" [attr.y1]="g.padT" [attr.y2]="g.padT + g.ih" />
              @for (b of g.bands; track $index; let k = $index) {
                <circle [attr.cx]="hx()" [attr.cy]="b.top[h][1]" r="3.5" [attr.data-tone]="toneAt(k)" />
              }
            </g>
          }
        </svg>
        @if (h !== null) {
          <div class="eu-ac-tip" [style.right.px]="tipLeft() ? g.W - hx() + 12 : null" [style.left.px]="tipLeft() ? null : hx() + 12">
            <div class="eu-ac-tip-x">{{ formatX()(rows()[h][xKey()]) }}</div>
            @for (s of series(); track s.key; let k = $index) {
              <div class="eu-ac-tip-row" [attr.data-tone]="toneAt(k)">
                <i></i>
                <span>{{ s.label }}</span>
                <b>{{ valueLabel(h, k) }}</b>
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
  host: { class: 'eva-area-chart' },
})
export class EvaAreaChartComponent {
  readonly data = input.required<AreaDatum[]>();
  /** Поле строки с подписью по оси X. */
  readonly xKey = input.required<string>();
  readonly series = input.required<AreaSeries[]>();
  readonly curve = input<AreaCurve>('natural');
  /** Области лежат друг на друге. */
  readonly stacked = input(false, { transform: booleanAttribute });
  /** Стек, нормированный к 100% в каждой точке X. */
  readonly expanded = input(false, { transform: booleanAttribute });
  /** Ось Y с делениями; ось X подписывается всегда. */
  readonly axes = input(false, { transform: booleanAttribute });
  readonly legend = input(false, { transform: booleanAttribute });
  /** Высота SVG-области, px. */
  readonly height = input(220);
  readonly title = input<string>('');
  readonly titleJp = input<string>('');
  readonly description = input<string>('');
  /** Строка под графиком, например «Рост на 5.2% за месяц». */
  readonly footer = input<string>('');
  readonly footerNote = input<string>('');
  /** Переключатель диапазона в шапке; каждый оставляет последние `points` строк. */
  readonly ranges = input<AreaRange[] | null>(null);
  readonly formatX = input<(v: number | string) => string>((v) => String(v));
  readonly formatY = input<(v: number) => string>((v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v))));

  private readonly plot = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly destroyRef = inject(DestroyRef);
  protected readonly width = signal(560);
  protected readonly hover = signal<number | null>(null);
  /** Выбранный диапазон; до выбора — первый из `ranges` (или все строки). */
  protected readonly range = signal<number | null>(null);
  protected readonly activeRange = computed(() => this.range() ?? this.ranges()?.[0]?.points ?? 0);
  protected readonly rows = computed(() => {
    const r = this.activeRange();
    return r ? this.data().slice(-r) : this.data();
  });
  private readonly stack = computed(() => this.stacked() || this.expanded());

  /** Вся геометрия графика: пути, оси, точки X и Y. */
  protected readonly geo = computed(() => {
    const series = this.series();
    const rows = this.rows();
    const axes = this.axes();
    const expanded = this.expanded();
    const stack = this.stack();
    const padL = axes ? 40 : 8;
    const padR = 8;
    const padT = 10;
    const padB = 26;
    const W = this.width();
    const H = this.height();
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const n = rows.length;
    const xs = rows.map((_, i) => padL + (n > 1 ? (i * iw) / (n - 1) : iw / 2));
    const vals = rows.map((r) => series.map((s) => Number(r[s.key]) || 0));
    const tot = vals.map((v) => v.reduce((a, b) => a + b, 0));
    let max = 0;
    vals.forEach((v, i) => {
      max = Math.max(max, stack ? tot[i] : Math.max(...v));
    });
    const ymax = expanded ? 1 : niceMax(max * 1.05);
    const y = (v: number): number => padT + ih - (v / ymax) * ih;
    const bands = series.map((_, k) => {
      const top: Pt[] = [];
      const base: Pt[] = [];
      vals.forEach((v, i) => {
        const scale = expanded ? 1 / (tot[i] || 1) : 1;
        const below = stack ? v.slice(0, k).reduce((a, b) => a + b, 0) * scale : 0;
        top.push([xs[i], y(below + v[k] * scale)]);
        base.push([xs[i], y(below)]);
      });
      return { top, base };
    });
    const ticks = Array.from({ length: 5 }, (_, i) => (ymax * i) / 4);
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 72))));
    return { W, H, padL, padT, ih, iw, xs, y, ticks, bands, vals, tot, every };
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
    return s ? areaToneOf(s, k) : AREA_TONES[k % AREA_TONES.length];
  }

  protected lineD(top: Pt[]): string {
    return linePath(top, this.curve());
  }

  protected bandD(top: Pt[], base: Pt[]): string {
    return bandPath(top, base, this.curve());
  }

  protected round(v: number): number {
    return Math.round(v);
  }

  /** Подпись значения серии в подсказке: в режиме 100% — доля, иначе — форматированное число. */
  protected valueLabel(h: number, k: number): string {
    const g = this.geo();
    if (this.expanded()) return `${Math.round(((g.vals[h]?.[k] ?? 0) / (g.tot[h] || 1)) * 100)}%`;
    return this.formatY()(g.vals[h]?.[k] ?? 0);
  }
}
