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
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  EvaTopoMarker,
  EvaTopoSpike,
  EvaTopoZone,
  TopoRgb,
  TopoSurface,
  TopoTone,
  topoBandIndex,
  topoMarkerPoint,
  topoMixColor,
  topoParseColor,
  topoResolveSurface,
  topoRgba,
  topoSampleAt,
  topoSpikeRadius,
  topoZonePolygon,
  TopoResolvedSurface,
} from './topo-map-model';
import { EvaSfxService } from '../sfx/eva-sfx.service';

/** Шаг квантования пульса выбранного маркера, мс. */
const PULSE_STEP_MS = 140;
/** Медиа-запрос, при котором пульс не идёт. */
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
/** Запасные цвета, если токены темы не заданы. */
const FALLBACK = {
  bg: [4, 6, 5] as TopoRgb,
  ink: [244, 232, 220] as TopoRgb,
  accent: [240, 135, 36] as TopoRgb,
  red: [240, 46, 34] as TopoRgb,
  blue: [76, 150, 255] as TopoRgb,
  yellow: [245, 200, 46] as TopoRgb,
  mint: [79, 245, 136] as TopoRgb,
};

/** Цвета темы, уже разобранные в RGB. */
interface TopoTokens {
  bg: TopoRgb;
  ink: TopoRgb;
  accent: TopoRgb;
  red: TopoRgb;
  blue: TopoRgb;
  yellow: TopoRgb;
  mint: TopoRgb;
}

/** Геометрия последнего кадра: для попадания указателя в маркеры. */
interface TopoGeom {
  ox: number;
  oy: number;
  side: number;
  /** экранные точки маркеров, по id */
  markers: { id: string; px: number; py: number }[];
}

/** Всё, что нужно для кадра; собирается одним computed. */
interface TopoScene {
  resolved: TopoResolvedSurface;
  markers: EvaTopoMarker[];
  zones: EvaTopoZone[];
  spikes: EvaTopoSpike[];
  levels: number;
  step: number | undefined;
  waterLevel: number | undefined;
  frame: boolean;
  showLabels: boolean;
  showMarkers: boolean;
  showZones: boolean;
  selected: string | null;
  pulse: number;
  unit: string;
}

/**
 * Карта рельефа в 2D: контурные полосы по сетке высот, зоны, пики и маркеры.
 * Вид сверху, без WebGL. Север сверху; `x`/`z` маркеров и зон в [-1..1].
 *
 * ```html
 * <eva-topo-map [surface]="grid" [markers]="pins" [zones]="zones" [(selectedMarkerId)]="pick" />
 * ```
 *
 * Рисуется canvas: высоты разбиваются на полосы, границы полос — линии.
 * Пульс выбранного маркера — ступенчатый, через rAF, только на экране, в
 * видимой вкладке и без `prefers-reduced-motion`; всё снимается в `DestroyRef`.
 */
@Component({
  selector: 'eva-topo-map',
  template: `
    <div class="eu-tm" [attr.data-interactive]="interactive() ? '' : null">
      @if (heading() || subtitle()) {
        <div class="eu-tm-head">
          <div class="eu-tm-title-wrap">
            <div class="eu-tm-title-stack">
              @if (heading()) {
                <div class="eu-tm-title">{{ heading() }}</div>
              }
              @if (subtitle()) {
                <div class="eu-tm-sub">{{ subtitle() }}</div>
              }
            </div>
          </div>
        </div>
      }
      <div class="eu-tm-stage" [style.height]="heightCss()">
        <canvas
          #canvas
          class="eu-tm-canvas"
          role="img"
          [attr.aria-label]="ariaLabel() || 'Topographic map'"
          style="display: block; width: 100%; height: 100%"
          (pointermove)="onMove($event)"
          (pointerleave)="hovered.set(null)"
          (click)="onClick($event)"
        ></canvas>
      </div>
      @if (caption(); as c) {
        <div class="eu-tm-sub" aria-live="polite">{{ c }}</div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-topo-map' },
})
export class EvaTopoMapComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sfx = inject(EvaSfxService);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  /** Источник рельефа: сетка, матрица, функция или `'flat'`. */
  readonly surface = input.required<TopoSurface>();
  /** Сторона сетки расчёта, по умолчанию 96 (24..256). */
  readonly resolution = input(96);
  /** Число полос изолиний, по умолчанию 22. */
  readonly contourLevels = input(22);
  /** Физический шаг изолиний; перекрывает `contourLevels`. */
  readonly step = input<number | undefined>(undefined);
  /** Единица высоты для подписей. */
  readonly unit = input('M');
  /** Порог воды: ниже — чёрная зона с контуром берега. */
  readonly waterLevel = input<number | undefined>(undefined);
  /** Маркеры с нормированными координатами. */
  readonly markers = input<EvaTopoMarker[]>([]);
  /** Показывать маркеры. */
  readonly showMarkers = input(true);
  /** Зоны поверх рельефа (до 8). */
  readonly zones = input<EvaTopoZone[]>([]);
  /** Показывать зоны. */
  readonly showZones = input(true);
  /** Пики сигнала (до 6). */
  readonly spikes = input<EvaTopoSpike[]>([]);
  /** Подписи зон и пиков. */
  readonly showLabels = input(true);
  /** Подсказка маркера: по наведению, по клику или выключена. */
  readonly tooltip = input<'hover' | 'click' | false>('hover');
  /** Выбранный маркер (`[(selectedMarkerId)]`). */
  readonly selectedMarkerId = model<string | null>(null);
  /** Выбор маркера: id или null. */
  readonly selectMarker = output<string | null>();
  /** Рамка по периметру. */
  readonly frame = input(false);
  /** Заголовок над картой. */
  readonly heading = input('');
  /** Подзаголовок над картой. */
  readonly subtitle = input('');
  /** Высота вьюпорта: число в px или CSS-длина. */
  readonly height = input<number | string>(520);
  /** Подпись для доступности. */
  readonly ariaLabel = input('');
  /** Пульс выбранного маркера (true по умолчанию). */
  readonly animate = input(true);
  /** Интерактив (наведение и клик). */
  readonly interactive = computed(() => this.tooltip() !== false);

  /** Наведённый маркер. */
  protected readonly hovered = signal<string | null>(null);
  /** Размер canvas в CSS-пикселях и DPR. */
  private readonly size = signal<{ w: number; h: number; dpr: number } | null>(null);
  /** Квантованная фаза пульса. */
  private readonly phase = signal(0);
  private readonly reduced = signal(true);
  /** Геометрия последнего кадра. */
  private geom: TopoGeom | null = null;

  protected readonly heightCss = computed(() => {
    const h = this.height();
    return typeof h === 'number' ? `${h}px` : h;
  });

  /** Сетка высот, пересчитывается при смене источника или разрешения. */
  private readonly resolved = computed(() =>
    topoResolveSurface(this.surface(), Math.min(256, Math.max(24, Math.round(this.resolution())))),
  );

  /** Маркер, чья подпись показывается: выбранный или наведённый. */
  private readonly activeId = computed<string | null>(() => {
    const mode = this.tooltip();
    if (mode === false) return this.selectedMarkerId();
    return this.selectedMarkerId() ?? (mode === 'hover' ? this.hovered() : null);
  });

  /** Подпись под картой: маркер и высота в его точке. */
  protected readonly caption = computed<string | null>(() => {
    const id = this.activeId();
    if (!id) return null;
    const m = this.markers().find((x) => x.id === id);
    if (!m) return null;
    const p = topoMarkerPoint(m);
    const elev = p ? topoSampleAt(this.resolved().cells, p.x, p.z) : 0;
    const base = `${m.label} · ${elev.toFixed(0)} ${this.unit()}`;
    return m.detail ? `${base} · ${m.detail}` : base;
  });

  private readonly scene = computed<TopoScene>(() => ({
    resolved: this.resolved(),
    markers: this.markers(),
    zones: this.zones(),
    spikes: this.spikes(),
    levels: this.contourLevels(),
    step: this.step(),
    waterLevel: this.waterLevel(),
    frame: this.frame(),
    showLabels: this.showLabels(),
    showMarkers: this.showMarkers(),
    showZones: this.showZones(),
    selected: this.selectedMarkerId(),
    pulse: this.phase(),
    unit: this.unit(),
  }));

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia(REDUCE_QUERY);
      this.reduced.set(mq.matches);
      const onChange = (): void => this.reduced.set(mq.matches);
      mq.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => mq.removeEventListener('change', onChange));
    }

    afterNextRender(() => {
      const el = this.host.nativeElement.querySelector('.eu-tm-stage');
      if (!(el instanceof HTMLElement)) return;
      const measure = (): void => {
        const r = el.getBoundingClientRect();
        this.size.set({ w: Math.round(r.width), h: Math.round(r.height), dpr: window.devicePixelRatio || 1 });
      };
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      this.destroyRef.onDestroy(() => ro.disconnect());
    });

    // перерисовка на каждый новый кадр сцены
    effect(() => {
      const sc = this.scene();
      const sz = this.size();
      const cv = this.canvasRef()?.nativeElement;
      if (!cv || !sz) return;
      untracked(() => this.paint(cv, sc, sz));
    });

    // пульс выбранного маркера: ступенчатый rAF, только на экране и в видимой вкладке
    effect((onCleanup) => {
      const live = this.animate() && !this.reduced() && this.selectedMarkerId() !== null;
      if (!live) return;
      const el = this.host.nativeElement;
      let raf = 0;
      let onScreen = typeof IntersectionObserver === 'undefined';
      let last = -1;
      const stop = (): void => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };
      const schedule = (): void => {
        if (!raf && onScreen && document.visibilityState === 'visible') raf = requestAnimationFrame(tick);
      };
      const tick = (): void => {
        raf = 0;
        const step = Math.floor(performance.now() / PULSE_STEP_MS);
        if (step !== last) {
          last = step;
          this.phase.set(step);
        }
        schedule();
      };
      const io =
        typeof IntersectionObserver === 'undefined'
          ? null
          : new IntersectionObserver((entries) => {
              onScreen = entries.some((e) => e.isIntersecting);
              if (onScreen) schedule();
              else stop();
            });
      io?.observe(el);
      const onVis = (): void => (document.visibilityState === 'visible' ? schedule() : stop());
      document.addEventListener('visibilitychange', onVis);
      schedule();
      onCleanup(() => {
        stop();
        io?.disconnect();
        document.removeEventListener('visibilitychange', onVis);
      });
    });
  }

  /** Наведение: ближайший маркер в 14 px. */
  protected onMove(e: PointerEvent): void {
    if (this.tooltip() !== 'hover') return;
    this.hovered.set(this.hitTest(e));
  }

  /** Клик: выбор ближайшего маркера либо снятие выбора. */
  protected onClick(e: MouseEvent): void {
    if (this.tooltip() === false) return;
    const id = this.hitTest(e);
    if (id === null) return;
    const next = this.selectedMarkerId() === id ? null : id;
    this.sfx.play(next ? 'select' : 'click');
    this.selectedMarkerId.set(next);
    this.selectMarker.emit(next);
  }

  /** Ближайший маркер к указателю в пределах 14 px или null. */
  private hitTest(e: MouseEvent): string | null {
    const cv = this.canvasRef()?.nativeElement;
    if (!cv || !this.geom) return null;
    const rect = cv.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best: string | null = null;
    let bestD = 14;
    for (const m of this.geom.markers) {
      const d = Math.hypot(m.px - x, m.py - y);
      if (d < bestD) {
        bestD = d;
        best = m.id;
      }
    }
    return best;
  }

  /** Рисует кадр: полосы, зоны, пики, маркеры, рамку. Заполняет `geom`. */
  private paint(cv: HTMLCanvasElement, sc: TopoScene, sz: { w: number; h: number; dpr: number }): void {
    const ctx = cv.getContext('2d');
    if (!ctx || sz.w <= 0 || sz.h <= 0) return;
    const dpr = sz.dpr;
    cv.width = Math.round(sz.w * dpr);
    cv.height = Math.round(sz.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const tokens = this.readTokens();
    const { cells, min, max } = sc.resolved;
    const n = cells.length;
    const side = Math.min(sz.w, sz.h) * 0.94;
    const ox = (sz.w - side) / 2;
    const oy = (sz.h - side) / 2;
    const cs = side / Math.max(1, n);
    const span = max - min;
    const bands = sc.step && sc.step > 0 ? Math.max(1, Math.ceil(span / sc.step)) : Math.max(1, Math.round(sc.levels));
    const bandOf = (v: number): number => topoBandIndex(v, min, max, sc.levels, sc.step);

    ctx.fillStyle = topoRgba(tokens.bg);
    ctx.fillRect(0, 0, sz.w, sz.h);

    // заливка полос по высоте
    const low = topoMixColor(tokens.bg, tokens.accent, 0.12);
    const water: TopoRgb = [3, 6, 5];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = cells[r]?.[c] ?? 0;
        const underWater = sc.waterLevel !== undefined && v < sc.waterLevel;
        const t = span > 0 ? (v - min) / span : 0;
        const col = underWater ? water : topoMixColor(low, tokens.accent, bands > 1 ? t : 0.5);
        ctx.fillStyle = topoRgba(col);
        ctx.fillRect(ox + c * cs, oy + r * cs, cs + 0.5, cs + 0.5);
      }
    }

    // границы полос: там, где соседняя клетка в другой полосе
    ctx.strokeStyle = topoRgba(tokens.ink, 0.28);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const b = bandOf(cells[r]?.[c] ?? 0);
        if (c + 1 < n && bandOf(cells[r]?.[c + 1] ?? 0) !== b) {
          const x = ox + (c + 1) * cs;
          ctx.moveTo(x, oy + r * cs);
          ctx.lineTo(x, oy + (r + 1) * cs);
        }
        if (r + 1 < n && bandOf(cells[r + 1]?.[c] ?? 0) !== b) {
          const y = oy + (r + 1) * cs;
          ctx.moveTo(ox + c * cs, y);
          ctx.lineTo(ox + (c + 1) * cs, y);
        }
      }
    }
    ctx.stroke();

    const toPx = (x: number, z: number): [number, number] => [ox + ((x + 1) / 2) * side, oy + ((z + 1) / 2) * side];

    if (sc.showZones) {
      for (const zone of sc.zones.slice(0, 8)) {
        const poly = topoZonePolygon(zone);
        if (!poly) continue;
        const color = zone.color ? topoParseColor(zone.color, tokens.accent) : this.toneColor(zone.tone, tokens);
        ctx.beginPath();
        poly.forEach(([x, z], i) => {
          const [px, py] = toPx(x, z);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = topoRgba(color, zone.opacity ?? 0.34);
        ctx.fill();
        ctx.strokeStyle = topoRgba(color, 0.8);
        ctx.stroke();
        if (sc.showLabels && zone.label && zone.x !== undefined && zone.z !== undefined) {
          const [lx, ly] = toPx(zone.x, zone.z);
          ctx.fillStyle = topoRgba(tokens.ink, 0.9);
          ctx.font = '11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(zone.label, lx, ly);
        }
      }
    }

    for (const s of sc.spikes.slice(0, 6)) {
      if (s.x === undefined || s.z === undefined) continue;
      const [px, py] = toPx(s.x, s.z);
      const rPx = topoSpikeRadius(s) * (side / 2);
      const color = this.toneColor(s.tone ?? 'red', tokens);
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, rPx), 0, Math.PI * 2);
      ctx.fillStyle = topoRgba(color, 0.22);
      ctx.fill();
      ctx.strokeStyle = topoRgba(color, 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = topoRgba(color);
      ctx.fill();
      if (sc.showLabels && s.label) {
        ctx.fillStyle = topoRgba(tokens.ink, 0.9);
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(s.label, px, py - rPx - 6);
      }
    }

    const markerPx: TopoGeom['markers'] = [];
    if (sc.showMarkers) {
      for (const m of sc.markers) {
        const p = topoMarkerPoint(m);
        if (!p) continue;
        const [px, py] = toPx(p.x, p.z);
        const color = this.toneColor(m.tone ?? 'accent', tokens);
        markerPx.push({ id: m.id, px, py });
        const isSel = sc.selected === m.id;
        if (isSel) {
          const grow = (sc.pulse % 4) * 1.5;
          ctx.beginPath();
          ctx.arc(px, py, 10 + grow, 0, Math.PI * 2);
          ctx.strokeStyle = topoRgba(color, 0.7 - grow * 0.05);
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.lineWidth = 1;
        }
        const d = 5.5;
        ctx.beginPath();
        ctx.moveTo(px, py - d);
        ctx.lineTo(px + d, py);
        ctx.lineTo(px, py + d);
        ctx.lineTo(px - d, py);
        ctx.closePath();
        ctx.fillStyle = topoRgba(color);
        ctx.fill();
        ctx.strokeStyle = topoRgba(tokens.bg);
        ctx.stroke();
        if (sc.showLabels && (isSel || m.locked)) {
          ctx.fillStyle = topoRgba(tokens.ink, 0.95);
          ctx.font = '11px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(m.label, px + 9, py + 4);
        }
      }
    }
    this.geom = { ox, oy, side, markers: markerPx };

    if (sc.frame) {
      ctx.strokeStyle = topoRgba(tokens.ink, 0.5);
      ctx.strokeRect(ox + 0.5, oy + 0.5, side - 1, side - 1);
    }
  }

  /** Цвет тона из токенов темы; `accent` — основной акцент. */
  private toneColor(tone: TopoTone | 'accent' | undefined, t: TopoTokens): TopoRgb {
    switch (tone) {
      case 'red':
        return t.red;
      case 'blue':
        return t.blue;
      case 'yellow':
        return t.yellow;
      case 'mint':
        return t.mint;
      case 'amber':
      case 'accent':
      default:
        return t.accent;
    }
  }

  /** Токены `--tm-*` из корня `.eu-tm`; без темы — запасные цвета. */
  private readTokens(): TopoTokens {
    const el = this.host.nativeElement;
    const cs = getComputedStyle(el);
    const read = (name: string, fb: TopoRgb): TopoRgb => topoParseColor(cs.getPropertyValue(name), fb);
    return {
      bg: read('--tm-bg', FALLBACK.bg),
      ink: read('--tm-ink', FALLBACK.ink),
      accent: read('--tm-accent', FALLBACK.accent),
      red: read('--tm-red', FALLBACK.red),
      blue: read('--tm-blue', FALLBACK.blue),
      yellow: read('--tm-yellow', FALLBACK.yellow),
      mint: read('--tm-mint', FALLBACK.mint),
    };
  }
}
