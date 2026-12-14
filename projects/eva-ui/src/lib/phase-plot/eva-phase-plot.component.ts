import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input } from '@angular/core';
import {
  EVA_SYNC_EMPTY_FRAME,
  type EvaSyncChannel,
  type EvaSyncFrame,
  type EvaSyncState,
  evaClamp,
  evaTickLabel,
  evaWorstState,
} from '../sync/eva-sync.model';
import type { EvaSyncModel } from '../sync/eva-sync-model';

/* геометрия, единицы viewBox; блок ставит её рядом с осциллографом в пропорции 470:480 */
/** Ширина viewBox графика фаз. */
export const PHASE_PLOT_W = 470;
/** Высота viewBox графика фаз. */
export const PHASE_PLOT_H = 266;
const FX0 = 16;
const FX1 = 470;
const F_AXIS = 226;
const F_ROW0 = 38;
const F_LEAD = 84;

/**
 * График сходимости фаз: по строке на канал — плоский «хвост», который изгибается к смещению канала
 * на шкале со знаком. В фазе все линии сходятся в ±0; вне фазы расходятся за полосу допуска.
 * `<eva-phase-plot [channels]="channels" [frame]="frame" [threshold]="30" [range]="90" />`.
 */
@Component({
  selector: 'eva-phase-plot',
  template: `
    <svg
      data-bloom
      class="eu-sync-svg eu-sync-part eu-sync-phase"
      [attr.viewBox]="viewBox"
      [attr.data-state]="state()"
      role="img"
      [attr.aria-label]="label()"
    >
      @if (caption()) {
        <text class="eu-sync-cap" x="0" y="12">{{ caption() }}@if (captionJp()) {<tspan class="eu-sync-cap-jp">{{ ' ' + captionJp() }}</tspan>}</text>
      }
      @if (showLimit()) {
        <rect class="eu-sync-band" [attr.x]="fx(-threshold())" [attr.y]="axis - 10" [attr.width]="fx(threshold()) - fx(-threshold())" height="10" />
        <line class="eu-sync-limit" [attr.x1]="fx(-threshold())" [attr.x2]="fx(-threshold())" [attr.y1]="axis - 10" [attr.y2]="axis + 6" />
        <line class="eu-sync-limit" [attr.x1]="fx(threshold())" [attr.x2]="fx(threshold())" [attr.y1]="axis - 10" [attr.y2]="axis + 6" />
      }
      @for (c of channels(); track c.id; let k = $index) {
        <g class="eu-sync-fan-row" [attr.data-state]="stateOf(c.id)">
          @if (showLabels()) {
            <text class="eu-sync-lbl" x="0" [attr.y]="row0 + k * fanPitch() + 4">{{ c.label }}</text>
          }
          <path class="eu-sync-fan" data-sync-fan="" [attr.d]="fanPaths()[k] ?? null"></path>
          <rect class="eu-sync-end" data-sync-end="" [attr.x]="endXs()[k] ?? fx(0) - 3.5" [attr.y]="axis - 3.5" width="7" height="7" />
        </g>
      }
      <line class="eu-sync-axis" [attr.x1]="fx0" [attr.x2]="fx1" [attr.y1]="axis" [attr.y2]="axis" />
      @if (showScale()) {
        @for (t of ticks(); track t.v) {
          <g>
            <line
              class="eu-sync-tick"
              [attr.data-major]="t.major ? '' : null"
              [attr.data-zero]="t.v === 0 ? '' : null"
              [attr.x1]="fx(t.v)"
              [attr.x2]="fx(t.v)"
              [attr.y1]="axis"
              [attr.y2]="axis + (t.v === 0 ? 10 : t.major ? 7 : 4)"
            />
            @if (t.major) {
              <text
                class="eu-sync-num"
                [attr.data-zero]="t.v === 0 ? '' : null"
                [attr.x]="fx(t.v)"
                [attr.y]="axis + 22"
                text-anchor="middle"
              >{{ tickText(t.v) }}</text>
            }
          </g>
        }
      }
      @if (unit()) {
        <text class="eu-sync-unit" [attr.x]="fx1" y="12" text-anchor="end">{{ unit() }}</text>
      }
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-phase-plot', style: 'display: block' },
})
export class EvaPhasePlotComponent {
  /** Каналы: по строке на каждый, порядок задаёт строку. */
  readonly channels = input<readonly EvaSyncChannel[]>([]);
  /** Текущий кадр данных: смещения по id и состояния. */
  readonly frame = input<EvaSyncFrame>(EVA_SYNC_EMPTY_FRAME);
  /** Модель синхронизации: если задана, кадр берётся из неё, а `frame` игнорируется; часть сама подключается к видимости. */
  readonly model = input<EvaSyncModel | null>(null);
  /** Предел, градусы: за ним канал вне фазы; рисуется полоса допуска. */
  readonly threshold = input<number>(30);
  /** Шкала смещения от -range до +range, градусы. */
  readonly range = input<number>(90);
  /** Подпись в левом верхнем углу; `null` или пусто — скрыть. */
  readonly caption = input<string | null>('PHASE CONVERGENCE');
  /** Вторичная подпись после основной. */
  readonly captionJp = input<string | null>('位相収束');
  /** Единица в правом верхнем углу. */
  readonly unit = input<string | null>('OFFSET Δφ °');
  /** Подписи каналов слева от каждой строки. */
  readonly showLabels = input<boolean>(true);
  /** Числа и деления под осью. */
  readonly showScale = input<boolean>(true);
  /** Полоса допуска и её границы. */
  readonly showLimit = input<boolean>(true);
  /** Доступное имя; по умолчанию собирается из подписи и предела. */
  readonly ariaLabel = input<string>('');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    /* подключение к модели: цикл работает, пока часть на экране */
    effect((onCleanup) => {
      const m = this.model();
      if (!m) return;
      onCleanup(m.observe(this.host.nativeElement));
    });
  }

  /** Кадр: из модели, если она задана, иначе из input `frame`. */
  protected readonly currentFrame = computed<EvaSyncFrame>(() => this.model()?.frame() ?? this.frame());

  protected readonly viewBox = `0 0 ${PHASE_PLOT_W} ${PHASE_PLOT_H}`;
  protected readonly axis = F_AXIS;
  protected readonly row0 = F_ROW0;
  protected readonly fx0 = FX0;
  protected readonly fx1 = FX1;

  /** Ширина подписей слева задаёт начало шкалы: 84 с подписями, 16 без них. */
  private readonly lead = computed<number>(() => (this.showLabels() ? F_LEAD : FX0));

  /** Шаг строк: до 24 px, но не больше 136 px на все строки. */
  protected readonly fanPitch = computed<number>(() => {
    const n = this.channels().length;
    return n > 1 ? Math.min(24, 136 / (n - 1)) : 0;
  });

  /** Худшее состояние канала: общее для всей части (`data-state`). */
  protected readonly state = computed<EvaSyncState>(() =>
    evaWorstState(this.channels().map((c) => this.currentFrame().states[c.id] ?? 'lock')),
  );

  /** Деления шкалы: большие через шаг ×2, подписи только у больших. */
  protected readonly ticks = computed<{ v: number; major: boolean }[]>(() => {
    const range = this.range();
    const step = range <= 60 ? 10 : range <= 120 ? 15 : 30;
    const out: { v: number; major: boolean }[] = [];
    for (let v = -range; v <= range + 1e-9; v += step) {
      const r = Math.round(v);
      out.push({ v: r, major: r % (step * 2) === 0 });
    }
    return out;
  });

  /** Координата X смещения (градусы) на шкале, с ограничением диапазоном. */
  protected fx(deg: number): number {
    const range = this.range();
    return (FX0 + FX1) / 2 + (evaClamp(deg, -range, range) / range) * ((FX1 - FX0) / 2);
  }

  /** Пути строк: плоский хвост до изгиба, затем наклон к смещению канала. */
  protected readonly fanPaths = computed<string[]>(() => {
    const f = this.currentFrame();
    const lead = this.lead();
    const pitch = this.fanPitch();
    return this.channels().map((c, k) => {
      const y = F_ROW0 + k * pitch;
      const bend = 150 + k * 6;
      const x = this.fx(f.offsets[c.id] ?? 0);
      return `M${lead} ${y.toFixed(1)}H${bend}L${x.toFixed(1)} ${F_AXIS}`;
    });
  });

  /** X-координаты концов строк (квадраты на оси). */
  protected readonly endXs = computed<number[]>(() => {
    const f = this.currentFrame();
    return this.channels().map((c) => this.fx(f.offsets[c.id] ?? 0) - 3.5);
  });

  protected readonly label = computed<string>(() => {
    if (this.ariaLabel()) return this.ariaLabel();
    return `${this.caption() || 'Phase convergence'}: ${this.channels().length} channels, limit ±${this.threshold()} degrees`;
  });

  /** Состояние канала по id; по умолчанию «в фазе». */
  protected stateOf(id: string): EvaSyncState {
    return this.currentFrame().states[id] ?? 'lock';
  }

  /** Подпись деления: градусы со знаком, ноль — «±0». */
  protected tickText(v: number): string {
    return evaTickLabel(v);
  }
}
