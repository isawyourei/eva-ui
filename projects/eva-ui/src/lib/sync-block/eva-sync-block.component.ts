import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, booleanAttribute, computed, inject, input } from '@angular/core';
import { EvaOffsetStripsComponent } from '../offset-strips/eva-offset-strips.component';
import { EvaPhasePlotComponent } from '../phase-plot/eva-phase-plot.component';
import { EvaScopeComponent } from '../scope/eva-scope.component';
import { EvaStatTileComponent } from '../stat-tile/eva-stat-tile.component';
import { EvaStatusPlateComponent, type EvaStatusTone } from '../status-plate/eva-status-plate.component';
import { createEvaSyncModel, evaSyncPreset, type EvaSyncAlert, type EvaSyncModel } from '../sync/eva-sync-model';
import type { EvaSyncState } from '../sync/eva-sync.model';

/** Тон плашки и плиток для состояния синхронизации. */
const TONE: Record<EvaSyncState, EvaStatusTone> = { lock: 'ok', drift: 'warn', out: 'alert' };
const WORD: Record<EvaSyncState, string> = { lock: 'LOCKED', drift: 'DRIFTING', out: 'OUT OF PHASE' };
const WORD_JP: Record<EvaSyncState, string> = { lock: '同期', drift: '漂流', out: '位相逸脱' };

/**
 * Готовый блок синхронизации: шапка с названием и плашкой состояния, четыре показателя,
 * фазовая диаграмма, осциллограф и история смещений на одной модели `EvaSyncModel`.
 *
 * Без `model` блок создаёт собственную из пресета `alert`. Чтобы управлять сценарием снаружи,
 * создайте модель через `createEvaSyncModel` и передайте её: `<eva-sync-block [model]="model" />`.
 */
@Component({
  selector: 'eva-sync-block',
  imports: [EvaOffsetStripsComponent, EvaPhasePlotComponent, EvaScopeComponent, EvaStatTileComponent, EvaStatusPlateComponent],
  template: `
    @let m = active();
    @let rd = m.reading();
    <section class="eu-sync" [attr.data-state]="rd.state" [attr.aria-label]="title()">
      <header class="eu-sync-head">
        <h3 class="eu-sync-title">
          <span>{{ title() }}</span>
          @if (titleJp()) {
            <span class="eu-sync-title-jp">{{ titleJp() }}</span>
          }
        </h3>
        @if (source() || meta()) {
          <div class="eu-sync-source">
            @if (source()) {
              <span>{{ source() }}</span>
            }
            @if (meta()) {
              <span class="eu-sync-meta">{{ meta() }}</span>
            }
          </div>
        }
        <eva-status-plate [tone]="tone()" [label]="word()" [labelJp]="wordJp()" />
      </header>

      @if (readouts()) {
        <div class="eu-sync-readouts">
          <eva-stat-tile label="SYNC RATIO" labelJp="同期率" [value]="rd.ratio.toFixed(1)" unit="%" [caption]="rd.out.length + ' OF ' + m.channels.length + ' OUT'" [tone]="tile()" />
          <eva-stat-tile label="WORST" labelJp="最大偏差" [value]="signed(rd.worst.offset)" unit="°" [caption]="rd.worst.label" [tone]="tile()" />
          <eva-stat-tile label="DRIFT" labelJp="漂流" [value]="rd.drift.toFixed(1)" unit="°/s" [caption]="rd.fastest.label" [tone]="tile()" />
          <eva-stat-tile label="LIMIT" labelJp="許容" [value]="'±' + m.threshold" unit="°" [caption]="'RANGE ±' + m.range" />
        </div>
      }

      <div class="eu-sync-scroll">
        <div class="eu-sync-plots" [attr.data-plot]="plot() ? '' : null" [attr.data-scope]="scope() ? '' : null">
          @if (plot()) {
            <eva-phase-plot [model]="m" [channels]="m.channels" [threshold]="m.threshold" [range]="m.range" />
          }
          @if (scope()) {
            <eva-scope [model]="m" [channels]="m.channels" />
          }
          @if (strips()) {
            <eva-offset-strips class="eu-sync-plots-wide" [model]="m" [channels]="m.channels" [threshold]="m.threshold" [range]="m.range" />
          }
        </div>
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-sync-block', style: 'display: block' },
})
export class EvaSyncBlockComponent implements OnInit {
  /** Общая модель; без неё блок создаёт собственную из пресета `alert`. */
  readonly model = input<EvaSyncModel | null>(null);
  /** Уровень тревоги для собственной модели (читается один раз при создании блока). */
  readonly alert = input<EvaSyncAlert>('standby');
  /** Заголовок в шапке. */
  readonly title = input('PHASE SYNC');
  /** Японская подпись заголовка. */
  readonly titleJp = input('位相同期');
  /** Источник сигнала в шапке, например `SOURCE : LCL-2`. */
  readonly source = input('');
  /** Мелкая строка под источником. */
  readonly meta = input('');
  /** Показывать ряд из четырёх показателей. */
  readonly readouts = input(true, { transform: booleanAttribute });
  /** Показывать фазовую диаграмму. */
  readonly plot = input(true, { transform: booleanAttribute });
  /** Показывать осциллограф. */
  readonly scope = input(true, { transform: booleanAttribute });
  /** Показывать историю смещений. */
  readonly strips = input(true, { transform: booleanAttribute });

  private readonly destroyRef = inject(DestroyRef);
  /**
   * Собственная модель. Создаётся один раз в `ngOnInit` (там уже заданы входы, в том числе `alert`)
   * и не внутри `computed`: создание модели пишет в сигналы, а запись внутри `computed` запрещена.
   * Если снаружи передана своя модель, собственная не рисуется и цикл не ведёт.
   */
  private own!: EvaSyncModel;

  protected readonly active = computed<EvaSyncModel>(() => this.model() ?? this.own);

  protected readonly state = computed<EvaSyncState>(() => this.active().reading().state);
  protected readonly tone = computed(() => TONE[this.state()]);
  protected readonly tile = computed(() => (this.state() === 'lock' ? 'ok' : this.state() === 'drift' ? 'warn' : 'alert'));
  protected readonly word = computed(() => WORD[this.state()]);
  protected readonly wordJp = computed(() => WORD_JP[this.state()]);

  ngOnInit(): void {
    const preset = evaSyncPreset(this.alert());
    this.own = createEvaSyncModel(
      preset.channels,
      { scenario: preset.scenario, threshold: preset.threshold, duration: preset.duration },
      this.destroyRef,
    );
  }

  protected signed(n: number): string {
    const v = Math.round(n);
    return v > 0 ? `+${v}` : String(v);
  }
}
