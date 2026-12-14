import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  EvaSystemMapData,
  SYSTEM_MAP_FLICKER_STEPS,
  SYSTEM_MAP_PACKET_STEPS,
  SYSTEM_MAP_STEP_MS,
  SYSTEM_MAP_VERDICT_EN,
  SYSTEM_MAP_VERDICT_JP,
  SYSTEM_MAP_STATUS_WORD,
  SystemMapBar,
  SystemMapFileLine,
  SystemMapGroup,
  SystemMapLayout,
  SystemMapLayoutResult,
  SystemMapLink,
  SystemMapNode,
  SystemMapPlaced,
  SystemMapPlate,
  SystemMapStatus,
  systemMapBarPoints,
  systemMapBars,
  systemMapFileLines,
  systemMapFit,
  systemMapHash,
  systemMapLayout,
  systemMapLerp,
  systemMapNameOf,
  systemMapRound,
  systemMapSlabPoints,
} from './system-map-model';
import { EvaSfxService } from '../sfx/eva-sfx.service';

/** Медиа-запрос, при котором карта не движется. */
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

/** Вид группы-рамки для шаблона. */
interface FrameView {
  id: string;
  label: string;
  points: string;
  labelX: number;
  labelY: number;
  anchor: 'start' | 'end';
}

/** Вид полосы связи для шаблона. */
interface BarView {
  key: string;
  state: SystemMapBar['state'];
  bar: SystemMapBar;
  /** обычная полоса (ok / warn) */
  points?: string;
  /** пунктирный след (offline) */
  trace?: { x1: number; y1: number; x2: number; y2: number };
  /** два обрубка при разрыве */
  severed?: { first: string; second: string };
}

/** Вид метки связи. */
interface LinkLabelView {
  key: string;
  state: SystemMapBar['state'];
  text: string;
  x: number;
  y: number;
  w: number;
}

/** Вид слэба или ядра. */
interface SlabView {
  id: string;
  placed: SystemMapPlaced;
  name: string;
  aria: string;
  kind: string | null;
  points: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  labelX: number;
  labelY: number;
  labelFs: string;
  hasValue: boolean;
  value: string;
  valueY: number;
  valueFs: string;
  blocks: { x: number; y: number; w: number; h: number }[];
  verdict: string | null;
  verdictBox: { x: number; y: number; w: number; h: number; fs: string; a: string; b: string; by: number } | null;
  verdictMark: { x: number; y: number; text: string } | null;
}

/** Вид строки файлового блока. */
interface FileLineView {
  key: string;
  x: number;
  y: number;
  fs: string;
  strong: boolean;
  text: string;
}

/**
 * Карта системы: плоские срезанные слэбы, связи толстыми полосами, центральная
 * плашка и файловый блок. Раскладки `triad`, `clusters`, `ring` и `auto`.
 *
 * ```html
 * <eva-system-map [nodes]="data.nodes" [links]="data.links" [center]="data.center"
 *   [plate]="data.plate" layout="triad" (nodeSelect)="onPick($event)" />
 * ```
 *
 * Анимация ступенчатая: пакеты бегут по живым полосам, а при смене статуса
 * слэб мерцает между старым и новым цветом. Часы — rAF, работают только в
 * видимой вкладке, на экране и без `prefers-reduced-motion`; всё очищается
 * при уничтожении компонента.
 */
@Component({
  selector: 'eva-system-map',
  template: `
    <div class="eu-sysmap" [attr.data-layout]="L().kind" [attr.data-compact]="compact() ? '' : null">
      <svg
        class="eu-sysmap-svg"
        role="group"
        [attr.viewBox]="viewBox()"
        [attr.aria-label]="ariaLabel()"
        [style.min-width.px]="minWidth()"
      >
        @for (f of frames(); track f.id) {
          <g class="eu-sm-group">
            <polygon class="eu-sm-group-frame" [attr.points]="f.points" />
            <text class="eu-sm-group-label" [attr.x]="f.labelX" [attr.y]="f.labelY" [attr.text-anchor]="f.anchor">{{ f.label }}</text>
          </g>
        }

        @for (b of barViews(); track b.key) {
          @switch (b.state) {
            @case ('offline') {
              <line class="eu-sm-trace" [attr.x1]="b.trace!.x1" [attr.y1]="b.trace!.y1" [attr.x2]="b.trace!.x2" [attr.y2]="b.trace!.y2" />
            }
            @case ('severed') {
              <g class="eu-sm-bar" data-state="severed">
                <polygon [attr.points]="b.severed!.first" />
                <polygon [attr.points]="b.severed!.second" />
              </g>
            }
            @default {
              <polygon class="eu-sm-bar" [attr.data-state]="b.state" [attr.points]="b.points" />
            }
          }
        }

        @if (live()) {
          @for (b of barViews(); track b.key) {
            @if (packetOf(b); as p) {
              <rect
                class="eu-sm-packet"
                [attr.data-state]="b.state"
                [attr.x]="p.x"
                [attr.y]="p.y"
                [attr.width]="p.size"
                [attr.height]="p.size"
              />
            }
          }
        }

        @for (l of linkLabels(); track l.key) {
          <g class="eu-sm-link-label" [attr.data-state]="l.state">
            <rect [attr.x]="l.x" [attr.y]="l.y" [attr.width]="l.w" height="14" />
            <text [attr.x]="l.x + l.w / 2" [attr.y]="l.y + 10.2" text-anchor="middle" style="--fs: 9">{{ l.text }}</text>
          </g>
        }

        @for (s of slabs(); track s.id) {
          @if (s.placed.core) {
            <g
              class="eu-sm-core"
              [attr.data-status]="shownStatus(s.placed)"
              [attr.data-selected]="selected() === s.id ? '' : null"
              role="button"
              tabindex="0"
              [attr.aria-pressed]="selected() === s.id"
              [attr.aria-label]="s.aria"
              (click)="choose(s.id)"
              (keydown)="onKey($event, s.id)"
            >
              <rect class="eu-sm-core-shape" [attr.x]="s.x - s.w / 2" [attr.y]="s.y - s.h / 2" [attr.width]="s.w" [attr.height]="s.h" />
              <text class="eu-sm-core-label" [attr.x]="s.x" [attr.y]="s.labelY" text-anchor="middle" [style.--fs]="s.labelFs">{{ s.label }}</text>
            </g>
          } @else {
            <g
              class="eu-sm-slab"
              [attr.data-status]="shownStatus(s.placed)"
              [attr.data-kind]="s.kind"
              [attr.data-selected]="selected() === s.id ? '' : null"
              role="button"
              tabindex="0"
              [attr.aria-pressed]="selected() === s.id"
              [attr.aria-label]="s.aria"
              (click)="choose(s.id)"
              (keydown)="onKey($event, s.id)"
            >
              <polygon class="eu-sm-slab-shape" [attr.points]="s.points" />
              @if (s.blocks.length) {
                <g class="eu-sm-breach" aria-hidden="true">
                  @for (bl of s.blocks; track $index) {
                    <rect [attr.x]="bl.x" [attr.y]="bl.y" [attr.width]="bl.w" [attr.height]="bl.h" />
                  }
                </g>
              }
              <text class="eu-sm-slab-label" [attr.x]="s.labelX" [attr.y]="s.labelY" text-anchor="middle" [style.--fs]="s.labelFs">{{ s.label }}</text>
              @if (s.hasValue) {
                <text class="eu-sm-slab-value" [attr.x]="s.labelX" [attr.y]="s.valueY" text-anchor="middle" [style.--fs]="s.valueFs">{{ s.value }}</text>
              }
              @if (s.verdictBox; as vb) {
                <g class="eu-sm-verdict" [attr.data-verdict]="s.verdict" aria-hidden="true">
                  <rect [attr.x]="vb.x" [attr.y]="vb.y" [attr.width]="vb.w" [attr.height]="vb.h" />
                  <text [attr.x]="vb.x + vb.w / 2" [attr.y]="vb.y + vb.h * 0.42" text-anchor="middle" [style.--fs]="vb.fs">{{ vb.a }}</text>
                  <text [attr.x]="vb.x + vb.w / 2" [attr.y]="vb.by" text-anchor="middle" [style.--fs]="vb.fs">{{ vb.b }}</text>
                </g>
              }
              @if (s.verdictMark; as vm) {
                <text class="eu-sm-verdict-mark" [attr.data-verdict]="s.verdict" [attr.x]="vm.x" [attr.y]="vm.y" text-anchor="end" style="--fs: 10">{{ vm.text }}</text>
              }
            </g>
          }
        }

        <g class="eu-sm-file" [attr.data-selected]="selected() ? '' : null">
          @for (ln of fileViews(); track ln.key) {
            <text [attr.x]="ln.x" [attr.y]="ln.y" [attr.data-strong]="ln.strong ? '' : null" [style.--fs]="ln.fs">{{ ln.text }}</text>
          }
        </g>

        @if (title(); as t) {
          <g class="eu-sm-title">
            <text class="eu-sm-title-jp" [attr.x]="t.x" [attr.y]="t.y" text-anchor="end" [style.--fs]="t.fs">{{ t.text }}</text>
            @if (t.result; as r) {
              <g class="eu-sm-result" [attr.data-tone]="r.tone">
                <rect [attr.x]="r.rx" [attr.y]="r.y" [attr.width]="r.w" [attr.height]="r.h" />
                <text [attr.x]="r.tx" [attr.y]="r.ty" text-anchor="middle" [style.--fs]="r.fs">{{ r.label }}</text>
              </g>
            }
          </g>
        }
      </svg>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-system-map' },
})
export class EvaSystemMapComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sfx = inject(EvaSfxService);

  /** Узлы карты. */
  readonly nodes = input.required<SystemMapNode[]>();
  /** Связи между узлами. */
  readonly links = input<SystemMapLink[]>([]);
  /** Группы (рамки кластеров). */
  readonly groups = input<SystemMapGroup[] | undefined>(undefined);
  /** Идентификатор узла, нарисованного центральной плашкой. */
  readonly center = input<string | undefined>(undefined);
  /** Центральная табличка: код, файл, заголовок, результат. */
  readonly plate = input<SystemMapPlate | undefined>(undefined);
  /** Раскладка; `auto` выбирается по данным. */
  readonly layout = input<SystemMapLayout>('auto');
  /** Укороченная рамка и файловый блок для карточки на дашборде. */
  readonly compact = input(false);
  /** Пакеты на живых полосах и мерцание статусов (по умолчанию включено). */
  readonly animate = input(true);
  /** Минимальный масштаб (px на единицу viewBox); ниже карта скроллится по горизонтали. */
  readonly minScale = input(0.62);
  /** Подпись для доступности; по умолчанию строится из данных. */
  readonly label = input<string>('');
  /** Выбранный узел (`[(selected)]`, id или null). */
  readonly selected = model<string | null>(null);
  /** Выбор узла: сам узел или null при снятии выбора. */
  readonly nodeSelect = output<SystemMapNode | null>();

  /** Включены ли движения: анимация разрешена и нет `prefers-reduced-motion`. */
  private readonly reduced = signal(true);
  protected readonly live = computed(() => this.animate() && !this.reduced());
  /** Квантованные часы (шаг `SYSTEM_MAP_STEP_MS`); меняются только при `live`. */
  private readonly clock = signal(0);
  /** Статусы с прошлого раза, для мерцания при смене. */
  private readonly prevStatus = new Map<string, SystemMapStatus>();
  /** Текущие мерцания: от какого статуса и с какого шага. */
  private readonly flicker = new Map<string, { from: SystemMapStatus; at: number }>();

  /** Раскладка в координатах viewBox. */
  protected readonly L = computed<SystemMapLayoutResult>(() =>
    systemMapLayout(this.data(), this.compact()),
  );

  private readonly data = computed<EvaSystemMapData>(() => ({
    nodes: this.nodes(),
    links: this.links(),
    groups: this.groups(),
    center: this.center(),
    plate: this.plate(),
    layout: this.layout(),
  }));

  protected readonly viewBox = computed(() => {
    const vb = this.L().vb;
    return `${systemMapRound(vb.x)} ${systemMapRound(vb.y)} ${systemMapRound(vb.w)} ${systemMapRound(vb.h)}`;
  });

  protected readonly minWidth = computed(() => Math.round(this.L().vb.w * this.minScale()));

  protected readonly ariaLabel = computed(() => {
    const plate = this.plate();
    return this.label() || (plate?.title ? `System map ${plate.title}` : `System map, ${this.nodes().length} nodes`);
  });

  protected readonly frames = computed<FrameView[]>(() =>
    this.L().frames.map((f) => {
      const c = 10;
      const pts = [
        [f.x, f.y],
        [f.x + f.w - c, f.y],
        [f.x + f.w, f.y + c],
        [f.x + f.w, f.y + f.h],
        [f.x + c, f.y + f.h],
        [f.x, f.y + f.h - c],
      ]
        .map(([x, y]) => `${systemMapRound(x ?? 0)},${systemMapRound(y ?? 0)}`)
        .join(' ');
      return {
        id: f.id,
        label: f.label,
        points: pts,
        labelX: systemMapRound(f.right ? f.x + f.w - 2 : f.x + 2),
        labelY: systemMapRound(f.y - 5),
        anchor: f.right ? 'end' : 'start',
      };
    }),
  );

  protected readonly bars = computed(() => systemMapBars(this.links(), this.L().placed, this.L().bar));

  /** Полосы: точки обычной, обрубки разрыва или пунктирный след. */
  protected readonly barViews = computed<BarView[]>(() =>
    this.bars().map((bar): BarView => {
      if (bar.state === 'offline') {
        return {
          key: bar.key,
          state: bar.state,
          bar,
          trace: {
            x1: systemMapRound(bar.vis.a.x),
            y1: systemMapRound(bar.vis.a.y),
            x2: systemMapRound(bar.vis.b.x),
            y2: systemMapRound(bar.vis.b.y),
          },
        };
      }
      if (bar.state === 'severed') {
        const { vis, full, hw } = bar;
        const len = Math.hypot(vis.b.x - vis.a.x, vis.b.y - vis.a.y);
        const kindTriad = this.L().kind === 'triad';
        const gap =
          Math.min(Math.max(18, len * (kindTriad ? 0.46 : 0.3)), Math.max(6, len - 10)) / Math.max(len, 1);
        const g0 = systemMapLerp(vis, 0.5 - gap / 2);
        const g1 = systemMapLerp(vis, 0.5 + gap / 2);
        // дальний обрубок немного сходит с линии: сломан, а не только перекрашен
        const dx = vis.b.x - vis.a.x;
        const dy = vis.b.y - vis.a.y;
        const off = Math.min(3, hw * 0.5) / Math.max(len, 1);
        const shift = { x: -dy * off, y: dx * off };
        const s = hw * 1.4;
        return {
          key: bar.key,
          state: bar.state,
          bar,
          severed: {
            first: systemMapBarPoints(full.a, g0, hw, 0, s),
            second: systemMapBarPoints(
              { x: g1.x + shift.x, y: g1.y + shift.y },
              { x: full.b.x + shift.x, y: full.b.y + shift.y },
              hw,
              s,
              0,
            ),
          },
        };
      }
      return {
        key: bar.key,
        state: bar.state,
        bar,
        points: systemMapBarPoints(bar.full.a, bar.full.b, bar.hw),
      };
    }),
  );

  protected readonly linkLabels = computed<LinkLabelView[]>(() =>
    this.bars()
      .filter((b) => !!b.link.label)
      .map((bar) => {
        const label = bar.link.label ?? '';
        const m = systemMapLerp(bar.vis, 0.5);
        const fs = 9;
        const w = label.length * fs * 0.62 + 8;
        return {
          key: `l-${bar.key}`,
          state: bar.state,
          text: label,
          x: systemMapRound(m.x - w / 2),
          y: systemMapRound(m.y - 7),
          w: systemMapRound(w),
        };
      }),
  );

  /** Слэбы и ядро с предвычисленной геометрией. */
  protected readonly slabs = computed<SlabView[]>(() => {
    const big = this.L().kind === 'triad';
    const compact = this.compact();
    return this.L().placed.map((p): SlabView => {
      const n = p.node;
      const name = systemMapNameOf(n);
      const aria = `${name}, ${SYSTEM_MAP_STATUS_WORD[p.status].toLowerCase()}${
        n.verdict ? `, ${SYSTEM_MAP_VERDICT_EN[n.verdict].toLowerCase()}` : ''
      }${n.value ? `, ${n.value}` : ''}`;
      const base = {
        id: n.id,
        placed: p,
        name,
        aria,
        kind: n.kind ?? null,
        verdict: n.verdict ?? null,
        x: systemMapRound(p.x),
        y: systemMapRound(p.y),
        w: systemMapRound(p.w),
        h: systemMapRound(p.h),
        value: n.value ?? '',
      };
      if (p.core) {
        return {
          ...base,
          points: '',
          label: systemMapFit(name, p.w - 14, p.fs, 0.56),
          labelX: systemMapRound(p.x),
          labelY: systemMapRound(p.y + p.fs * 0.36),
          labelFs: String(p.fs),
          hasValue: false,
          valueY: 0,
          valueFs: '0',
          blocks: [],
          verdictBox: null,
          verdictMark: null,
        };
      }
      const hasValue = !!n.value && p.h >= p.fs * 2.3;
      const ly = hasValue ? p.y - p.fs * 0.12 : p.y + p.fs * 0.36;
      const vfs = big ? 12 : Math.max(8.5, p.fs * 0.74);
      // подпись уходит от срезанного угла, чтобы читаться в сплошной части
      const lift = big && p.cuts.length === 1 ? (p.cuts[0]?.startsWith('t') ? p.h * 0.1 : -p.h * 0.1) : 0;
      const blocks =
        p.status === 'fail' && big
          ? Array.from({ length: 9 }, (_, i) => {
              const h = systemMapHash(`${n.id}/${i}`);
              const bw = 9 + (h % 4) * 6;
              const bh = 7;
              return {
                x: systemMapRound(p.x - p.w / 2 + ((((h >>> 3) % 1000) / 1000) * (p.w - bw))),
                // в полосах над и под подписью, никогда поперёк неё
                y: systemMapRound(
                  i % 2 === 0
                    ? p.y - p.h / 2 + 6 + (((h >>> 13) % 1000) / 1000) * (p.h * 0.22)
                    : p.y + p.h * 0.24 + (((h >>> 13) % 1000) / 1000) * (p.h * 0.2),
                ),
                w: bw,
                h: bh,
              };
            })
          : [];
      const verdictText = n.verdict ? SYSTEM_MAP_VERDICT_JP[n.verdict] : '';
      const chars = Array.from(verdictText);
      let verdictBox: SlabView['verdictBox'] = null;
      let verdictMark: SlabView['verdictMark'] = null;
      if (n.verdict && big && p.verdictSide) {
        const w = compact ? 26 : 30;
        const h = compact ? 50 : 66;
        const gap = 8;
        const x = p.verdictSide === 'right' ? p.x + p.w / 2 + gap : p.x - p.w / 2 - gap - w;
        const fs = compact ? 16 : 20;
        verdictBox = {
          x: systemMapRound(x),
          y: systemMapRound(p.y - p.h / 2),
          w,
          h,
          fs: String(fs),
          a: chars[0] ?? '',
          b: chars[1] ?? '',
          by: systemMapRound(p.y - p.h / 2 + h * 0.42 + fs * 1.08),
        };
      }
      if (n.verdict && !big) {
        verdictMark = {
          x: systemMapRound(p.x + p.w / 2 - 3),
          y: systemMapRound(p.y - p.h / 2 - 3),
          text: verdictText,
        };
      }
      return {
        ...base,
        points: systemMapSlabPoints(p),
        label: systemMapFit(name, p.w - 12, p.fs),
        labelX: systemMapRound(p.x),
        labelY: systemMapRound(ly + lift),
        labelFs: String(p.fs),
        hasValue,
        valueY: systemMapRound(ly + lift + vfs * 1.35),
        valueFs: String(vfs),
        value: hasValue ? systemMapFit(n.value ?? '', p.w - 12, vfs, 0.55) : '',
        blocks,
        verdictBox,
        verdictMark,
      };
    });
  });

  /** Строки файлового блока с координатами. */
  protected readonly fileViews = computed<FileLineView[]>(() => {
    const file = this.L().file;
    const lines: SystemMapFileLine[] = systemMapFileLines(this.nodes(), this.selected(), this.plate()).slice(
      0,
      file.max + 1,
    );
    return lines.map((l, i): FileLineView => {
      const fs = i === 0 ? file.fs * 1.45 : file.fs;
      return {
        key: l.k,
        x: systemMapRound(file.x),
        y: systemMapRound(file.y + (i === 0 ? 0 : file.fs * 0.5 + i * file.fs * 1.22)),
        fs: String(fs),
        strong: !!l.strong,
        text: systemMapFit(l.text, file.width, fs, 0.55),
      };
    });
  });

  /** Заголовок и блок результата. */
  protected readonly title = computed(() => {
    const plate = this.plate();
    const t = this.L().title;
    if (!plate?.title || !t) return null;
    const compact = this.compact();
    const result = plate.result;
    let r: { rx: number; y: number; w: number; h: number; tx: number; ty: number; fs: string; label: string; tone: SystemMapStatus } | null = null;
    if (result) {
      const fs = compact ? 12 : 13;
      const y = t.y + (compact ? 12 : 16);
      const w = Math.max(56, result.label.length * fs * 0.78 + 16);
      const h = fs * 1.9;
      r = {
        rx: systemMapRound(t.x - w),
        y: systemMapRound(y),
        w: systemMapRound(w),
        h: systemMapRound(h),
        tx: systemMapRound(t.x - w / 2),
        ty: systemMapRound(y + h * 0.68),
        fs: String(fs),
        label: result.label,
        tone: result.tone ?? 'ok',
      };
    }
    return {
      x: systemMapRound(t.x),
      y: systemMapRound(t.y),
      fs: String(t.fs),
      text: plate.title,
      result: r,
    };
  });

  /** Вид статуса с учётом мерцания: в окне мерцания показываем прежний цвет. */
  protected shownStatus(p: SystemMapPlaced): SystemMapStatus {
    if (!this.live()) return p.status;
    const fl = this.flicker.get(p.node.id);
    if (!fl) return p.status;
    const age = this.clock() - fl.at;
    return age >= 0 && age < SYSTEM_MAP_FLICKER_STEPS && age % 2 === 0 ? fl.from : p.status;
  }

  /** Положение пакета на полосе в текущий шаг или null, если пакета нет. */
  protected packetOf(view: BarView): { x: number; y: number; size: number } | null {
    if (!this.live()) return null;
    if (view.state !== 'ok' && view.state !== 'warn') return null;
    const bar = view.bar;
    const cycle = SYSTEM_MAP_PACKET_STEPS + 4;
    const step = Math.floor(this.clock() / 2) + bar.phase;
    const pos = step % cycle;
    if (pos >= SYSTEM_MAP_PACKET_STEPS) return null;
    if (view.state === 'warn' && Math.floor(step / cycle) % 2 === 1) return null;
    const p = systemMapLerp(bar.vis, (pos + 1) / (SYSTEM_MAP_PACKET_STEPS + 1));
    const s = bar.hw * 1.1;
    return { x: systemMapRound(p.x - s / 2), y: systemMapRound(p.y - s / 2), size: systemMapRound(s) };
  }

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia(REDUCE_QUERY);
      this.reduced.set(mq.matches);
      const onChange = (): void => this.reduced.set(mq.matches);
      mq.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => mq.removeEventListener('change', onChange));
    }

    // мерцание: запоминаем смену статуса на текущем шаге часов
    effect(() => {
      const nodes = this.nodes();
      const now = untracked(() => this.clock());
      for (const n of nodes) {
        const s = n.status ?? 'ok';
        const was = this.prevStatus.get(n.id);
        if (was && was !== s) this.flicker.set(n.id, { from: was, at: now });
        this.prevStatus.set(n.id, s);
      }
    });

    // часы: rAF только на экране, в видимой вкладке и при включённом движении
    effect((onCleanup) => {
      if (!this.live()) return;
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
        const step = Math.floor(performance.now() / SYSTEM_MAP_STEP_MS);
        if (step !== last) {
          last = step;
          this.clock.set(step);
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

  /** Выбор узла кликом или повторным кликом (снимает выбор). */
  protected choose(id: string): void {
    const node = this.nodes().find((n) => n.id === id);
    if (!node) return;
    const next = this.selected() === id ? null : id;
    this.sfx.play('click');
    this.selected.set(next);
    this.nodeSelect.emit(next ? node : null);
  }

  /** Enter и пробел выбирают узел с клавиатуры. */
  protected onKey(e: Event, id: string): void {
    if (!(e instanceof KeyboardEvent)) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.choose(id);
    }
  }
}
