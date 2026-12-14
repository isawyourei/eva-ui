import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input } from '@angular/core';
import {
  EVA_SYNC_EMPTY_FRAME,
  type EvaSyncChannel,
  type EvaSyncFrame,
  type EvaSyncState,
  evaClamp,
  evaTickLabel,
  evaVnoise,
  evaWorstState,
} from '../sync/eva-sync.model';
import type { EvaSyncModel } from '../sync/eva-sync-model';

/* геометрия, единицы viewBox */
/** Ширина viewBox осциллографа. */
export const SCOPE_W = 480;
/** Высота viewBox осциллографа. */
export const SCOPE_H = 266;
const SX0 = 0;
const SX1 = 480;
const SY0 = 30;
const SY1 = 226;
const NUM_Y = 248;
const SCOPE_N = 240;

const MID = (SY0 + SY1) / 2;
const HALF = ((SY1 - SY0) / 2) * 0.74;
const sx = (j: number): number => SX0 + (j / (SCOPE_N - 1)) * (SX1 - SX0);
const phaseAt = (j: number): number => -2 * Math.PI * 2 + (j / (SCOPE_N - 1)) * 4 * Math.PI * 2;
const GRID_X: readonly number[] = Array.from({ length: 9 }, (_, i) => SX0 + (i * (SX1 - SX0)) / 8);
const GRID_Y: readonly number[] = Array.from({ length: 5 }, (_, i) => SY0 + (i * (SY1 - SY0)) / 4);

/** Строит `d` пути по функции отклонения (в долях половины высоты), с ограничением ±1.25. */
function tracePath(deviation: (j: number) => number): string {
  let d = '';
  for (let j = 0; j < SCOPE_N; j++) {
    const y = MID - evaClamp(deviation(j), -1.25, 1.25) * HALF;
    d += `${j ? 'L' : 'M'}${sx(j).toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/** Эталон никогда не двигается. */
const REF_PATH: string = tracePath((j) => Math.sin(phaseAt(j)));

/**
 * Опорный осциллограф: эталон стоит на месте, канал с сохранённой фазой лежит поверх него,
 * дрейфующий канал уезжает вбок, потерянный запутывается. Пока любой канал за пределом, виден плашка тревоги.
 * `<eva-scope [channels]="channels" [frame]="frame" [frequency]="50" />`.
 */
@Component({
  selector: 'eva-scope',
  template: `
    <svg
      data-bloom
      class="eu-sync-svg eu-sync-part eu-sync-scope"
      [attr.viewBox]="viewBox"
      [attr.data-state]="state()"
      role="img"
      [attr.aria-label]="label()"
    >
      @if (caption()) {
        <text class="eu-sync-cap" x="0" y="12">{{ caption() }}@if (captionJp()) {<tspan class="eu-sync-cap-jp">{{ ' ' + captionJp() }}</tspan>}</text>
      }
      <rect class="eu-sync-scope-bg" [attr.x]="sx0" [attr.y]="sy0" [attr.width]="sx1 - sx0" [attr.height]="sy1 - sy0" />
      @if (showGrid()) {
        @for (x of gridX; track $index; let i = $index) {
          <line
            class="eu-sync-grid"
            [attr.data-zero]="i === 4 ? '' : null"
            [attr.x1]="x"
            [attr.x2]="x"
            [attr.y1]="sy0"
            [attr.y2]="sy1"
          />
        }
        @for (y of gridY; track $index; let i = $index) {
          <line
            class="eu-sync-grid"
            [attr.data-zero]="i === 2 ? '' : null"
            [attr.x1]="sx0"
            [attr.x2]="sx1"
            [attr.y1]="y"
            [attr.y2]="y"
          />
        }
      }
      @if (showReference()) {
        <path class="eu-sync-ref" [attr.d]="refPath"></path>
      }
      @for (c of channels(); track c.id; let k = $index) {
        <path
          class="eu-sync-trace"
          data-sync-scope=""
          [attr.data-ch]="k"
          [attr.data-state]="stateOf(c.id)"
          [attr.d]="tracePaths()[k] ?? null"
        ></path>
      }
      <rect class="eu-sync-scope-frame" [attr.x]="sx0" [attr.y]="sy0" [attr.width]="sx1 - sx0" [attr.height]="sy1 - sy0" />
      @if (showScale()) {
        @for (x of gridX; track $index; let i = $index) {
          @if (i % 2 === 0) {
            <text
              class="eu-sync-num"
              [attr.data-zero]="i === 4 ? '' : null"
              [attr.x]="x"
              [attr.y]="numY"
              [attr.text-anchor]="anchorFor(i)"
            >{{ tickText(i) }}</text>
          }
        }
      }
      @if (unit()) {
        <text class="eu-sync-unit" [attr.x]="sx1" y="12" text-anchor="end">{{ unit() }}</text>
      }
      @if (alarm()) {
        <g class="eu-sync-alarm" [attr.transform]="alarmTransform">
          <rect width="182" height="50" />
          <text x="10" y="22">{{ alarm() }}</text>
          @if (alarmJp()) {
            <text class="eu-sync-alarm-jp" x="10" y="42">{{ alarmJp() }}</text>
          }
        </g>
      }
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-scope', style: 'display: block' },
})
export class EvaScopeComponent {
  /** Каналы; порядок задаёт индекс `data-ch`. */
  readonly channels = input<readonly EvaSyncChannel[]>([]);
  /** Текущий кадр данных: смещения, состояния, потеря, время. */
  readonly frame = input<EvaSyncFrame>(EVA_SYNC_EMPTY_FRAME);
  /** Модель синхронизации: если задана, кадр берётся из неё, а `frame` игнорируется; часть сама подключается к видимости. */
  readonly model = input<EvaSyncModel | null>(null);
  /** Опорная частота, Гц. */
  readonly frequency = input<number>(1);
  /** Подпись в левом верхнем углу; `null` или пусто — скрыть. */
  readonly caption = input<string | null>('REFERENCE SCOPE');
  /** Вторичная подпись после основной. */
  readonly captionJp = input<string | null>('基準波形');
  /** Единица в правом верхнем углу. */
  readonly unit = input<string | null>('REF PHASE °');
  /** Показывать трассу эталона. */
  readonly showReference = input<boolean>(true);
  /** Показывать сетку делений. */
  readonly showGrid = input<boolean>(true);
  /** Показывать числа фазы под экраном. */
  readonly showScale = input<boolean>(true);
  /** Плашка тревоги; `null` или пусто — скрыть. */
  readonly alarm = input<string | null>('OUT OF PHASE');
  /** Вторая строка плашки тревоги. */
  readonly alarmJp = input<string | null>('位相逸脱');
  /** Доступное имя; по умолчанию собирается из подписи и числа каналов. */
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

  protected readonly viewBox = `0 0 ${SCOPE_W} ${SCOPE_H}`;
  protected readonly sx0 = SX0;
  protected readonly sx1 = SX1;
  protected readonly sy0 = SY0;
  protected readonly sy1 = SY1;
  protected readonly numY = NUM_Y;
  protected readonly gridX = GRID_X;
  protected readonly gridY = GRID_Y;
  protected readonly refPath = REF_PATH;
  protected readonly alarmTransform = `translate(${SX0 + 12} ${SY0 + 12})`;

  /** Худшее состояние канала: общее для всей части (`data-state`). */
  protected readonly state = computed<EvaSyncState>(() =>
    evaWorstState(this.channels().map((c) => this.currentFrame().states[c.id] ?? 'lock')),
  );

  /** Пути трасс: канал сдвинут на смещение, при потере добавляется запутывание, при нешумном режиме — джиттер. */
  protected readonly tracePaths = computed<string[]>(() => {
    const f = this.currentFrame();
    const reference = this.frequency() || 1;
    return this.channels().map((c, k) => {
      const ratio = (c.frequency ?? reference) / reference;
      const ph = ((f.offsets[c.id] ?? 0) * Math.PI) / 180;
      const amp = c.amplitude ?? 1;
      const jit = f.controlled ? 0 : Math.min(0.06, (c.noise ?? 1.2) * 0.01);
      return tracePath((j) => {
        const th = phaseAt(j);
        let y = amp * Math.sin(th * ratio + ph);
        if (f.loss > 0) y += f.loss * 0.34 * Math.sin(3 * th * ratio + f.t * (1.1 + k * 0.37) + k);
        if (jit) y += jit * evaVnoise(j * 0.9 + f.t * 24, k + 31);
        return y;
      });
    });
  });

  protected readonly label = computed<string>(
    () => this.ariaLabel() || `${this.caption() || 'Reference scope'}: ${this.channels().length} channels against a reference`,
  );

  /** Состояние канала по id; по умолчанию «в фазе». */
  protected stateOf(id: string): EvaSyncState {
    return this.currentFrame().states[id] ?? 'lock';
  }

  /** Текст подписи оси для индекса деления (шаг 90°). */
  protected tickText(i: number): string {
    return evaTickLabel((i - 4) * 90);
  }

  /** Выравнивание подписи: первая — слева, последняя — справа, остальные — по центру. */
  protected anchorFor(i: number): string {
    return i === 0 ? 'start' : i === 8 ? 'end' : 'middle';
  }
}
