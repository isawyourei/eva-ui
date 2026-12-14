import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import type { EvaTheme } from '../theme/eva-theme';
import { EvaThemeService } from '../theme/eva-theme.service';

/** Тон трубки для легенды: сигнал, смещение, носитель или эталон. */
export type EvaWaveformTone = 'signal' | 'offset' | 'carrier' | 'reference';

/**
 * Переопределения цветов. Каждое также читается из CSS-переменной корня (в скобках),
 * поэтому таблицу стилей можно менять без входов. Приоритет: вход, затем переменная, затем скин темы.
 */
export interface EvaWaveformColors {
  /** Заливка холста или `transparent` (`--wf-bg`). */
  background?: string;
  /** Перекрестия сетки (`--wf-grid`). */
  grid?: string;
  /** Тусклая трубка-носитель за сигналом (`--wf-back`). */
  carrier?: string;
  /** Трубка сигнала: один цвет или три полосы спереди назад (`--wf-main-1/2/3`). */
  signal?: string | [string, string, string];
  /** Трубка смещения: в допуске и вне его (`--wf-offset`, `--wf-offset-alert`). */
  offset?: string | [string, string];
  /** Трубка эталона при `reference` (`--wf-ref-1/2`). */
  reference?: string | [string, string];
  /** Верхняя и нижняя направляющие (`--wf-rail`). */
  rail?: string;
  /** Засечки и подписи делений (`--wf-scale`). */
  scale?: string;
}

/** Пункт легенды под графиком. */
export interface EvaWaveformLegendItem {
  label: string;
  /** Из какой трубки брать цвет квадрата; по умолчанию `signal`. */
  tone?: EvaWaveformTone;
  /** Явный цвет квадрата, перекрывает `tone`. */
  color?: string;
}

/** Ось: диапазон, шаг и формат подписи. */
export interface EvaWaveformTicks {
  /** По умолчанию -5. */
  min?: number;
  /** По умолчанию 5. */
  max?: number;
  /** По умолчанию 1. */
  step?: number;
  /** По умолчанию знаковые целые: «-5», «0», «+5». */
  format?: (n: number) => string;
}

/** Блок значения в шапке. */
export interface EvaWaveformReadout {
  label?: string;
  /** По умолчанию знаковая `phase`. */
  value?: string;
  unit?: string;
}

/** Набор цветов и шрифтов одной темы. */
interface EvaWaveformSkin {
  bg: string;
  cross: string;
  crossWidth: number;
  back: string;
  main: readonly [string, string, string];
  dummy: readonly [string, string];
  trim: readonly [string, string];
  strand: number;
  rail: string;
  railHeight: number;
  scale: string;
  font: string;
}

/** Скины трёх тем графика; `crimson` и `original` используют «original». */
const SKINS: Record<'original' | 'modern' | 'mono', EvaWaveformSkin> = {
  original: {
    bg: '#060405',
    cross: 'rgba(244, 232, 220, 0.72)',
    crossWidth: 1.2,
    back: 'rgba(175, 22, 16, 0.42)',
    main: ['rgba(72, 124, 255, 0.9)', 'rgba(216, 78, 180, 0.9)', 'rgba(248, 96, 36, 0.92)'],
    dummy: ['rgba(94, 227, 155, 0.92)', 'rgba(50, 232, 216, 0.85)'],
    trim: ['rgba(240, 110, 52, 0.65)', 'rgba(227, 28, 24, 0.92)'],
    strand: 1,
    rail: '#f4e8dc',
    railHeight: 3,
    scale: '#f4e8dc',
    font: '700 11px "Barlow Condensed", sans-serif',
  },
  modern: {
    bg: 'transparent',
    cross: 'rgba(159, 159, 169, 0.5)',
    crossWidth: 1,
    back: 'rgba(126, 31, 16, 0.5)',
    main: ['rgba(90, 105, 196, 0.85)', 'rgba(232, 68, 31, 0.8)', 'rgba(213, 180, 101, 0.9)'],
    dummy: ['rgba(158, 156, 150, 0.85)', 'rgba(216, 212, 204, 0.8)'],
    trim: ['rgba(130, 107, 58, 0.8)', 'rgba(224, 54, 28, 0.95)'],
    strand: 0.6,
    rail: '#8c2810',
    railHeight: 1,
    scale: '#9f9fa9',
    font: '500 9px {wide}, sans-serif',
  },
  mono: {
    bg: 'transparent',
    cross: 'rgba(156, 156, 156, 0.5)',
    crossWidth: 1,
    back: 'rgba(70, 70, 70, 0.6)',
    main: ['rgba(110, 110, 110, 0.9)', 'rgba(170, 170, 170, 0.85)', 'rgba(240, 240, 240, 0.92)'],
    dummy: ['rgba(140, 140, 140, 0.85)', 'rgba(220, 220, 220, 0.8)'],
    trim: ['rgba(138, 138, 138, 0.8)', 'rgba(255, 255, 255, 0.95)'],
    strand: 0.6,
    rail: '#6a6a6a',
    railHeight: 1,
    scale: '#9c9c9c',
    font: '500 9px {wide}, sans-serif',
  },
};

/** Скин, вычисленный из CSS-переменных и запасных значений. */
interface EvaWaveformResolved {
  bg: string;
  cross: string;
  crossWidth: number;
  back: string;
  strand: number;
  rail: string;
  railHeight: number;
  scale: string;
  font: string;
  signal: [string, string, string];
  ref: [string, string];
  offset: [string, string];
}

/** Параметры одного кадра отрисовки, снятые с входов. */
interface EvaWaveformPaint {
  phase: number;
  tolerance: number;
  reference: boolean;
  amplitude: number;
  cycles: number;
  axis: boolean;
  grid: boolean;
  rails: boolean;
  tickMin: number;
  tickMax: number;
  tickStep: number;
  tickFormat: (n: number) => string;
}

/** Знаковое целое: «+12», «-5», «0». */
const signedInt = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

/** Скин темы; `crimson` использует набор `original`. */
function skinFor(theme: EvaTheme): EvaWaveformSkin {
  if (theme === 'modern') return SKINS.modern;
  if (theme === 'mono') return SKINS.mono;
  return SKINS.original;
}

/** Пара значений: одно значение повторяется для обеих полос. */
function pairOf(v: string | [string, string] | undefined): [string?, string?] {
  return v === undefined ? [] : typeof v === 'string' ? [v, v] : v;
}

/** Тройка значений: одно значение повторяется для трёх полос. */
function tripleOf(v: string | [string, string, string] | undefined): [string?, string?, string?] {
  return v === undefined ? [] : typeof v === 'string' ? [v, v, v] : v;
}

/** Цвета-входы становятся CSS-переменными корня, поэтому перекрывают таблицу стилей. */
function colorVars(c: EvaWaveformColors | null): Record<string, string> {
  if (!c) return {};
  const out: Record<string, string | undefined> = {
    '--wf-bg': c.background,
    '--wf-grid': c.grid,
    '--wf-back': c.carrier,
    '--wf-rail': c.rail,
    '--wf-scale': c.scale,
  };
  const [m1, m2, m3] = tripleOf(c.signal);
  const [o1, o2] = pairOf(c.offset);
  const [r1, r2] = pairOf(c.reference);
  Object.assign(out, {
    '--wf-main-1': m1,
    '--wf-main-2': m2,
    '--wf-main-3': m3,
    '--wf-offset': o1,
    '--wf-offset-alert': o2,
    '--wf-ref-1': r1,
    '--wf-ref-2': r2,
  });
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, string] => !!e[1]));
}

/** Читает CSS-переменные корня; пустые заменяются запасными значениями скина. */
function resolveSkin(el: HTMLElement, skin: EvaWaveformSkin): EvaWaveformResolved {
  const cs = getComputedStyle(el);
  const v = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
  const wide = cs.getPropertyValue('--eva-wide').trim() || 'sans-serif';
  return {
    crossWidth: skin.crossWidth,
    strand: skin.strand,
    railHeight: skin.railHeight,
    bg: v('--wf-bg', skin.bg),
    cross: v('--wf-grid', skin.cross),
    back: v('--wf-back', skin.back),
    signal: [v('--wf-main-1', skin.main[0]), v('--wf-main-2', skin.main[1]), v('--wf-main-3', skin.main[2])],
    ref: [v('--wf-ref-1', skin.dummy[0]), v('--wf-ref-2', skin.dummy[1])],
    offset: [v('--wf-offset', skin.trim[0]), v('--wf-offset-alert', skin.trim[1])],
    rail: v('--wf-rail', skin.rail),
    scale: v('--wf-scale', skin.scale),
    font: v('--wf-font', skin.font).replace('{wide}', wide),
  };
}

/** CSS-выражение цвета квадрата легенды с запасным цветом темы. */
function toneSwatch(tone: EvaWaveformTone, skin: EvaWaveformSkin, alert: boolean): string {
  switch (tone) {
    case 'offset':
      return alert ? `var(--wf-offset-alert, ${skin.trim[1]})` : `var(--wf-offset, ${skin.trim[0]})`;
    case 'carrier':
      return `var(--wf-back, ${skin.back})`;
    case 'reference':
      return `var(--wf-ref-1, ${skin.dummy[0]})`;
    default:
      return `var(--wf-main-2, ${skin.main[1]})`;
  }
}

/**
 * Живая двухфазная осциллограмма на canvas. Без текстовых входов это голый график
 * (заполняет родителя); заголовок, подзаголовок, значение и легенда добавляют части оформления.
 * Анимация приостанавливается вне экрана, в скрытой вкладке и при `prefers-reduced-motion`.
 * `<eva-waveform [phase]="8" [tolerance]="22" title="Фаза" />`.
 */
@Component({
  selector: 'eva-waveform',
  template: `
    <div
      #root
      class="eu-wf"
      [attr.data-chrome]="chrome() ? '' : null"
      [attr.data-alert]="alert() ? '' : null"
      [style]="colorVars()"
    >
      @if (showHeader()) {
        <div class="eu-wf-head">
          @if (title() || subtitle()) {
            <div class="eu-wf-titles">
              @if (title()) {
                <div class="eu-wf-title">{{ title() }}</div>
              }
              @if (subtitle()) {
                <div class="eu-wf-sub">{{ subtitle() }}</div>
              }
            </div>
          }
          @if (readoutBox(); as r) {
            <div class="eu-wf-readout" aria-live="polite">
              @if (r.label) {
                <span class="eu-wf-readout-lbl">{{ r.label }}</span>
              }
              <span class="eu-wf-readout-val">{{ r.value }}@if (r.unit) {<small>{{ r.unit }}</small>}</span>
            </div>
          }
        </div>
      }
      <div #plot class="eu-wf-plot" [style.height]="heightCss()" [style.flex]="heightCss() ? 'none' : null">
        <canvas #canvas class="eu-wf-canvas" data-bloom role="img" [attr.aria-label]="label()"></canvas>
      </div>
      @if (legendItems().length > 0) {
        <div class="eu-wf-legend">
          @for (item of legendItems(); track $index) {
            <span><i [style.background]="item.color" aria-hidden="true"></i>{{ item.label }}</span>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-waveform', style: 'display: block' },
})
export class EvaWaveformComponent {
  /** Разнос трубки смещения от сигнала, от -50 до +50; по умолчанию 12. */
  readonly phase = input<number>(12);
  /** |phase| выше этого значения красит трубку смещения в цвет тревоги; по умолчанию 22. */
  readonly tolerance = input<number>(22);
  /** Заменить сигнал и смещение одной неподвижной трубкой эталона; по умолчанию false. */
  readonly reference = input<boolean>(false);
  /** Высота волны как доля графика, от 0 до 0.5; по умолчанию 0.36. */
  readonly amplitude = input<number>(0.36);
  /** Множитель скорости анимации; 0 замораживает волну; по умолчанию 1. */
  readonly speed = input<number>(1);
  /** Число периодов волны по ширине; по умолчанию 1.25. */
  readonly cycles = input<number>(1.25);
  /** Остановить анимацию (последний кадр остаётся); по умолчанию false. */
  readonly paused = input<boolean>(false);
  /** Засечки и числа внизу; по умолчанию true. */
  readonly axis = input<boolean>(true);
  /** Диапазон, шаг и формат подписей оси. */
  readonly ticks = input<EvaWaveformTicks | null>(null);
  /** Перекрестия сетки над графиком; по умолчанию true. */
  readonly grid = input<boolean>(true);
  /** Верхняя и нижняя направляющие; по умолчанию true. */
  readonly rails = input<boolean>(true);
  /** Заголовок; пусто — не выводить. */
  readonly title = input<string>('');
  /** Подзаголовок; пусто — не выводить. */
  readonly subtitle = input<string>('');
  /** Блок значения в шапке; `true` показывает знаковую фазу. */
  readonly readout = input<boolean | EvaWaveformReadout>(false);
  /** Пункты под графиком; `true` перечисляет видимые трубки; по умолчанию нет. */
  readonly legend = input<boolean | EvaWaveformLegendItem[]>(false);
  /** `false` убирает заголовок и значение даже при наличии текста; по умолчанию true. */
  readonly header = input<boolean>(true);
  /** Переопределения цветов. */
  readonly colors = input<EvaWaveformColors | null>(null);
  /** Высота графика, когда родитель с произвольной высотой; число — px. */
  readonly height = input<number | string | null>(null);
  /** Доступное имя холста; по умолчанию выводится из заголовка. */
  readonly ariaLabel = input<string>('');

  private readonly rootRef = viewChild.required<ElementRef<HTMLDivElement>>('root');
  private readonly plotRef = viewChild.required<ElementRef<HTMLDivElement>>('plot');
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly themeService = inject(EvaThemeService);
  private readonly destroyRef = inject(DestroyRef);

  /** Состояние отрисовки: контекст и размеры появляются после первого рендера в браузере. */
  private ctx: CanvasRenderingContext2D | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private box: HTMLDivElement | null = null;
  private root: HTMLElement | null = null;
  private w = 600;
  private h = 240;
  private dpr = 1;
  private res: EvaWaveformResolved | null = null;
  private styledAt = 0;
  private inView = true;
  private visible = true;
  private reduced = false;
  private raf = 0;
  private elapsed = 0;
  private last = 0;

  protected readonly alert = computed<boolean>(() => !this.reference() && Math.abs(this.phase()) > this.tolerance());

  protected readonly readoutBox = computed<{ label: string; value: string; unit: string } | null>(() => {
    const r = this.readout();
    if (r === false) return null;
    if (r === true) return { label: 'PHASE', value: signedInt(this.phase()), unit: '' };
    return { label: r.label ?? '', value: r.value ?? signedInt(this.phase()), unit: r.unit ?? '' };
  });

  protected readonly showHeader = computed<boolean>(
    () => this.header() && (!!this.title() || !!this.subtitle() || this.readoutBox() !== null),
  );

  /** Пункты легенды с готовым цветом квадрата. */
  protected readonly legendItems = computed<{ label: string; color: string }[]>(() => {
    const legend = this.legend();
    const alert = this.alert();
    const skin = skinFor(this.themeService.theme());
    let items: EvaWaveformLegendItem[];
    if (legend === true) {
      items = this.reference()
        ? [
            { label: 'REFERENCE', tone: 'reference' },
            { label: 'CARRIER', tone: 'carrier' },
          ]
        : [
            { label: 'SIGNAL', tone: 'signal' },
            { label: 'OFFSET', tone: 'offset' },
            { label: 'CARRIER', tone: 'carrier' },
          ];
    } else {
      items = Array.isArray(legend) ? legend : [];
    }
    return items.map((item) => ({
      label: item.label,
      color: item.color ?? toneSwatch(item.tone ?? 'signal', skin, alert),
    }));
  });

  protected readonly chrome = computed<boolean>(() => this.showHeader() || this.legendItems().length > 0);

  protected readonly colorVars = computed<Record<string, string>>(() => colorVars(this.colors()));

  protected readonly heightCss = computed<string | null>(() => {
    const h = this.height();
    if (h === null) return null;
    return typeof h === 'number' ? `${h}px` : h;
  });

  protected readonly label = computed<string>(() => {
    const explicit = this.ariaLabel();
    if (explicit) return explicit;
    const t = this.title();
    return t ? `${t}: live waveform` : 'Live dual-phase waveform';
  });

  constructor() {
    // любой визуальный вход перерисовывает неподвижный кадр или перезапускает цикл
    effect(() => {
      this.phase();
      this.tolerance();
      this.reference();
      this.amplitude();
      this.speed();
      this.cycles();
      this.paused();
      this.axis();
      this.grid();
      this.rails();
      this.ticks();
      this.colors();
      this.themeService.theme();
      untracked(() => this.kick());
    });
    afterNextRender(() => this.setup());
  }

  /** Подключает canvas, наблюдатели размера, видимости и предпочтения движения. */
  private setup(): void {
    const canvas = this.canvasRef().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.canvas = canvas;
    this.ctx = ctx;
    this.box = this.plotRef().nativeElement;
    this.root = this.rootRef().nativeElement;
    this.visible = !document.hidden;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced = mq.matches;
    const onMq = (e: MediaQueryListEvent): void => {
      this.reduced = e.matches;
      this.stop();
      this.start();
    };
    mq.addEventListener('change', onMq);

    const ro = new ResizeObserver(() => this.sync());
    ro.observe(this.box);

    const io = new IntersectionObserver(
      (entries) => {
        this.inView = entries[0]?.isIntersecting ?? true;
        if (this.inView) this.start();
        else this.stop();
      },
      { threshold: 0.02 },
    );
    io.observe(this.box);

    const onVis = (): void => {
      this.visible = !document.hidden;
      if (this.visible) this.start();
      else this.stop();
    };
    document.addEventListener('visibilitychange', onVis);

    this.destroyRef.onDestroy(() => {
      this.stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      mq.removeEventListener('change', onMq);
      this.ctx = null;
    });

    this.sync();
    this.start();
  }

  /** Подгоняет буфер canvas под размер коробки и устройство пикселей (не больше 2x). */
  private sync(): void {
    if (!this.box || !this.canvas) return;
    this.w = Math.max(80, this.box.clientWidth);
    this.h = Math.max(60, this.box.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    if (this.inView && this.visible) this.paint(this.elapsed);
  }

  /** Вход изменился: пересчитать скин и, если цикл стоит, нарисовать неподвижный кадр. */
  private kick(): void {
    if (!this.ctx) return;
    this.restyle();
    if (!this.raf) this.start();
  }

  /** Перечитывает CSS-переменные; вызывается не чаще раза в секунду. */
  private restyle(): void {
    if (!this.root) return;
    this.res = resolveSkin(this.root, skinFor(this.themeService.theme()));
    this.styledAt = performance.now();
  }

  /** Значения входов для одного кадра. */
  private snapshot(): EvaWaveformPaint {
    const t = this.ticks();
    return {
      phase: this.phase(),
      tolerance: this.tolerance(),
      reference: this.reference(),
      amplitude: this.amplitude(),
      cycles: this.cycles(),
      axis: this.axis(),
      grid: this.grid(),
      rails: this.rails(),
      tickMin: t?.min ?? -5,
      tickMax: t?.max ?? 5,
      tickStep: t?.step ?? 1,
      tickFormat: t?.format ?? signedInt,
    };
  }

  /** Рисует один кадр волны в момент `t` (секунды). */
  private paint(t: number): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;
    // CSS-переменные могут меняться из таблицы стилей: перечитываем примерно раз в секунду
    if (!this.res || performance.now() - this.styledAt > 1000) this.restyle();
    const s = this.res;
    if (!s) return;
    const p = this.snapshot();
    const w = this.w;
    const h = this.h;
    const dpr = this.dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (s.bg !== 'transparent') {
      ctx.fillStyle = s.bg;
      ctx.fillRect(0, 0, w, h);
    }

    const topY = p.rails ? 24 : 12;
    const botY = h - (p.axis ? 30 : p.rails ? 14 : 12);
    const midY = (topY + botY) * 0.5;
    const amp = (botY - topY) * Math.max(0, Math.min(0.5, p.amplitude));
    const drift = p.reference ? 0 : (p.phase / 50) * 1.15;
    const span = Math.PI * 2 * p.cycles;

    if (p.grid) {
      ctx.strokeStyle = s.cross;
      ctx.lineWidth = s.crossWidth;
      for (let c = 1; c <= 4; c++) {
        const cx = (w * c) / 5;
        for (const cy of [topY + 20, midY, botY - 20]) {
          ctx.beginPath();
          ctx.moveTo(cx - 6, cy);
          ctx.lineTo(cx + 6, cy);
          ctx.moveTo(cx, cy - 6);
          ctx.lineTo(cx, cy + 6);
          ctx.stroke();
        }
      }
    }

    /** Трубка: несколько прядей по синусоиде; `rings` — эллипсы-кольца поперёк. */
    const tube = (
      off: number,
      colorFn: (f: number) => string,
      lw: number,
      strands: number,
      rings: number,
    ): void => {
      const steps = 96;
      for (let k = 0; k < strands; k++) {
        const f = k / Math.max(1, strands - 1);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const y = midY + Math.sin(u * span - t * 1.55 + off + f * 1.25) * amp;
          if (i === 0) ctx.moveTo(u * w, y);
          else ctx.lineTo(u * w, y);
        }
        ctx.strokeStyle = colorFn(f);
        ctx.lineWidth = lw * s.strand;
        ctx.stroke();
      }
      if (rings > 0) {
        ctx.lineWidth = 1;
        for (let i = 0; i <= steps; i += rings) {
          const u = i / steps;
          const th0 = u * span - t * 1.55 + off;
          const y0 = midY + Math.sin(th0) * amp;
          const y1 = midY + Math.sin(th0 + 1.25) * amp;
          ctx.strokeStyle = colorFn(0.5);
          ctx.beginPath();
          ctx.ellipse(u * w, (y0 + y1) * 0.5, 6, Math.max(3, Math.abs(y1 - y0) * 0.5), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    tube(1.9 + drift * 0.7, () => s.back, 1.6, 5, 0);
    if (p.reference) {
      tube(0, (f) => (f < 0.5 ? s.ref[0] : s.ref[1]), 1.5, 10, 6);
    } else {
      tube(0, (f) => (f < 0.35 ? s.signal[0] : f < 0.7 ? s.signal[1] : s.signal[2]), 1.5, 11, 5);
      tube(drift + 0.35, () => (Math.abs(p.phase) > p.tolerance ? s.offset[1] : s.offset[0]), 1.3, 6, 0);
    }

    if (p.rails) {
      ctx.fillStyle = s.rail;
      ctx.fillRect(0, topY - 2, w, s.railHeight);
      ctx.fillRect(0, botY - 1, w, s.railHeight);
    }

    if (p.axis && p.tickStep > 0 && p.tickMax > p.tickMin) {
      ctx.fillStyle = s.scale;
      ctx.strokeStyle = s.scale;
      ctx.font = s.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const count = Math.min(200, Math.floor((p.tickMax - p.tickMin) / p.tickStep + 1e-9));
      for (let k = 0; k <= count; k++) {
        const n = +(p.tickMin + k * p.tickStep).toFixed(6);
        const rx = w * (0.06 + ((n - p.tickMin) / (p.tickMax - p.tickMin)) * 0.88);
        const zero = n === 0;
        ctx.lineWidth = zero ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(rx, botY + 2);
        ctx.lineTo(rx, botY + (zero ? 10 : 6));
        ctx.stroke();
        ctx.fillText(p.tickFormat(n), rx, botY + 11);
      }
    }
    ctx.restore();
  }

  /** Анимация идёт, если не выключена, не на паузе и не заморожена скоростью 0. */
  private moving(): boolean {
    return !this.reduced && !this.paused() && this.speed() !== 0;
  }

  /** Запускает цикл, если видно; иначе рисует один неподвижный кадр. */
  private start(): void {
    if (!this.inView || !this.visible || !this.ctx) return;
    this.last = 0;
    if (!this.moving()) this.paint(this.elapsed);
    else if (!this.raf) this.raf = requestAnimationFrame((now) => this.tick(now));
  }

  /** Один шаг анимации; dt ограничен 80 мс, чтобы после паузы не было рывка. */
  private tick(now: number): void {
    this.raf = 0;
    if (!this.inView || !this.visible) return;
    const dt = this.last === 0 ? 0.016 : Math.min(0.08, (now - this.last) / 1000);
    this.last = now;
    if (this.moving()) this.elapsed += dt * this.speed();
    this.paint(this.elapsed);
    if (this.moving()) this.raf = requestAnimationFrame((n) => this.tick(n));
  }

  /** Останавливает цикл и отменяет запланированный кадр. */
  private stop(): void {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }
}
