import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

/** Вариант карточки: эмергенси (чёрное поле, красные ленты), опасность (красное поле), предупреждение. */
export type AlertFlashVariant = 'emergency' | 'danger' | 'alert';

/** Максимальная частота морганий в секунду (рекомендации по фоточувствительности). */
export const ALERT_FLASH_MAX_RATE = 3;

const DEFAULTS: Record<AlertFlashVariant, { word: string; jp: string; tag: string; speed: number; rate: number }> = {
  emergency: { word: 'EMERGENCY', jp: '非常事態', tag: 'EMERGENCY', speed: 0.55, rate: 2 },
  danger: { word: 'DANGER', jp: '危険', tag: 'ALERT', speed: 0.18, rate: 2 },
  alert: { word: 'ALERT', jp: '警報', tag: 'CAUTION', speed: 0.3, rate: 1 },
};

const EIGHT: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7];
const ONE: readonly number[] = [0];

/**
 * Полноэкранная карточка тревоги: огромное слово бежит по полосе, пока
 * «обвес» (ленты-шевроны, капсулы-плашки, угловые метки) мигает. Режим
 * `align="center"` ставит слово один раз по центру.
 *
 * Мигание ограничено 3 Гц и выключается вместе с прокруткой при
 * `prefers-reduced-motion` (это делает CSS). Стили — `eu-af-*`, цвета
 * задаются переменными `--af-*`. В отличие от React-портала, карточка
 * рисуется на месте: для полноэкранного режима достаточно `position: fixed`
 * из CSS, если у предков нет `transform`.
 *
 * @example
 * `<eva-alert-flash variant="danger" [duration]="4000" (done)="open = false" />`
 */
@Component({
  selector: 'eva-alert-flash',
  template: `
    @if (open()) {
      <div
        class="eu-af"
        role="alert"
        [attr.aria-label]="w() + ' ' + j()"
        [attr.data-variant]="variant()"
        [attr.data-contained]="contained() ? '' : null"
        [attr.data-bloom-cover]="contained() ? null : ''"
        [attr.data-still]="still() ? '' : null"
        [attr.data-align]="centered() ? 'center' : null"
        [style.--af-blink]="blink()"
        [style.--af-scroll]="scroll()"
      >
        @if (variant() === 'emergency') {
          <div class="eu-af-row eu-af-row-top">
            <div class="eu-af-chev eu-af-blinker" data-dir="up"></div>
            <div class="eu-af-plates eu-af-drift-r">
              @for (p of eight; track p) {
                <span class="eu-af-plate" data-bloom="text">{{ j() }}</span>
              }
            </div>
          </div>
          <div class="eu-af-band" data-bloom>
            <div class="eu-af-track">
              @for (x of wordSlots(); track x) {
                <span class="eu-af-word" data-bloom="text">{{ w() }}</span>
              }
            </div>
          </div>
          <div class="eu-af-row eu-af-row-bot">
            <div class="eu-af-chev eu-af-blinker" data-dir="down"></div>
            <div class="eu-af-plates eu-af-drift-r">
              @for (p of eight; track p) {
                <span class="eu-af-plate" data-bloom="text">{{ j() }}</span>
              }
            </div>
          </div>
        }

        @if (variant() === 'danger') {
          <span class="eu-af-tag eu-af-blinker" data-corner="tl">{{ t() }}</span>
          <div class="eu-af-plates eu-af-plates-solo">
            <span class="eu-af-plate" data-bloom="text">{{ j() }}</span>
          </div>
          <div class="eu-af-band" data-bloom>
            <!-- слово мигает в такт, пока его дорожка прокручивается: два элемента, чтобы анимации не перебивали друг друга -->
            <div class="eu-af-blinker">
              <div class="eu-af-track">
                @for (x of wordSlots(); track x) {
                  <span class="eu-af-word" data-bloom="text">{{ w() }}</span>
                }
              </div>
            </div>
          </div>
          <div class="eu-af-plates eu-af-plates-solo">
            <span class="eu-af-plate" data-bloom="text">{{ j() }}</span>
          </div>
          <span class="eu-af-tag eu-af-blinker" data-corner="br">{{ t() }}</span>
        }

        @if (variant() === 'alert') {
          <div class="eu-af-tape" data-dir="in" data-bloom>
            <span class="eu-af-diamond" data-bloom></span>
          </div>
          <div class="eu-af-band" data-bloom>
            <div class="eu-af-fader">
              <div class="eu-af-track">
                @for (x of wordSlots(); track x) {
                  <span class="eu-af-word" data-bloom="text">{{ w() }}</span>
                }
              </div>
            </div>
            <div class="eu-af-caution" aria-hidden>
              <span class="eu-af-caution-bar" data-bloom></span>
              <span class="eu-af-caution-tag" data-bloom="text">{{ t() }}</span>
            </div>
          </div>
          <div class="eu-af-tape" data-dir="in" data-bloom>
            <span class="eu-af-diamond" data-bloom></span>
          </div>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-alert-flash' },
})
export class EvaAlertFlashComponent {
  readonly variant = input<AlertFlashVariant>('emergency');
  /** Показана ли карточка; переход в true перезапускает её. */
  readonly open = input(true);
  /** Большое слово; по умолчанию — название варианта заглавными. */
  readonly word = input<string | null>(null);
  /** Иероглифы на плашках. */
  readonly jp = input<string | null>(null);
  /** Небольшая контурная метка (углы «danger», плашка «alert»). */
  readonly tag = input<string | null>(null);
  /** Скорость бегущей строки, длин слова в секунду; 0 — стоит на месте. */
  readonly speed = input<number | null>(null);
  /** `marquee` повторяет слово по полосе; `center` ставит его один раз по центру. */
  readonly align = input<'marquee' | 'center'>('marquee');
  /** Морганий в секунду, не более ALERT_FLASH_MAX_RATE. */
  readonly rate = input<number | null>(null);
  /** Через сколько мс вызвать `done`; `null` — пока `open` не станет false. */
  readonly duration = input<number | null>(null);
  /** Нарисовать внутри родительского блока, а не на весь экран. */
  readonly contained = input(false, { transform: booleanAttribute });
  /** Вызывается по таймеру или по Escape (только в полноэкранном режиме). */
  readonly done = output<void>();

  protected readonly eight = EIGHT;
  private readonly documentRef = inject(DOCUMENT);

  protected readonly d = computed(() => DEFAULTS[this.variant()]);
  protected readonly w = computed(() => this.word() ?? this.d().word);
  protected readonly j = computed(() => this.jp() ?? this.d().jp);
  protected readonly t = computed(() => this.tag() ?? this.d().tag);
  protected readonly sp = computed(() => Math.max(0, this.speed() ?? this.d().speed));
  protected readonly hz = computed(() => Math.min(ALERT_FLASH_MAX_RATE, Math.max(0.2, this.rate() ?? this.d().rate)));
  protected readonly centered = computed(() => this.align() === 'center');
  protected readonly still = computed(() => this.sp() === 0 || this.centered());
  protected readonly wordSlots = computed(() => (this.centered() ? ONE : [0, 1, 2, 3, 4, 5]));
  protected readonly blink = computed(() => `${(1 / this.hz()).toFixed(3)}s`);
  protected readonly scroll = computed(() => (this.sp() > 0 ? `${(1 / this.sp()).toFixed(3)}s` : '0s'));

  constructor() {
    // таймер закрытия: очищается при смене входов и при уничтожении компонента
    effect((onCleanup) => {
      const dur = this.duration();
      if (!this.open() || !dur) return;
      const id = window.setTimeout(() => this.done.emit(), dur);
      onCleanup(() => window.clearTimeout(id));
    });

    // полноэкранный режим: страница не прокручивается, Escape закрывает карточку
    effect((onCleanup) => {
      if (!this.open() || this.contained()) return;
      const root = this.documentRef.documentElement;
      const prev = root.style.overflow;
      root.style.overflow = 'hidden';
      const onKey = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') this.done.emit();
      };
      this.documentRef.defaultView?.addEventListener('keydown', onKey);
      onCleanup(() => {
        root.style.overflow = prev;
        this.documentRef.defaultView?.removeEventListener('keydown', onKey);
      });
    });
  }
}
