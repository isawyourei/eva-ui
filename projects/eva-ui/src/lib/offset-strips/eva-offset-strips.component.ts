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
  signal,
  viewChild,
} from '@angular/core';
import type { EvaSyncModel } from '../sync/eva-sync-model';
import {
  EVA_SYNC_EMPTY_FRAME,
  type EvaSyncChannel,
  type EvaSyncFrame,
  type EvaSyncState,
  evaClamp,
  evaSigned,
  evaWorstState,
} from '../sync/eva-sync.model';

/* геометрия, единицы viewBox; та же шкала 1000 единиц, что у графика и осциллографа в блоке */
const STRIP0 = 24;
const ROW = 46;
const SH = 36;
const WIDE = { W: 1000, LABEL_W: 98, VAL_W: 76, TAG_W: 174, TAG_GAP: 14 };
/** Ниже этой ширины (px) рисунок в 1000 единиц уменьшил бы шрифт меньше 7 px: тогда раскладка в 1 единицу = 1 px. */
const COMPACT_BELOW = 560;
const SHORT_TAG: Record<EvaSyncState, string> = { lock: 'LOCK', drift: 'DRIFT', out: 'OUT' };

/** Подпись состояния: текст и японская приписка. */
export interface EvaOffsetStripTag {
  label: string;
  jp?: string;
}

/** Подписи тегов по состояниям; не заданные берутся по умолчанию. */
export type EvaOffsetStripTags = Partial<Record<EvaSyncState, EvaOffsetStripTag>>;

const DEFAULT_TAGS: Record<EvaSyncState, EvaOffsetStripTag> = {
  lock: { label: 'LOCK', jp: '同期' },
  drift: { label: 'DRIFT', jp: '偏差' },
  out: { label: 'OUT OF PHASE', jp: '位相逸脱' },
};

let stripsSeq = 0;

/**
 * История смещений: полоса на канал, где смещение за последние секунды против полосы допуска
 * (внутри и вне допуска окрашены по-разному), текущее значение и ступенчатый тег состояния.
 * На узком экране раскладка пересчитывается в пиксели, чтобы подписи сохраняли размер.
 * `<eva-offset-strips [channels]="channels" [frame]="frame" [history]="12" />`.
 */
@Component({
  selector: 'eva-offset-strips',
  template: `
    <svg
      #svg
      data-bloom
      class="eu-sync-svg eu-sync-part eu-sync-strips"
      [attr.viewBox]="'0 0 ' + layout().W + ' ' + layout().height"
      [attr.data-state]="state()"
      [attr.data-compact]="layout().compact ? '' : null"
      role="img"
      [attr.aria-label]="label()"
    >
      <defs>
        @for (c of channels(); track c.id; let k = $index) {
          <clipPath [attr.id]="uid + '-in-' + k">
            <rect [attr.x]="layout().TX0" [attr.y]="bandTop(k)" [attr.width]="layout().TX1 - layout().TX0" [attr.height]="bandBot(k) - bandTop(k)" />
          </clipPath>
          <clipPath [attr.id]="uid + '-out-' + k">
            <path [attr.d]="outClip(k)" />
          </clipPath>
        }
      </defs>
      @if (caption()) {
        <text class="eu-sync-cap" x="0" [attr.y]="strip0 - 12">{{ caption() }}@if (captionJp() && !layout().compact) {<tspan class="eu-sync-cap-jp">{{ ' ' + captionJp() }}</tspan>}</text>
      }
      @if (showUnit()) {
        <text class="eu-sync-unit" [attr.x]="layout().TX1" [attr.y]="strip0 - 12" text-anchor="end">{{ unitText() }}</text>
      }
      @for (c of channels(); track c.id; let k = $index) {
        <g class="eu-sync-row" [attr.data-state]="stateOf(c.id)">
          @if (showLabels()) {
            <text class="eu-sync-lbl" x="0" [attr.y]="strip(k) + stripMid + 4">{{ c.label }}</text>
          }
          <rect class="eu-sync-strip" [attr.x]="layout().TX0" [attr.y]="strip(k)" [attr.width]="layout().TX1 - layout().TX0" [attr.height]="SH" />
          <rect class="eu-sync-band" [attr.x]="layout().TX0" [attr.y]="bandTop(k)" [attr.width]="layout().TX1 - layout().TX0" [attr.height]="bandBot(k) - bandTop(k)" />
          <line class="eu-sync-zero" [attr.x1]="layout().TX0" [attr.x2]="layout().TX1" [attr.y1]="strip(k) + stripMid" [attr.y2]="strip(k) + stripMid" />
          <line class="eu-sync-edge" [attr.x1]="layout().TX0" [attr.x2]="layout().TX1" [attr.y1]="bandTop(k)" [attr.y2]="bandTop(k)" />
          <line class="eu-sync-edge" [attr.x1]="layout().TX0" [attr.x2]="layout().TX1" [attr.y1]="bandBot(k)" [attr.y2]="bandBot(k)" />
          <path class="eu-sync-hist" data-sync-hist-in="" [attr.clip-path]="'url(#' + uid + '-in-' + k + ')'" [attr.d]="histPaths()[k] ?? null" />
          <path class="eu-sync-hist" data-out="" data-sync-hist-out="" [attr.clip-path]="'url(#' + uid + '-out-' + k + ')'" [attr.d]="histPaths()[k] ?? null" />
          <line class="eu-sync-now" [attr.x1]="layout().TX1" [attr.x2]="layout().TX1" [attr.y1]="strip(k) - 2" [attr.y2]="strip(k) + SH + 2" />
          @if (showValues()) {
            <text class="eu-sync-val" [attr.x]="layout().valX" [attr.y]="strip(k) + stripMid + 5" text-anchor="end">{{ valueText(c.id) }}</text>
          }
          @if (showTags()) {
            @let tag = tagFor(c.id);
            <g class="eu-sync-tag" data-bloom-skip>
              <rect [attr.x]="layout().tagX" [attr.y]="strip(k) + 1" [attr.width]="layout().W - layout().tagX - 1" [attr.height]="SH - 2" />
              <text [attr.x]="layout().tagX + (layout().compact ? 7 : 10)" [attr.y]="strip(k) + stripMid + 4">{{ tag.label }}@if (tag.jp) {<tspan class="eu-sync-tag-jp">{{ ' ' + tag.jp }}</tspan>}</text>
            </g>
          }
        </g>
      }
      @if (showTimeAxis()) {
        @for (t of timeTicks(); track t.s) {
          <g>
            <line class="eu-sync-tick" [attr.x1]="t.x" [attr.x2]="t.x" [attr.y1]="t.y" [attr.y2]="t.y + 5" />
            <text class="eu-sync-num" [attr.data-zero]="t.s === 0 ? '' : null" [attr.x]="t.x" [attr.y]="t.y + 18" [attr.text-anchor]="t.anchor">{{ t.label }}</text>
          </g>
        }
      }
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-offset-strips', style: 'display: block' },
})
export class EvaOffsetStripsComponent {
  /** Каналы: одна полоса на каждый. */
  readonly channels = input<readonly EvaSyncChannel[]>([]);
  /** Текущий кадр данных: смещения, состояния и история по id. */
  readonly frame = input<EvaSyncFrame>(EVA_SYNC_EMPTY_FRAME);
  /** Модель синхронизации: если задана, кадр берётся из неё, а `frame` игнорируется; часть сама подключается к видимости. */
  readonly model = input<EvaSyncModel | null>(null);
  /** Предел, градусы: за ним канал вне фазы. */
  readonly threshold = input<number>(30);
  /** Шкала смещения от -range до +range, градусы. */
  readonly range = input<number>(90);
  /** Секунды истории на экране. */
  readonly history = input<number>(12);
  /** Подпись в левом верхнем углу; `null` или пусто — скрыть. */
  readonly caption = input<string | null>('OFFSET HISTORY');
  /** Вторичная подпись; на узком экране скрывается. */
  readonly captionJp = input<string | null>('位相偏差履歴');
  /** Текст в правом верхнем углу полос; `undefined` — «±range° · LAST history s», `null` или пусто — скрыть. */
  readonly unit = input<string | null | undefined>(undefined);
  /** Подписи каналов слева. */
  readonly showLabels = input<boolean>(true);
  /** Текущее значение справа от каждой полосы. */
  readonly showValues = input<boolean>(true);
  /** Ступенчатый тег состояния в правом крае. */
  readonly showTags = input<boolean>(true);
  /** Ось времени под последней полосой. */
  readonly showTimeAxis = input<boolean>(true);
  /** Подписи тегов по состояниям. */
  readonly tags = input<EvaOffsetStripTags>({});
  /** Доступное имя; по умолчанию собирается из подписи, каналов и предела. */
  readonly ariaLabel = input<string>('');

  /** Кадр: из модели, если она задана, иначе из input `frame`. */
  protected readonly currentFrame = computed<EvaSyncFrame>(() => this.model()?.frame() ?? this.frame());

  protected readonly SH = SH;
  protected readonly strip0 = STRIP0;
  protected readonly stripMid = SH / 2;
  protected readonly uid = `eva-strips-${++stripsSeq}`;

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  /** Измеренная ширина svg в px; `null` до первого замера. */
  private readonly boxW = signal<number | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    /* подключение к модели: цикл работает, пока часть на экране */
    effect((onCleanup) => {
      const m = this.model();
      if (!m) return;
      onCleanup(m.observe(host.nativeElement));
    });
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const el = this.svg().nativeElement;
      const ro = new ResizeObserver(([e]) => this.boxW.set(Math.round(e.contentRect.width)));
      ro.observe(el);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }

  /** Раскладка: в узком режиме (меньше 560 px) — 1 единица на 1 px и короткие теги. */
  protected readonly layout = computed(() => {
    const measured = this.boxW();
    const compact = measured !== null && measured > 0 && measured < COMPACT_BELOW;
    const d = compact
      ? { W: Math.max(measured ?? 0, 300), LABEL_W: 58, VAL_W: 58, TAG_W: 58, TAG_GAP: 8 }
      : WIDE;
    const showTags = this.showTags();
    const n = this.channels().length;
    const tagX = showTags ? d.W - d.TAG_W : d.W;
    const valX = showTags ? tagX - d.TAG_GAP : d.W;
    const TX0 = this.showLabels() ? d.LABEL_W : 0;
    const TX1 = this.showValues() ? valX - d.VAL_W : tagX - (showTags ? d.TAG_GAP : 0);
    const height = STRIP0 + n * ROW + (this.showTimeAxis() ? 26 : 0);
    return { compact, W: d.W, tagX, valX, TX0, TX1, height };
  });

  /** Половина полосы допуска в единицах viewBox. */
  private readonly half = computed<number>(() => (Math.min(this.threshold(), this.range()) / this.range()) * (SH / 2));

  /** Худшее состояние канала: общее для всей части (`data-state`). */
  protected readonly state = computed<EvaSyncState>(() =>
    evaWorstState(this.channels().map((c) => this.currentFrame().states[c.id] ?? 'lock')),
  );

  protected readonly label = computed<string>(() => {
    if (this.ariaLabel()) return this.ariaLabel();
    return `${this.caption() || 'Offset history'}: ${this.channels().length} channels over the last ${this.history()} seconds, limit ±${this.threshold()} degrees`;
  });

  /** Пути истории по каналам: разрыв, если скачок больше 180°. */
  protected readonly histPaths = computed<string[]>(() => {
    const f = this.currentFrame();
    const { TX0, TX1 } = this.layout();
    const range = this.range();
    return this.channels().map((c, k) => {
      const h = f.history[c.id] ?? [];
      const N = h.length;
      const yc = STRIP0 + k * ROW + SH / 2;
      let d = '';
      let prev = 0;
      for (let j = 0; j < N; j++) {
        const v = h[j];
        const x = TX0 + (j / Math.max(1, N - 1)) * (TX1 - TX0);
        const y = yc - (evaClamp(v, -range, range) / range) * (SH / 2);
        d += `${j === 0 || Math.abs(v - prev) > 180 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
        prev = v;
      }
      return d;
    });
  });

  /** Отметки времени: шаг зависит от длины истории и ширины раскладки. */
  protected readonly timeTicks = computed<{ s: number; x: number; y: number; anchor: string; label: string }[]>(() => {
    const history = this.history();
    const { compact, TX0, TX1 } = this.layout();
    const step = history <= 6 ? (compact ? 2 : 1) : history <= 15 ? (compact ? 6 : 3) : compact ? 10 : 5;
    const y = STRIP0 + this.channels().length * ROW - 6;
    const out: { s: number; x: number; y: number; anchor: string; label: string }[] = [];
    for (let s = 0; s <= history + 1e-9; s += step) {
      const x = TX1 - (s / history) * (TX1 - TX0);
      const anchor = s === 0 ? 'end' : x - TX0 < 12 ? 'start' : 'middle';
      out.push({ s, x, y, anchor, label: s === 0 ? 'NOW' : `−${s} s` });
    }
    return out;
  });

  protected readonly showUnit = computed<boolean>(() => {
    const u = this.unit();
    return u !== null && u !== '';
  });

  protected readonly unitText = computed<string>(() => this.unit() ?? `±${this.range()}° · LAST ${this.history()} s`);

  /** Верхняя граница полосы допуска для канала k. */
  protected bandTop(k: number): number {
    return STRIP0 + k * ROW + SH / 2 - this.half();
  }

  /** Нижняя граница полосы допуска для канала k. */
  protected bandBot(k: number): number {
    return STRIP0 + k * ROW + SH / 2 + this.half();
  }

  /** Верхняя строка полосы k. */
  protected strip(k: number): number {
    return STRIP0 + k * ROW;
  }

  /** Контур «вне допуска»: две области над и под полосой. */
  protected outClip(k: number): string {
    const { TX0, TX1 } = this.layout();
    const s = this.strip(k);
    return `M${TX0} ${s - 2}H${TX1}V${this.bandTop(k)}H${TX0}Z M${TX0} ${this.bandBot(k)}H${TX1}V${s + SH + 2}H${TX0}Z`;
  }

  /** Состояние канала по id; по умолчанию «в фазе». */
  protected stateOf(id: string): EvaSyncState {
    return this.currentFrame().states[id] ?? 'lock';
  }

  /** Текст значения канала: смещение со знаком и градусом, пусто без данных. */
  protected valueText(id: string): string {
    const off = this.currentFrame().offsets[id];
    return off === undefined ? '' : `${evaSigned(off)}°`;
  }

  /** Подпись тега: в узком режиме короткая, если своя не задана. */
  protected tagFor(id: string): EvaOffsetStripTag {
    const st = this.stateOf(id);
    const custom = this.tags()[st];
    const words: EvaOffsetStripTag = { ...DEFAULT_TAGS[st], ...custom };
    const compact = this.layout().compact;
    if (compact) {
      return { label: custom ? words.label : SHORT_TAG[st] };
    }
    return words.jp ? { label: words.label, jp: words.jp } : { label: words.label };
  }
}
