import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  InjectionToken,
  OnInit,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  EvaTopoHeader,
  EvaTopoLayer,
  EvaTopoReadout,
  TopoRendererMode,
  TopoViewPreset,
  EvaTopoMarker,
  EvaTopoSpike,
  EvaTopoZone,
  TopoRgb,
  TopoAsyncSurface,
  TopoSurface,
  TopoSurfaceMeta,
  TopoTone,
  topoBandIndex,
  topoIsAsyncSurface,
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
import { EvaDialogComponent } from '../dialog/eva-dialog.component';
import { EvaSfxService } from '../sfx/eva-sfx.service';
import { EvaThemeService } from '../theme/eva-theme.service';
import { EVA_TOKEN_DEFAULTS, observeEvaTokens, readEvaTokens, type EvaRgba, type EvaTokens } from '../theme/eva-tokens';
import {
  topoAltToWorld,
  topoBuildGridSurface,
  topoEffectiveContourLevels,
  topoLayerOffsets,
  topoNormalizeSpikes,
  topoNormalizedWaterLevel,
  topoPlaneHalfDims,
  topoResolveMarkers,
  topoResolveSurface3d,
  topoResolveZones,
  topoRulerTicks,
  topoTelemetryText,
  topoTerrainPeaks,
  type TopoMarker3d,
  type TopoSurface3d,
  type TopoZone3d,
} from './topo-map-3d-model';
import {
  createTopoMap3d,
  loadTopoThree,
  topoHasWebgl2,
  type Topo3dFrame,
  type Topo3dScene,
  type TopoMap3d,
  type TopoThreeModule,
} from './topo-map-3d';
import { topoSkinFor } from './topo-map-skin';
import { topoAsyncSurfaceKey, topoIsAbortError, topoLoadSurface, type TopoLoadedSurface } from './topo-map-dem';
import { EvaTopoFullscreenFooterDirective, type EvaTopoFullscreenFooterContext } from './topo-map-fullscreen-footer.directive';

/** Загрузчик асинхронных поверхностей (geo / tiles / heightmap); подменяется в тестах и для своего кэша. */
export type EvaTopoSurfaceLoader = (surface: TopoAsyncSurface, options: { signal: AbortSignal }) => Promise<TopoLoadedSurface>;

/** DI-токен загрузчика поверхностей; по умолчанию — сетевой `topoLoadSurface`. */
export const EVA_TOPO_SURFACE_LOADER = new InjectionToken<EvaTopoSurfaceLoader>('EVA_TOPO_SURFACE_LOADER', {
  providedIn: 'root',
  factory: (): EvaTopoSurfaceLoader => topoLoadSurface,
});

/** Загруженные данные асинхронной поверхности, привязанные к ключу входа. */
interface TopoAsyncTerrain {
  key: string;
  data: number[][];
  range: [number, number];
  aspect: number;
  geo: boolean;
}

/** Шаг квантования пульса выбранного маркера, мс. */
const PULSE_STEP_MS = 140;
/** Медиа-запрос, при котором пульс не идёт. */
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
/** Цвет без альфы из RGBA токена. */
const rgbOf = (c: EvaRgba): TopoRgb => [c[0], c[1], c[2]];

/** Запасные цвета, если токены темы не заданы: палитра `EVA_TOKEN_DEFAULTS`. */
const FALLBACK = {
  bg: rgbOf(EVA_TOKEN_DEFAULTS.bg),
  ink: rgbOf(EVA_TOKEN_DEFAULTS.ink),
  accent: rgbOf(EVA_TOKEN_DEFAULTS.accent),
  red: rgbOf(EVA_TOKEN_DEFAULTS.alert),
  blue: rgbOf(EVA_TOKEN_DEFAULTS.blue),
  yellow: rgbOf(EVA_TOKEN_DEFAULTS.warn),
  mint: rgbOf(EVA_TOKEN_DEFAULTS.mint),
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
  imports: [NgTemplateOutlet, EvaDialogComponent],
  template: `
    <ng-template #viewsTpl>
      @if (controls() && activeRenderer() === '3d') {
        <div class="eu-tm-views" role="group" aria-label="Camera angle">
          @for (v of viewOptions(); track v.id) {
            <button type="button" class="eu-tm-view-btn" [attr.aria-pressed]="view() === v.id" (click)="pickView(v.id)">
              {{ v.label }}
            </button>
          }
        </div>
        @if (interactive()) {
          <div class="eu-tm-views" role="group" aria-label="Zoom">
            <button type="button" class="eu-tm-view-btn" aria-label="Zoom out" title="Zoom out (scroll after click, or Ctrl+scroll)" style="padding: 6px 8px" (click)="zoomBy(1.22)">−</button>
            <button type="button" class="eu-tm-view-btn" aria-label="Zoom in" title="Zoom in (scroll after click, or Ctrl+scroll)" style="padding: 6px 8px" (click)="zoomBy(0.82)">+</button>
          </div>
        }
      }
      @if (fullscreen()) {
        <button
          type="button"
          class="eu-tm-fs-btn"
          [attr.aria-label]="fsOpen() ? 'Exit fullscreen' : 'Open fullscreen'"
          [attr.title]="fsOpen() ? 'Exit fullscreen (Esc)' : 'Open fullscreen'"
          (click)="toggleFullscreen()"
        >
          {{ fsOpen() ? '⤡' : '⤢' }}
        </button>
      }
    </ng-template>

    @if (fsOpen()) {
      <div class="eu-tm-placeholder" [style.height]="heightCss()" aria-hidden="true"></div>
    }
    <div
      #root
      class="eu-tm"
      [class.eu-tm--fs]="fsOpen()"
      [attr.data-interactive]="dataInteractive() ? '' : null"
      [attr.data-renderer]="activeRenderer()"
      [style.--tm-marker]="markerColor()"
    >
      @if (headerSpec(); as hd) {
        <div class="eu-tm-head">
          <div class="eu-tm-title-wrap">
            @if (hd.jp) {
              <span class="eu-tm-jp">{{ hd.jp }}</span>
            }
            <div class="eu-tm-title-stack">
              @if (hd.title) {
                <span class="eu-tm-title">{{ hd.title }}</span>
              }
              @if (hd.subtitle) {
                <span class="eu-tm-sub">{{ hd.subtitle }}</span>
              }
            </div>
          </div>
          <div class="eu-tm-head-right">
            <ng-container *ngTemplateOutlet="viewsTpl" />
            @if (hd.badge) {
              <span class="eu-tm-badge" [attr.data-tone]="hd.badgeTone ?? 'red'">{{ hd.badge }}</span>
            }
          </div>
        </div>
      } @else if (heading() || subtitle()) {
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
          <div class="eu-tm-head-right"><ng-container *ngTemplateOutlet="viewsTpl" /></div>
        </div>
      }
      <div class="eu-tm-stage" #stage [style.height]="fsOpen() ? null : heightCss()">
        @if (activeRenderer() === '3d') {
          <canvas
            #canvas3d
            class="eu-tm-canvas"
            data-bloom
            role="img"
            [attr.aria-label]="ariaLabel() || '3D topographic elevation map'"
          ></canvas>
        } @else {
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
        }

        @if (surfaceStatus() === 'loading') {
          <div class="eu-tm-status" data-state="loading" role="status" aria-live="polite"><span>LOADING</span></div>
        } @else if (surfaceStatus() === 'error') {
          <div class="eu-tm-status" data-state="error" role="alert">
            <span>SURFACE ERROR</span>
            <small>{{ surfaceErrorText() }}</small>
          </div>
        }

        @if (!headerSpec() && !heading() && !subtitle() && (fullscreen() || (controls() && activeRenderer() === '3d'))) {
          <div class="eu-tm-floating-views" role="group" aria-label="Viewport controls">
            <ng-container *ngTemplateOutlet="viewsTpl" />
          </div>
        }

        @if (activeRenderer() === '3d') {
          <div class="eu-tm-hud">
            <svg class="eu-tm-leader-svg" aria-hidden="true">
              <path #leader class="eu-tm-leader-path" [attr.data-tone]="displayed()?.tone ?? 'red'" style="opacity: 0"></path>
            </svg>
            @if (showLabels()) {
              @for (z of zones3d(); track z.key) {
                @if (z.label) {
                  <span
                    class="eu-tm-route-tag"
                    [attr.data-key]="z.key"
                    [attr.data-tone]="z.tone ?? 'red'"
                    [style.color]="z.color ?? null"
                    style="opacity: 0"
                    >{{ z.label }}</span
                  >
                }
              }
              @if (labeledLayers().length > 0) {
                <div class="eu-tm-layer-legend" aria-label="Active layers">
                  @for (l of labeledLayers(); track l.id) {
                    <div class="eu-tm-layer-item" [attr.data-tone]="l.tone ?? (l.kind === 'heatmap' ? 'amber' : 'mint')">
                      <span class="eu-tm-layer-swatch" [style.background]="l.color ?? null" aria-hidden="true"></span>
                      <span>{{ l.label }}</span>
                    </div>
                  }
                </div>
              }
            }
            @if (showMarkers()) {
              @for (m of markers3d(); track m.id) {
                <button
                  type="button"
                  class="eu-tm-hotspot"
                  style="opacity: 0"
                  [attr.data-id]="m.id"
                  [attr.data-locked]="m.id === selectedMarkerId() ? '' : null"
                  [attr.data-hover]="m.id === displayedId() && m.id !== selectedMarkerId() ? '' : null"
                  [attr.data-tone]="m.tone ?? 'amber'"
                  [attr.aria-pressed]="m.id === selectedMarkerId()"
                  [attr.aria-label]="m.label + ', coordinates ' + m.px.toFixed(2) + ', ' + m.pz.toFixed(2)"
                  (pointerenter)="onHotspotEnter(m.id)"
                  (pointerleave)="onHotspotLeave(m.id)"
                  (focus)="onHotspotEnter(m.id)"
                  (blur)="onHotspotLeave(m.id)"
                  (click)="onHotspotClick($event, m.id)"
                >
                  @if (m.id === displayedId()) {
                    <span class="eu-tm-brackets" aria-hidden="true"></span>
                  }
                </button>
              }
            }
            <div
              #callout
              class="eu-tm-callout"
              [attr.data-tone]="displayed()?.tone ?? 'red'"
              [attr.data-pinned]="displayed() && displayed()?.id === selectedMarkerId() ? '' : null"
              role="status"
              aria-live="polite"
              style="opacity: 0"
            >
              @if (displayed(); as d) {
                <div class="eu-tm-callout-head">
                  <span class="eu-tm-callout-name">{{ d.label }}</span>
                  @if (d.id === selectedMarkerId()) {
                    <span class="eu-tm-callout-tag">PINNED</span>
                  }
                </div>
                <div class="eu-tm-callout-meta">{{ metaLine() }}</div>
                @if (d.detail) {
                  <div class="eu-tm-callout-detail">{{ d.detail }}</div>
                }
              }
            </div>
            @if (elevationRuler()) {
              <div class="eu-tm-ruler" aria-hidden="true">
                @for (t of rulerTicks(); track $index) {
                  <div class="eu-tm-ruler-tick"><span class="eu-tm-ruler-bar"></span><span class="eu-tm-ruler-val">{{ t }}</span></div>
                }
              </div>
            }
            @if (readouts().length > 0) {
              <div class="eu-tm-readouts">
                @for (r of readouts(); track r.label) {
                  <div class="eu-tm-readout-row" [attr.data-tone]="r.tone ?? null">
                    <span class="eu-tm-readout-k">{{ r.label }}</span>
                    <span class="eu-tm-readout-v">{{ r.value }}</span>
                    @if (r.progress !== undefined) {
                      <span class="eu-tm-readout-bar" aria-hidden="true"
                        ><i [style.width.%]="clampPct(r.progress)"></i
                      ></span>
                    }
                  </div>
                }
              </div>
            }
            @if (telemetry()) {
              <div class="eu-tm-telemetry">
                <span>{{ telemetryText() }}</span>
                @if (layers3d().length > 0) {
                  <span> · {{ layers3d().length + 1 }} LAYERS</span>
                }
              </div>
            }
          </div>
        }
      </div>
      @if (activeRenderer() === '2d') {
        @if (caption(); as c) {
          <div class="eu-tm-sub" aria-live="polite">{{ c }}</div>
        }
      }
      @if (fsOpen()) {
        @if (fullscreenFooter(); as fsf) {
          <div class="eu-tm-fs-footer">
            <ng-container *ngTemplateOutlet="fsf.template; context: footerContext" />
          </div>
        }
      }
      @if (footer()) {
        <div class="eu-tm-foot">{{ footer() }}</div>
      }
    </div>
    @if (fsOpen()) {
      <eva-dialog
        class="eu-tm-fs-host"
        [fullscreen]="true"
        [heading]="dialogHeading()"
        closeLabel="Exit fullscreen"
        (closed)="closeFullscreen()"
      >
        <div #fsSlot class="eu-tm-fs-slot"></div>
      </eva-dialog>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-topo-map' },
})
export class EvaTopoMapComponent implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sfx = inject(EvaSfxService);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  /** Источник рельефа: сетка, матрица, процедурная форма, `'flat'` или асинхронный `geo` / `tiles` / `heightmap`. */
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
  /** Физическая шкала высот [min, max]; по данным, если не задана (3D). */
  readonly elevationRange = input<[number, number] | undefined>(undefined);
  /** Вертикальное преувеличение рельефа (3D, по умолчанию 1). */
  readonly relief = input(1);
  /** Плавающие слои над рельефом (3D). */
  readonly layers = input<EvaTopoLayer[]>([]);
  /** Минимальный зазор между слоями в мировых единицах (3D, по умолчанию 1.45). */
  readonly layerGap = input(1.45);
  /** Режим рендера: `auto` — 3D, если есть WebGL2 и `three`, иначе 2D; `2d` / `3d`. */
  readonly renderer = input<TopoRendererMode>('auto');
  /** Пресет камеры (`[(view)]`): 3d, top, low, stack (3D). */
  readonly view = model<TopoViewPreset>('3d');
  /**
   * Начальный пресет камеры. Применяется один раз при инициализации, только если `view`
   * не задан снаружи (остался значением по умолчанию `'3d'`); дальше вид ведёт `view`.
   */
  readonly defaultView = input<TopoViewPreset>('3d');
  /** Начальное рысканье камеры в градусах (3D, по умолчанию 22). */
  readonly yaw = input(22);
  /** Тангаж камеры в градусах; перекрывает пресет (3D). */
  readonly pitch = input<number | undefined>(undefined);
  /** Автовращение: `true` — 4°/с, число — своя скорость (3D). Не крутится при reduced-motion. */
  readonly autoRotate = input<boolean | number>(false);
  /** Управление камерой: орбита, Shift/ПКМ-пан, Ctrl/Cmd+колесо (3D, по умолчанию true). */
  readonly interactive = input(true);
  /** Расширенный заголовок: подзаголовок, японская строка, значок; `false` — скрыт. */
  readonly header = input<false | EvaTopoHeader>(false);
  /** Кнопки пресетов вида и зума (3D, по умолчанию true). */
  readonly controls = input(true);
  /** Кнопка полноэкранного режима (по умолчанию false). */
  readonly fullscreen = input(false);
  /** Вертикальная линейка высот у правого края (3D). */
  readonly elevationRuler = input(false);
  /** Компактные индикаторы слева снизу (3D). */
  readonly readouts = input<EvaTopoReadout[]>([]);
  /** Строка азимута и возвышения камеры (3D). */
  readonly telemetry = input(false);
  /** Подпись внизу карты. */
  readonly footer = input('');
  /** Поверхность загружена (`geo` / `tiles` / `heightmap`): диапазон высот, размер сетки, источник. */
  readonly surfaceLoad = output<TopoSurfaceMeta>();
  /** Загрузка поверхности не удалась (сеть, CORS, декодирование). Отмена устаревшего запроса не считается ошибкой. */
  readonly surfaceError = output<Error>();
  /** Подвал полноэкранного режима: `<ng-template evaTopoFullscreenFooter>`; вне fullscreen не создаётся. */
  protected readonly fullscreenFooter = contentChild(EvaTopoFullscreenFooterDirective);
  /** Контекст шаблона подвала. */
  protected readonly footerContext: EvaTopoFullscreenFooterContext = { close: (): void => this.closeFullscreen() };

  private readonly themeService = inject(EvaThemeService);
  private readonly stageRef = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly canvas3dRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas3d');
  private readonly calloutRef = viewChild<ElementRef<HTMLElement>>('callout');
  private readonly leaderRef = viewChild<ElementRef<SVGPathElement>>('leader');
  private readonly rootRef = viewChild<ElementRef<HTMLElement>>('root');
  private readonly fsSlotRef = viewChild<ElementRef<HTMLElement>>('fsSlot');
  private readonly surfaceLoader = inject(EVA_TOPO_SURFACE_LOADER);

  /** Асинхронная поверхность из входа или `null`. */
  private readonly asyncSurface = computed<TopoAsyncSurface | null>(() => {
    const s = this.surface();
    return topoIsAsyncSurface(s) ? s : null;
  });
  /** Стабильный ключ входа: одинаковые по содержимому объекты не перезапускают загрузку. */
  private readonly asyncKey = computed<string | null>(() => {
    const s = this.asyncSurface();
    return s ? topoAsyncSurfaceKey(s) : null;
  });
  private readonly terrain = signal<TopoAsyncTerrain | null>(null);
  /** Состояние загрузки асинхронной поверхности. */
  protected readonly surfaceStatus = signal<'idle' | 'loading' | 'error'>('idle');
  protected readonly surfaceErrorText = signal('');
  /** Номер запуска загрузки: результат устаревшего запуска отбрасывается. */
  private loadRun = 0;
  /** Загруженные данные для текущего входа (иначе `null`: идёт загрузка или вход синхронный). */
  private readonly loaded = computed<TopoAsyncTerrain | null>(() => {
    const t = this.terrain();
    const key = this.asyncKey();
    return t && key !== null && t.key === key ? t : null;
  });
  /** Заголовок диалога полноэкранного режима. */
  protected readonly dialogHeading = computed<string>(() => this.ariaLabel() || this.heading() || 'Topographic map');

  /** Токены темы для скина 3D. */
  private readonly tokens = signal<EvaTokens>(EVA_TOKEN_DEFAULTS);
  private readonly skin = computed(() => topoSkinFor(this.themeService.skinTheme(), this.tokens()));
  /** Цвет маркеров тона `amber` у пресетов (контрастный к акценту); у встроенных тем `null`, HUD остаётся как в оригинале. */
  protected readonly markerColor = computed(() =>
    this.themeService.skinTheme() === 'custom' ? this.skin().tones.amber : null,
  );
  /** Доступность WebGL2 (проверяется один раз). */
  private readonly webgl2 = topoHasWebgl2();
  /** 3D не поднялось (нет `three`, контекста или он потерян) — остаёмся на 2D. */
  private readonly failed3d = signal(false);
  /** Активный рендерер: 3D только если запрошен, WebGL2 доступен и three загрузился. */
  readonly activeRenderer = computed<'2d' | '3d'>(() =>
    this.renderer() !== '2d' && this.webgl2 && !this.failed3d() ? '3d' : '2d',
  );
  /** Режим полного экрана. */
  protected readonly fsOpen = signal(false);
  private readonly renderer3d = signal<TopoMap3d | null>(null);
  protected readonly telemetryText = signal('');

  protected readonly dataInteractive = computed(() =>
    this.activeRenderer() === '3d' ? this.interactive() : this.tooltip() !== false,
  );
  protected readonly headerSpec = computed<EvaTopoHeader | null>(() => this.header() || null);
  protected readonly viewOptions = computed<{ id: TopoViewPreset; label: string }[]>(() => {
    const base: { id: TopoViewPreset; label: string }[] = [
      { id: '3d', label: '3D' },
      { id: 'top', label: 'TOP' },
      { id: 'low', label: 'LOW' },
    ];
    return this.layers3d().length > 0 ? [...base, { id: 'stack', label: 'STACK' }] : base;
  });

  /* ---- производные данные 3D ---- */
  private readonly surface3d = computed<TopoSurface3d>(() => {
    const t = this.loaded();
    if (t) return topoBuildGridSurface(t.data, this.elevationRange() ?? t.range, t.geo ? 25 : 1, t.aspect);
    return topoResolveSurface3d(this.surface(), this.elevationRange(), this.markers());
  });
  private readonly halfDims = computed(() => topoPlaneHalfDims(this.surface3d().aspect));
  protected readonly markers3d = computed<TopoMarker3d[]>(() => topoResolveMarkers(this.markers()));
  protected readonly zones3d = computed<TopoZone3d[]>(() => {
    const s = this.surface();
    const km =
      typeof s === 'object' && !Array.isArray(s) && (s.type === 'custom' || s.type === 'geo')
        ? Math.max(0.5, s.radiusKm ?? 12)
        : null;
    return topoResolveZones(this.zones(), this.showZones(), km);
  });
  protected readonly layers3d = computed(() => this.layers().filter((l) => l.visible !== false));
  protected readonly labeledLayers = computed(() => this.layers3d().filter((l) => Boolean(l.label)));
  private readonly spikes3d = computed(() => topoNormalizeSpikes(this.spikes(), this.halfDims()[0], this.halfDims()[1]));
  private readonly elevSpan = computed(() => Math.max(1, this.surface3d().range[1] - this.surface3d().range[0]));
  /** Поверхности слоёв: собственные или базовая (отдельный computed, чтобы не пересобирать слои на каждый hover). */
  private readonly layerSurfaces = computed<TopoSurface3d[]>(() => {
    const base = this.surface3d();
    return this.layers3d().map((l) => (l.surface ? topoResolveSurface3d(l.surface) : base));
  });
  private readonly layerPlan = computed(() => {
    const surf = this.surface3d();
    const [hw, hd] = this.halfDims();
    const peaks = topoTerrainPeaks(surf, this.relief(), this.spikes3d(), hw, hd);
    return topoLayerOffsets(this.layers3d(), { ...peaks, layerGap: this.layerGap(), isFlat: surf.isFlat });
  });
  protected readonly rulerTicks = computed(() => topoRulerTicks(this.surface3d().range[1], this.elevSpan(), this.unit()));

  /** Маркер, чья подсказка показана в 3D: наведённый (hover) или выбранный. */
  protected readonly displayedId = computed<string | null>(() => {
    if (!this.showMarkers() || this.tooltip() === false) return null;
    const hov = this.hovered();
    if (this.tooltip() === 'hover' && hov && this.markers3d().some((m) => m.id === hov)) return hov;
    return this.selectedMarkerId();
  });
  protected readonly displayed = computed<TopoMarker3d | null>(
    () => this.markers3d().find((m) => m.id === this.displayedId()) ?? null,
  );
  /** Вторая строка подсказки 3D: сетка и высота. */
  protected readonly metaLine = computed<string>(() => {
    const m = this.displayed();
    if (!m) return '';
    const surf = this.surface3d();
    const sign = (v: number): string => (v >= 0 ? '+' : '') + v.toFixed(2);
    const grid = `${sign(m.px)}, ${sign(m.pz)}`;
    const alt = Math.round(m.altitude ?? 0);
    if (surf.isFlat) return `GRID ${grid} · ALT ${alt >= 0 ? '+' : ''}${alt}${this.unit()}`;
    return `GRID ${grid} · VAL ${Math.round(surf.valueAt(m.px, m.pz)).toLocaleString('en-US')}${this.unit()}`;
  });

  private readonly scene3d = computed<Topo3dScene>(() => {
    const surface = this.surface3d();
    const [halfW, halfD] = this.halfDims();
    const plan = this.layerPlan();
    const layers = this.layers3d();
    const span = this.elevSpan();
    const rel = this.relief();
    const ar = this.autoRotate();
    return {
      surface,
      halfW,
      halfD,
      relief: rel,
      resolution: Math.round(this.resolution() * 2),
      contourLevels: topoEffectiveContourLevels(span, this.contourLevels(), this.step()),
      waterLevel: topoNormalizedWaterLevel(this.waterLevel(), surface.isFlat, surface.range[0], span),
      frame: this.frame(),
      skin: this.skin(),
      spikes: this.spikes3d(),
      zones: this.zones3d(),
      markers: this.markers3d(),
      showMarkers: this.showMarkers(),
      layers,
      layerSurfaces: this.layerSurfaces(),
      layerOffsets: plan.offsets,
      topLayerCeiling: plan.topLayerCeiling,
      altToWorld: (alt: number): number => topoAltToWorld(alt, span, rel),
      pinnedMarkerId: this.selectedMarkerId(),
      displayedMarkerId: this.displayedId(),
      view: this.view(),
      yawDeg: this.yaw(),
      pitchDeg: this.pitch(),
      autoRotate: ar === true ? 4 : typeof ar === 'number' ? ar : 0,
      interactive: this.interactive(),
    };
  });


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
  private readonly resolved = computed(() => {
    const n = Math.min(256, Math.max(24, Math.round(this.resolution())));
    const t = this.loaded();
    return t ? topoResolveSurface({ type: 'grid', data: t.data, range: t.range }, n) : topoResolveSurface(this.surface(), n);
  });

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

    // токены темы для скина 3D
    afterNextRender(() => {
      const el: HTMLElement = this.host.nativeElement;
      this.tokens.set(readEvaTokens(el));
      const off = observeEvaTokens(el, () => this.tokens.set(readEvaTokens(el)));
      this.destroyRef.onDestroy(off);
    });

    // жизненный цикл 3D: появился canvas — поднимаем рендерер, пропал — освобождаем
    effect((onCleanup) => {
      const canvas = this.canvas3dRef()?.nativeElement;
      const stage = this.stageRef()?.nativeElement;
      if (!canvas || !stage || this.activeRenderer() !== '3d') return;
      const stop = untracked(() => this.start3d(canvas, stage));
      onCleanup(stop);
    });

    // сцена -> рендерер
    effect(() => {
      const r = this.renderer3d();
      const sc = this.scene3d();
      if (r) untracked(() => r.update(sc));
    });

    // полноэкранный режим меняет размер стейджа
    effect(() => {
      this.fsOpen();
      const r = this.renderer3d();
      if (r) queueMicrotask(() => r.resize());
    });

    // fullscreen: переносим корневой узел карты (вместе с canvas и WebGL-контекстом) в слот диалога
    effect(() => {
      const slot = this.fsSlotRef()?.nativeElement;
      const root = this.rootRef()?.nativeElement;
      if (!slot || !root || !this.fsOpen()) return;
      untracked(() => {
        if (root.parentElement !== slot) slot.appendChild(root);
        // ResizeObserver рендерера подхватит новый размер сам; кадр позже — подстраховка
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => this.renderer3d()?.resize());
      });
    });

    // вход `fullscreen` выключили при открытом диалоге — закрываем
    effect(() => {
      if (!this.fullscreen()) untracked(() => this.closeFullscreen());
    });

    // асинхронная поверхность: загрузка, отмена устаревшего запроса при смене входа
    effect((onCleanup) => {
      const key = this.asyncKey();
      if (key === null) {
        untracked(() => this.surfaceStatus.set('idle'));
        return;
      }
      const spec = untracked(this.asyncSurface);
      // на сервере (SSR) сеть и Image недоступны: грузим только в браузере
      if (!spec || typeof window === 'undefined') return;
      const ctrl = new AbortController();
      onCleanup(() => ctrl.abort());
      const run = ++this.loadRun;
      untracked(() => {
        this.surfaceStatus.set('loading');
        this.surfaceErrorText.set('');
      });
      const stale = (): boolean => run !== this.loadRun || ctrl.signal.aborted;
      Promise.resolve()
        .then(() => this.surfaceLoader(spec, { signal: ctrl.signal }))
        .then(
        (res) => {
          if (stale()) return;
          this.terrain.set({ key, data: res.data, range: res.range, aspect: res.aspect, geo: spec.type === 'geo' });
          this.surfaceStatus.set('idle');
          this.surfaceLoad.emit(res.meta);
        },
        (err: unknown) => {
          if (stale() || topoIsAbortError(err)) return;
          const error = err instanceof Error ? err : new Error(String(err));
          this.surfaceStatus.set('error');
          this.surfaceErrorText.set(error.message);
          this.surfaceError.emit(error);
        },
      );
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

  ngOnInit(): void {
    const dv = this.defaultView();
    if (dv !== '3d' && this.view() === '3d') this.view.set(dv);
  }

  /** Процент для ширины полосы индикатора. */
  protected clampPct(progress: number): number {
    return Math.max(0, Math.min(100, progress * 100));
  }

  /** Выбор пресета вида. */
  protected pickView(v: TopoViewPreset): void {
    this.sfx.play('cut');
    this.view.set(v);
  }

  /** Зум кнопками ± (множитель дистанции). */
  protected zoomBy(factor: number): void {
    this.sfx.play('click');
    this.renderer3d()?.zoomBy(factor);
  }

  /** Открывает и закрывает полноэкранный режим. */
  protected toggleFullscreen(): void {
    this.sfx.play('cut');
    if (this.fsOpen()) this.closeFullscreen();
    else this.fsOpen.set(true);
  }

  /**
   * Закрывает полноэкранный режим (кнопка, ✕ и Esc диалога). Корневой узел сначала
   * возвращается в хост — до уничтожения диалога, иначе он утащил бы canvas за собой.
   */
  protected closeFullscreen(): void {
    if (!this.fsOpen()) return;
    const root = this.rootRef()?.nativeElement;
    const host: HTMLElement = this.host.nativeElement;
    if (root && root.parentElement !== host) {
      const dialog = Array.from(host.children).find((c) => c.tagName === 'EVA-DIALOG') ?? null;
      host.insertBefore(root, dialog);
    }
    this.fsOpen.set(false);
  }

  protected onHotspotEnter(id: string): void {
    if (this.tooltip() === 'hover') this.hovered.set(id);
  }

  protected onHotspotLeave(id: string): void {
    if (this.tooltip() === 'hover' && this.hovered() === id) this.hovered.set(null);
  }

  /** Клик по хотспоту маркера: закрепляет или снимает выбор. */
  protected onHotspotClick(e: Event, id: string): void {
    e.stopPropagation();
    if (this.tooltip() === false) return;
    this.setSelected(this.selectedMarkerId() === id ? null : id);
  }

  /** Единая точка смены выбора (звук, модель, событие). */
  private setSelected(next: string | null): void {
    this.sfx.play(next ? 'select' : 'click');
    this.selectedMarkerId.set(next);
    this.selectMarker.emit(next);
  }

  /** Поднимает 3D-рендерер на canvas: three грузится лениво, ошибки — откат на 2D. */
  private start3d(canvas: HTMLCanvasElement, stage: HTMLElement): () => void {
    let cancelled = false;
    let instance: TopoMap3d | null = null;
    void loadTopoThree().then((three: TopoThreeModule | null) => {
      if (cancelled) return;
      if (!three) {
        this.failed3d.set(true);
        return;
      }
      try {
        instance = createTopoMap3d(three, {
          canvas,
          stage,
          handlers: {
            onFrame: (f) => this.applyFrame(f),
            onBackgroundClick: () => {
              if (this.selectedMarkerId() !== null) this.setSelected(null);
            },
            onContextLost: () => this.failed3d.set(true),
          },
        });
        this.renderer3d.set(instance);
      } catch {
        this.failed3d.set(true);
      }
    });
    return () => {
      cancelled = true;
      this.renderer3d.set(null);
      instance?.dispose();
      instance = null;
    };
  }

  /** Двигает DOM-хотспоты, подписи зон и выноску по проекциям кадра. */
  private applyFrame(f: Topo3dFrame): void {
    // в fullscreen корневой узел переехал в диалог и уже не лежит внутри хоста
    const root: HTMLElement = this.rootRef()?.nativeElement ?? this.host.nativeElement;
    this.telemetryText.set(topoTelemetryText(f.azm, f.elv));
    const place = (el: HTMLElement, p: { x: number; y: number; visible: boolean } | undefined): void => {
      if (p?.visible) {
        el.style.opacity = '1';
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      } else {
        el.style.opacity = '0';
      }
    };
    root.querySelectorAll<HTMLElement>('.eu-tm-hotspot[data-id]').forEach((el) => {
      place(el, f.markers.get(el.dataset['id'] ?? ''));
    });
    const labels = this.showLabels();
    root.querySelectorAll<HTMLElement>('.eu-tm-route-tag[data-key]').forEach((el) => {
      place(el, labels ? f.zoneLabels.get(el.dataset['key'] ?? '') : undefined);
    });

    const callout = this.calloutRef()?.nativeElement;
    const leader = this.leaderRef()?.nativeElement;
    if (!callout || !leader) return;
    const id = this.displayedId();
    const pt = id ? f.markers.get(id) : undefined;
    if (!pt?.visible) {
      callout.style.opacity = '0';
      leader.style.opacity = '0';
      return;
    }
    const { width: w, height: h } = f;
    const cw = callout.offsetWidth || 200;
    const ch = callout.offsetHeight || 52;
    const hasRuler = this.elevationRuler();
    const topRightChrome = !this.headerSpec() && !this.heading() && !this.subtitle() && (this.controls() || this.fullscreen());
    const rightPad = hasRuler ? 84 : 14;
    const fitsRight = pt.x + 48 + cw <= w - rightPad;
    const fitsLeft = pt.x - 48 - cw >= 14;
    const flipLeft = !fitsRight && fitsLeft ? true : pt.x > w * 0.56;
    const dx = flipLeft ? -52 : 52;
    const topPad = !flipLeft && topRightChrome ? 50 : 14;
    const dy = pt.y < topPad + 72 ? 36 : -40;
    const maxBx = Math.max(14, w - cw - rightPad);
    const bx = Math.max(14, Math.min(maxBx, flipLeft ? pt.x + dx - cw : pt.x + dx));
    const by = Math.max(topPad, Math.min(h - ch - 14, pt.y + dy - ch * 0.5));
    const attachX = flipLeft ? bx + cw : bx;
    const attachY = by + ch * 0.5;
    const elbowX = flipLeft ? attachX + 16 : attachX - 16;
    callout.style.opacity = '1';
    leader.style.opacity = '1';
    callout.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
    leader.setAttribute(
      'd',
      `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)} L ${elbowX.toFixed(1)} ${attachY.toFixed(1)} L ${attachX.toFixed(1)} ${attachY.toFixed(1)}`,
    );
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
    this.setSelected(this.selectedMarkerId() === id ? null : id);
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
        const markerSkin = this.markerColor();
        const color =
          markerSkin && (!m.tone || m.tone === 'amber')
            ? topoParseColor(markerSkin, tokens.accent)
            : this.toneColor(m.tone ?? 'accent', tokens);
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
