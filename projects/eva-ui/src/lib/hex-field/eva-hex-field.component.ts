import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { EvaThemeService } from '../theme/eva-theme.service';
import type { EvaTheme } from '../theme/eva-theme';

/** Режим поля: спокойный кластер, зафиксированная пробоина или фронт, расходящийся от зерна. */
export type EvaHexFieldMode = 'operation' | 'breach' | 'spread';

/** Как фронт «spread» набирает охват: именованная кривая или функция времени (0..1) → охват (0..1). */
export type EvaHexFieldCurve = 'linear' | 'exponential' | 'logistic' | 'ease-out' | ((t: number) => number);

/** Всплывающая метка в левом верхнем углу поля. */
export interface EvaHexFieldTag {
  readonly code: string;
  readonly label: string;
}

/** Аварийная плашка в правом верхнем углу поля. */
export interface EvaHexFieldAlarm {
  readonly line?: string;
  readonly word: string;
}

/** Цвета и толщины линий для canvas (canvas не читает CSS). Значения взяты из палитр React-кита. */
interface HexFieldSkin {
  readonly spreadBg: string;
  readonly spreadWire: string;
  readonly bg: readonly [string, string, string];
  readonly wire: readonly [string, string, string, string];
  readonly wireWidth: number;
  readonly wireAlpha: number;
  readonly operation: readonly [string, string, string];
  readonly breach: readonly [string, string, string];
  readonly bloomOperation: readonly [string, number];
  readonly bloomBreach: readonly [string, number];
  readonly rulerWidth: number;
  readonly rulerAlpha: number;
  readonly grille: readonly [number, number];
}

const ORIGINAL_SKIN: HexFieldSkin = {
  spreadBg: '#050506',
  spreadWire: 'rgba(132, 138, 150, 0.5)',
  bg: ['#08051a', '#04080b', '#051408'],
  wire: ['#2f3ac2', '#1f6192', '#1e8e62', '#2ac448'],
  wireWidth: 1.05,
  wireAlpha: 0.72,
  operation: ['rgba(244, 102, 42, 0.94)', 'rgba(186, 58, 30, 0.72)', 'rgba(96, 28, 18, 0.44)'],
  breach: ['rgba(242, 50, 44, 0.95)', 'rgba(164, 30, 26, 0.76)', 'rgba(76, 17, 17, 0.5)'],
  bloomOperation: ['244, 108, 42', 0.22],
  bloomBreach: ['235, 42, 34', 0.24],
  rulerWidth: 1.5,
  rulerAlpha: 0.92,
  grille: [0.2, 0.1],
};

const MODERN_SKIN: HexFieldSkin = {
  spreadBg: '#18181b',
  spreadWire: 'rgba(161, 161, 170, 0.32)',
  bg: ['#18181b', '#18181b', '#18181b'],
  wire: ['#5a69c4', '#4b58a8', '#3f4a8f', '#353f7a'],
  wireWidth: 1,
  wireAlpha: 0.55,
  operation: ['rgba(213, 180, 101, 0.96)', 'rgba(224, 54, 28, 0.78)', 'rgba(126, 31, 16, 0.55)'],
  breach: ['rgba(224, 54, 28, 0.96)', 'rgba(150, 38, 19, 0.82)', 'rgba(84, 24, 12, 0.7)'],
  bloomOperation: ['213, 180, 101', 0.08],
  bloomBreach: ['224, 54, 28', 0.12],
  rulerWidth: 1,
  rulerAlpha: 0.9,
  grille: [0, 0],
};

const MONO_SKIN: HexFieldSkin = {
  spreadBg: '#171717',
  spreadWire: 'rgba(150, 150, 150, 0.4)',
  bg: ['#171717', '#171717', '#171717'],
  wire: ['#6a6a6a', '#5c5c5c', '#505050', '#464646'],
  wireWidth: 1,
  wireAlpha: 0.7,
  operation: ['rgba(240, 240, 240, 0.96)', 'rgba(150, 150, 150, 0.78)', 'rgba(78, 78, 78, 0.6)'],
  breach: ['rgba(255, 255, 255, 0.98)', 'rgba(170, 170, 170, 0.84)', 'rgba(88, 88, 88, 0.7)'],
  bloomOperation: ['255, 255, 255', 0.05],
  bloomBreach: ['255, 255, 255', 0.08],
  rulerWidth: 1,
  rulerAlpha: 0.9,
  grille: [0, 0],
};

/**
 * Тема crimson (фирменная палитра REI) в React-ките не описана: используем оригинальную
 * геометрию и малиновые тона для заливок и свечения.
 */
const CRIMSON_SKIN: HexFieldSkin = {
  ...ORIGINAL_SKIN,
  spreadBg: '#0d0d12',
  spreadWire: 'rgba(225, 29, 72, 0.28)',
  bg: ['#1a0610', '#0d0508', '#0d0d12'],
  wire: ['#e11d48', '#be123c', '#9f1239', '#7f1d1d'],
  operation: ['rgba(244, 63, 94, 0.95)', 'rgba(190, 18, 60, 0.74)', 'rgba(88, 14, 34, 0.46)'],
  breach: ['rgba(244, 63, 94, 0.95)', 'rgba(190, 18, 60, 0.76)', 'rgba(88, 14, 34, 0.5)'],
  bloomOperation: ['244, 63, 94', 0.2],
  bloomBreach: ['225, 29, 72', 0.22],
};

const SKINS: Record<EvaTheme, HexFieldSkin> = {
  crimson: CRIMSON_SKIN,
  original: ORIGINAL_SKIN,
  modern: MODERN_SKIN,
  mono: MONO_SKIN,
};

/** Сглаженный шум по хешированной решётке (для неровного края фронта). */
const hash2 = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const vnoise = (x: number, y: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

const fbm = (x: number, y: number): number =>
  0.55 * vnoise(x, y) + 0.3 * vnoise(x * 2.1 + 7.3, y * 2.1 - 3.1) + 0.15 * vnoise(x * 4.3 - 1.7, y * 4.3 + 5.9);

const CURVES: Record<Exclude<EvaHexFieldCurve, (t: number) => number>, (t: number) => number> = {
  linear: (t) => t,
  // медленный старт, затем фронт уходит вперёд
  exponential: (t) => (Math.pow(2, 6 * t) - 1) / 63,
  // медленно-быстро-медленно: S-кривая, нормированная к 0 и 1
  logistic: (t) => {
    const f = (x: number): number => 1 / (1 + Math.exp(-10 * (x - 0.5)));
    return (f(t) - f(0)) / (f(1) - f(0));
  },
  'ease-out': (t) => 1 - Math.pow(1 - t, 3),
};

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/** Сколько секунд покрытое поле держится перед новым циклом spread. */
const SPREAD_HOLD_S = 1.6;

/** Время жизни ряби от клика, мс. */
const RIPPLE_MS = 1100;

interface Ripple {
  readonly x: number;
  readonly y: number;
  readonly t: number;
}

interface SpreadClock {
  t: number;
  hold: number;
  last: number;
}

/** Контур шестиугольника остроконечной ориентации (pointy-top) в canvas. */
function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const px = cx + r * Math.cos(angle);
    const py = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Поле A.T.: живая гексагональная решётка на canvas с плашкой, метками и предупреждающими полосами.
 * Режимы `operation`, `breach` и `spread`. Без анимации (`prefers-reduced-motion`) рисуется один кадр.
 *
 * ```html
 * <eva-hex-field mode="operation" [intensity]="74" title="SHIELD HOLDING" />
 * ```
 */
@Component({
  selector: 'eva-hex-field',
  template: `
    <div
      #wrap
      class="eu-atf"
      [attr.data-mode]="mode()"
      [attr.data-frame]="frame() ? null : 'none'"
      [attr.data-bands]="bandsAttr()"
    >
      @if (showTop()) {
        <div class="eu-atf-band eu-atf-band-top" [attr.aria-hidden]="nameplate() ? null : 'true'">
          @if (nameplate()) {
            <div class="eu-atf-nameplate">
              <span>{{ nameplate() }}</span>
            </div>
          }
        </div>
      }

      <div
        class="eu-atf-stage"
        (pointermove)="onPointerMove($event)"
        (pointerleave)="onPointerLeave()"
        (click)="onClick($event)"
      >
        <canvas #canvas class="eu-atf-canvas" data-bloom role="img" [attr.aria-label]="resolvedAriaLabel()"></canvas>

        @if (label() && (tags().length > 0 || alarm())) {
          <div class="eu-atf-spread" aria-hidden="true">
            @if (tags().length > 0) {
              <div class="eu-atf-tags">
                @for (t of tags(); track t.code) {
                  <div class="eu-atf-tag">
                    <span class="eu-atf-tag-code">{{ t.code }}</span>
                    <span class="eu-atf-tag-label">{{ t.label }}</span>
                  </div>
                }
              </div>
            }
            @if (alarm(); as a) {
              <div class="eu-atf-alarm">
                @if (a.line) {
                  <span class="eu-atf-alarm-line">{{ a.line }}</span>
                }
                <span class="eu-atf-alarm-word">{{ a.word }}</span>
              </div>
            }
          </div>
        }

        @if (label() && (eyebrow() || hasTitle() || subtitle())) {
          <div class="eu-atf-plate-outer" aria-live="polite">
            <div class="eu-atf-plate-inner">
              @if (eyebrow()) {
                <div class="eu-atf-unit">{{ eyebrow() }}</div>
              }
              @if (hasTitle()) {
                <div class="eu-atf-headline">{{ title() }}</div>
              }
              @if (hasTitle() && subtitle()) {
                <div class="eu-atf-rule" aria-hidden="true"></div>
              }
              @if (subtitle()) {
                <div class="eu-atf-subline">{{ subtitle() }}</div>
              }
            </div>
          </div>
        }
      </div>

      @if (showBot()) {
        <div class="eu-atf-band eu-atf-band-bot" aria-hidden="true"></div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-hex-field' },
})
export class EvaHexFieldComponent {
  /** operation: спокойный «углевой» кластер; breach: зафиксированное малиновое тело; spread: фронт от зерна. */
  readonly mode = input<EvaHexFieldMode>('operation');
  /** Сила поля, 0–100. */
  readonly intensity = input<number>(74);
  /** Показывать плашку, метки и аварийную плашку; `false` убирает все. */
  readonly label = input<boolean>(true);
  /** Маленькая строка над заголовком (подразделение или источник). */
  readonly eyebrow = input<string | null>(null);
  /** Главная строка плашки; `null` убирает её. */
  readonly title = input<string | null>('FIELD ACTIVE');
  /** Строка под линейкой. */
  readonly subtitle = input<string | null>(null);
  /** Текст плашки в центре верхней полосы; без значения полоса пустая. */
  readonly nameplate = input<string | null>(null);
  /** Предупреждающие полосы: обе (`true`), ни одной (`false`) или только одна. */
  readonly bands = input<boolean | 'top' | 'bottom'>(true);
  /** Внешняя линия рамки. */
  readonly frame = input<boolean>(true);
  /** Свечение под указателем и круги по клику. */
  readonly interactive = input<boolean>(true);
  /** Метки в левом верхнем углу. */
  readonly tags = input<readonly EvaHexFieldTag[]>([]);
  /** Аварийная плашка в правом верхнем углу. */
  readonly alarm = input<EvaHexFieldAlarm | null>(null);
  /** Режим spread: секунды, за которые фронт покроет всё поле. */
  readonly spreadDuration = input<number>(8);
  /** Режим spread: как фронт ускоряется. */
  readonly spreadCurve = input<EvaHexFieldCurve>('linear');
  /** Режим spread: после покрытия начать заново от зерна. */
  readonly spreadLoop = input<boolean>(false);
  /** Режим spread: управлять фронтом снаружи, от 0 (зерно) до 1 (покрыто); перекрывает таймер. */
  readonly spreadProgress = input<number | null>(null);
  /** Доступное имя canvas; по умолчанию «Hex field, режим, N%». */
  readonly ariaLabel = input<string | null>(null);

  protected readonly hasTitle = computed(() => !!this.title());
  protected readonly showTop = computed(() => {
    const b = this.bands();
    return b === true || b === 'top';
  });
  protected readonly showBot = computed(() => {
    const b = this.bands();
    return b === true || b === 'bottom';
  });
  protected readonly bandsAttr = computed<string | null>(() => {
    const top = this.showTop();
    const bot = this.showBot();
    if (top && bot) return null;
    if (top) return 'top';
    if (bot) return 'bottom';
    return 'none';
  });
  protected readonly resolvedAriaLabel = computed(
    () => this.ariaLabel() ?? `Hex field, ${this.mode()}, ${Math.round(this.intensity())}%`,
  );

  private readonly themeService = inject(EvaThemeService);
  private readonly skin = computed<HexFieldSkin>(() => SKINS[this.themeService.theme()]);

  private readonly wrapRef = viewChild.required<ElementRef<HTMLDivElement>>('wrap');
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private canvasEl: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private reducedMotion = false;
  private visible = true;
  private raf = 0;
  private cachedW = 320;
  private cachedH = 220;
  private pointer = { x: 0.5, y: 0.45, active: false };
  private ripples: Ripple[] = [];
  private clock: SpreadClock = { t: 0, hold: 0, last: 0 };
  private lastMode: EvaHexFieldMode | null = null;
  private spreadTable: { key: string; sorted: Float32Array } | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => this.init(destroyRef));
    // при смене входов без анимации перерисовываем один кадр
    effect(() => {
      this.mode();
      this.intensity();
      this.spreadProgress();
      this.skin();
      this.interactive();
      untracked(() => {
        if (this.reducedMotion) this.paintOnce();
      });
    });
  }

  /** Указатель над полем: координаты в долях от размера canvas. */
  protected onPointerMove(e: PointerEvent): void {
    if (!this.interactive()) return;
    const canvas = this.canvasEl;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.pointer = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      active: true,
    };
  }

  /** Указатель ушёл с поля. */
  protected onPointerLeave(): void {
    this.pointer.active = false;
  }

  /** Клик добавляет круг ряби. */
  protected onClick(e: MouseEvent): void {
    if (!this.interactive()) return;
    const canvas = this.canvasEl;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.ripples.push({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      t: performance.now(),
    });
  }

  /** Однократная инициализация после первого рендера: canvas, наблюдатели и цикл кадров. */
  private init(destroyRef: DestroyRef): void {
    const canvas = this.canvasRef().nativeElement;
    const wrap = this.wrapRef().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.canvasEl = canvas;
    this.ctx = ctx;
    this.reducedMotion =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.measure(wrap, canvas);

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          this.visible = entries[0]?.isIntersecting ?? true;
          if (this.visible) {
            this.draw(performance.now());
            this.startLoop();
          } else {
            this.stopLoop();
          }
        },
        { threshold: 0.05 },
      );
      io.observe(wrap);
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        this.measure(wrap, canvas);
        this.draw(performance.now());
      });
      ro.observe(wrap);
    }

    const onVisibility = (): void => {
      if (document.hidden) {
        this.stopLoop();
      } else {
        this.draw(performance.now());
        this.startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    this.draw(performance.now());
    this.startLoop();

    destroyRef.onDestroy(() => {
      this.stopLoop();
      document.removeEventListener('visibilitychange', onVisibility);
      io?.disconnect();
      ro?.disconnect();
      this.canvasEl = null;
      this.ctx = null;
    });
  }

  /** Считывает размер обёртки (с нижней границей, как в React-ките). */
  private measure(wrap: HTMLElement, canvas: HTMLCanvasElement): void {
    this.cachedW = Math.max(200, Math.floor(canvas.clientWidth || wrap.clientWidth || 320));
    this.cachedH = Math.max(180, Math.floor(canvas.clientHeight || wrap.clientHeight || 220));
  }

  private paintOnce(): void {
    if (this.ctx) this.draw(performance.now());
  }

  private startLoop(): void {
    if (this.reducedMotion || !this.visible || document.hidden || this.raf) return;
    this.raf = requestAnimationFrame((now) => this.tick(now));
  }

  private stopLoop(): void {
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private tick(now: number): void {
    this.raf = 0;
    if (!this.visible || document.hidden) return;
    this.draw(now);
    if (!this.reducedMotion) {
      this.raf = requestAnimationFrame((next) => this.tick(next));
    }
  }

  /** Полный кадр поля в текущем состоянии входов. */
  private draw(now: number): void {
    const ctx = this.ctx;
    const canvas = this.canvasEl;
    if (!ctx || !canvas) return;
    const w = this.cachedW;
    const h = this.cachedH;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const t = this.reducedMotion ? 0 : now * 0.001;
    const curMode = this.mode();
    const strength = Math.max(0.15, Math.min(1, this.intensity() / 100));
    const skin = this.skin();

    if (curMode === 'spread') {
      if (this.lastMode !== 'spread') this.clock = { t: 0, hold: 0, last: 0 };
      this.lastMode = curMode;
      this.drawSpread(ctx, w, h, t, this.spreadReach(now), skin);
      return;
    }
    this.lastMode = curMode;

    // 1. глубокий фон: кобальт → тёмный тил → тёмная изумрудная пустота
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, skin.bg[0]);
    bgGrad.addColorStop(0.42, skin.bg[1]);
    bgGrad.addColorStop(1, skin.bg[2]);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. гексагональная решётка (около 22 колонок на ширину)
    const cols = Math.max(14, Math.min(24, Math.round(w / 20)));
    const dx = w / cols;
    const r = dx / Math.sqrt(3);
    const dy = r * 1.5;
    const rows = Math.ceil(h / dy) + 2;

    const wireGrad = ctx.createLinearGradient(0, 0, 0, h);
    wireGrad.addColorStop(0, skin.wire[0]);
    wireGrad.addColorStop(0.32, skin.wire[1]);
    wireGrad.addColorStop(0.68, skin.wire[2]);
    wireGrad.addColorStop(1, skin.wire[3]);

    this.ripples = this.ripples.filter((rp) => now - rp.t < RIPPLE_MS);

    for (let row = -1; row <= rows; row++) {
      const y = row * dy + r * 0.4;
      const xOff = row % 2 === 0 ? 0 : dx * 0.5;
      for (let col = -1; col <= cols + 1; col++) {
        const x = col * dx + xOff;
        const nx = x / w;
        const ny = y / h;
        let e = 0;

        if (curMode === 'operation') {
          // плотный центральный оранжевый кластер
          const dist = Math.hypot((nx - 0.5) * 1.05, (ny - 0.43) * 1.05);
          const pulse = 0.012 * Math.sin(t * 2.6 + nx * 6 + ny * 5);
          const radius = 0.08 + strength * 0.065 + pulse;
          e = Math.max(0, 1 - dist / radius);
        } else {
          // асимметричная малиновая пробоина со спутниковым скоплением
          const swayX = 0.018 * Math.sin(t * 1.4);
          const swayY = 0.015 * Math.cos(t * 1.1);
          const d1 = Math.hypot((nx - (0.43 + swayX)) * 1.15, (ny - (0.48 + swayY)) * 0.92);
          const d2 = Math.hypot((nx - (0.37 - swayX * 0.6)) * 1.35, (ny - 0.3) * 1.15);
          const d3 = Math.hypot((nx - (0.55 + swayX * 0.5)) * 1.15, (ny - 0.56) * 1.2);
          const dSat = Math.hypot((nx - 0.77) * 1.25, (ny - 0.73) * 1.25);
          const dScat = Math.hypot((nx - 0.16) * 1.5, (ny - 0.36) * 1.1);
          const warp = 0.032 * Math.sin(nx * 14 + t * 1.8) * Math.cos(ny * 12 - t * 1.3);
          const s = 0.68 + strength * 0.56;
          const eMain = Math.max(
            1 - (d1 + warp) / (0.29 * s),
            1 - (d2 + warp) / (0.22 * s),
            1 - (d3 + warp) / (0.22 * s),
          );
          const eSat = (1 - dSat / (0.125 * s)) * 0.94;
          const eScat = (1 - dScat / (0.12 * s)) * 0.38;
          e = Math.max(0, eMain, eSat, eScat);
        }

        // искажение под указателем
        if (this.pointer.active) {
          const dp = Math.hypot(nx - this.pointer.x, ny - this.pointer.y);
          if (dp < 0.15) {
            e = Math.max(e, (1 - dp / 0.15) * (curMode === 'breach' ? 0.95 : 0.72));
          }
        }

        // кольца ударов от кликов
        for (const rp of this.ripples) {
          const age = (now - rp.t) / RIPPLE_MS;
          const ringR = age * 0.42;
          const dist = Math.hypot(nx - rp.x, ny - rp.y);
          const band = Math.max(0, 1 - Math.abs(dist - ringR) / 0.065) * (1 - age);
          e = Math.max(e, band * 0.92);
        }

        if (e > 0.08) {
          hexPath(ctx, x, y, r * 0.92);
          if (curMode === 'operation') {
            ctx.fillStyle = e > 0.68 ? skin.operation[0] : e > 0.36 ? skin.operation[1] : skin.operation[2];
          } else {
            ctx.fillStyle = e > 0.52 ? skin.breach[0] : e > 0.28 ? skin.breach[1] : skin.breach[2];
          }
          ctx.fill();
        }
      }
    }

    // 3. аддитивное свечение над центром
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bloom =
      curMode === 'operation'
        ? { cx: w * 0.5, cy: h * 0.43, r0: 4, r1: w * 0.24, c: skin.bloomOperation }
        : { cx: w * 0.44, cy: h * 0.49, r0: 8, r1: w * 0.38, c: skin.bloomBreach };
    const g = ctx.createRadialGradient(bloom.cx, bloom.cy, bloom.r0, bloom.cx, bloom.cy, bloom.r1);
    g.addColorStop(0, `rgba(${bloom.c[0]}, ${bloom.c[1]})`);
    g.addColorStop(1, `rgba(${bloom.c[0]}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 4. тонкая сетка поверх заливок
    ctx.strokeStyle = wireGrad;
    ctx.lineWidth = skin.wireWidth;
    ctx.globalAlpha = skin.wireAlpha;
    ctx.beginPath();
    for (let row = -1; row <= rows; row++) {
      const y = row * dy + r * 0.4;
      const xOff = row % 2 === 0 ? 0 : dx * 0.5;
      for (let col = -1; col <= cols + 1; col++) {
        const x = col * dx + xOff;
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 2;
          const px = x + r * Math.cos(a);
          const py = y + r * Math.sin(a);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();

    // 5. левая и правая калиброванные линейки (отступ 2.6%)
    const leftX = Math.round(w * 0.026) + 0.5;
    const rightX = Math.round(w * 0.974) - 0.5;
    ctx.globalAlpha = skin.rulerAlpha;
    ctx.lineWidth = skin.rulerWidth;
    ctx.beginPath();
    ctx.moveTo(leftX, 0);
    ctx.lineTo(leftX, h);
    ctx.moveTo(rightX, 0);
    ctx.lineTo(rightX, h);
    let idx = 0;
    for (let y = 6; y < h - 4; y += 9) {
      const len = idx % 5 === 0 ? 9 : 4.5;
      ctx.moveTo(leftX, y);
      ctx.lineTo(leftX + len, y);
      ctx.moveTo(rightX, y);
      ctx.lineTo(rightX - len, y);
      idx++;
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 6. решётка и строчная модуляция кинескопа
    ctx.fillStyle = `rgba(0, 0, 0, ${skin.grille[0]})`;
    for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
    ctx.fillStyle = `rgba(0, 0, 0, ${skin.grille[1]})`;
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  }

  /** Доля покрытия для spread: из `spreadProgress` или из часов (с петлёй, если она включена). */
  private spreadReach(now: number): number {
    const progress = this.spreadProgress();
    if (progress !== null) return clamp01(progress);
    if (this.reducedMotion) return 1;
    const clock = this.clock;
    const dt = clock.last ? Math.min(0.1, (now - clock.last) * 0.001) : 0;
    clock.last = now;
    if (clock.t < 1) {
      clock.t = Math.min(1, clock.t + dt / Math.max(0.1, this.spreadDuration()));
    } else if (this.spreadLoop()) {
      clock.hold += dt;
      if (clock.hold >= SPREAD_HOLD_S) {
        clock.t = 0;
        clock.hold = 0;
      }
    }
    const curve = this.spreadCurve();
    const fn = typeof curve === 'function' ? curve : CURVES[curve] ?? CURVES.linear;
    return clamp01(fn(clock.t));
  }

  /** Режим spread: тусклая сетка и фронт, который только растёт. */
  private drawSpread(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    age: number,
    reach01: number,
    skin: HexFieldSkin,
  ): void {
    ctx.fillStyle = skin.spreadBg;
    ctx.fillRect(0, 0, w, h);
    const cols = Math.max(26, Math.min(64, Math.round(w / 10)));
    const dx = w / cols;
    const r = dx / Math.sqrt(3);
    const dy = r * 1.5;
    const rows = Math.ceil(h / dy) + 2;
    const seedX = 0.62;
    const seedY = 0.34;

    // пороги покрытия отсортированы: reach01 напрямую задаёт долю покрытых клеток
    const key = `${w}x${h}`;
    if (!this.spreadTable || this.spreadTable.key !== key) {
      const th: number[] = [];
      for (let row = 0; row * dy <= h; row++) {
        const xOff = row % 2 === 0 ? 0 : dx * 0.5;
        for (let col = 0; col * dx + xOff <= w; col++) {
          const nx = (col * dx + xOff) / w;
          const ny = (row * dy) / h;
          th.push(Math.hypot((nx - seedX) * 1.2, (ny - seedY) * 0.9) * 1.35 - (fbm(nx * 5, ny * 4) - 0.5) * 0.9);
        }
      }
      this.spreadTable = { key, sorted: Float32Array.from(th).sort() };
    }
    const sorted = this.spreadTable.sorted;
    const cover = 0.006 + 0.994 * reach01;
    const reach =
      sorted[Math.min(sorted.length - 1, Math.floor(cover * (sorted.length - 1)))] + 1e-4 + 0.3 * Math.pow(reach01, 4);

    ctx.lineWidth = 1;
    for (let row = -1; row <= rows; row++) {
      const y = row * dy;
      const xOff = row % 2 === 0 ? 0 : dx * 0.5;
      for (let col = -1; col <= cols + 1; col++) {
        const x = col * dx + xOff;
        const nx = x / w;
        const ny = y / h;
        const dist = Math.hypot((nx - seedX) * 1.2, (ny - seedY) * 0.9);
        const n = fbm(nx * 5, ny * 4);
        const e = reach - dist * 1.35 + (n - 0.5) * 0.9;
        if (e > 0) {
          hexPath(ctx, x, y, r * 0.9);
          // клетки мерцают каждая по своему хешу, чтобы поле не моргало целиком
          const k = hash2(col + 99, row + 7);
          const boil = Math.floor(age * 9 + k * 5) % 7 === 0;
          ctx.fillStyle = e > 0.22 && !boil ? skin.breach[0] : e > 0.08 ? skin.breach[1] : skin.breach[2];
          ctx.fill();
        }
      }
    }

    // сетка поверх
    ctx.strokeStyle = skin.spreadWire;
    ctx.beginPath();
    for (let row = -1; row <= rows; row++) {
      const y = row * dy;
      const xOff = row % 2 === 0 ? 0 : dx * 0.5;
      for (let col = -1; col <= cols + 1; col++) {
        const x = col * dx + xOff;
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 2;
          const px = x + r * Math.cos(a);
          const py = y + r * Math.sin(a);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(0, 0, 0, ${skin.grille[1]})`;
    for (let yy = 0; yy < h; yy += 3) ctx.fillRect(0, yy, w, 1);
  }
}
