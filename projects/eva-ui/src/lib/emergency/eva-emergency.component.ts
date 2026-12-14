import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  afterRenderEffect,
  inject,
  input,
  output,
  signal,
  viewChild,
  untracked,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { EvaEmergencyHexComponent, HEX_H, HEX_W } from '../emergency-hex/eva-emergency-hex.component';
import { EvaSfxService } from '../sfx/eva-sfx.service';

/** Как заполняется стена: рассеянно (по умолчанию) или волной от края / центра. */
export type EvaEmergencyFrom = 'scatter' | 'right' | 'left' | 'center';
/** Режим стены после заполнения: строб, покой, дыхание или мигание. */
export type EvaEmergencyPulse = 'strobe' | 'steady' | 'breathe' | 'blink';

/** Плитка стены: позиция, задержка появления, яркость и признак «горящей» плитки. */
export interface EmergencyTile {
  key: string;
  x: number;
  y: number;
  delay: number;
  hi: number;
  lit: boolean;
}

/** Зазор между плитками в долях ширины плитки. */
const GAP = 0.05;
/** Время заполнения стены по умолчанию, мс. */
const IGNITE_MS = 2800;
/** Задержка появления док-панели и пульсации после заполнения, мс. */
const SETTLE_MS = 240;
/** Заполнение выравнивается по сетке 40 мс — частота кадров копируемой плёнки. */
const FRAME_MS = 40;

/** Детерминированный PRNG (mulberry32): одна и та же тревога при каждом показе. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ширина плитки для окна: около десяти колонок и шести рядов на 1600×900. */
function tileSize(vw: number): number {
  return Math.max(96, Math.min(vw / 8.2, 210));
}

/**
 * Раскладка стены: шестиугольники плоскоориентированной сетки, колонки на
 * полшага друг от друга. Порядок вспыхивания задаёт seed, плюс «кластеры»
 * для режима scatter или волна от стороны / центра.
 */
export function layoutEmergencyWall(
  vw: number,
  vh: number,
  seed: number,
  from: EvaEmergencyFrom,
  ignite: number,
  hexHeightRatio: number,
): { size: number; tiles: EmergencyTile[] } {
  const S = tileSize(vw);
  const H = S * hexHeightRatio;
  const pitchY = H + S * GAP;
  const pitchX = (pitchY * Math.sqrt(3)) / 2;
  const cols = Math.ceil(vw / pitchX / 2) + 1;
  const rows = Math.ceil(vh / pitchY / 2) + 1;
  const rand = mulberry32(seed);
  const tiles: EmergencyTile[] = [];

  for (let c = -cols; c <= cols; c++) {
    const drop = ((c % 2) + 2) % 2 ? pitchY / 2 : 0;
    for (let r = -rows; r <= rows; r++) {
      const cx = vw / 2 + c * pitchX;
      const cy = vh / 2 + r * pitchY + drop;
      const x = cx - S / 2;
      const y = cy - H / 2;
      if (x + S < 0 || y + H < 0 || x > vw || y > vh) continue;
      tiles.push({
        key: `${c}:${r}`,
        x,
        y,
        delay: 0,
        hi: 0.95 + rand() * 0.05,
        lit: rand() < 0.3,
      });
    }
  }

  // порядок вспыхивания с небольшим джиттером; задержки сгущаются к концу:
  // несколько плашек на чёрном, затем стена заливается
  const seeds = Array.from({ length: 7 }, () => [rand(), rand()] as const);
  const score = tiles.map((t) => {
    const nx = (t.x + S / 2) / vw;
    const ny = (t.y + H / 2) / vh;
    if (from === 'scatter') {
      const d = Math.min(...seeds.map(([sx, sy]) => Math.hypot(nx - sx, (ny - sy) * (vh / vw))));
      return d * 2.4 + rand() * 0.35;
    }
    const along = from === 'left' ? nx : from === 'center' ? Math.hypot(nx - 0.5, (ny - 0.5) * 0.7) * 1.6 : 1 - nx;
    return along + ny * 0.12 + rand() * 0.22;
  });
  const order = tiles.map((_, i) => i).sort((a, b) => score[a] - score[b]);
  const n = order.length;
  order.forEach((ti, rank) => {
    const t = n > 1 ? rank / (n - 1) : 0;
    tiles[ti].delay = Math.round((ignite * Math.pow(t, 0.62)) / FRAME_MS) * FRAME_MS;
  });

  return { size: S, tiles };
}

/**
 * Полноэкранная тревога: стена из плиток `eva-emergency-hex` заполняет экран,
 * внизу — док с заголовком, сообщением и кнопкой ACKNOWLEDGE. Открытие
 * управляется входом `open`; закрытие — через `openChange` (Escape, кнопка).
 * Стена строится по размеру окна после показа, её порядок детерминирован `seed`.
 *
 * @example
 * `<eva-emergency [open]="alarmOn()" label="EMERGENCY" code="K4-ALM-0712" (openChange)="alarmOn.set($event)" />`
 */
@Component({
  selector: 'eva-emergency',
  imports: [EvaEmergencyHexComponent],
  template: `
    @if (open()) {
      <div
        #dlg
        class="eu-emg"
        role="alertdialog"
        aria-modal="true"
        tabindex="-1"
        data-bloom-cover=""
        [attr.aria-label]="label()"
        [attr.aria-describedby]="message() ? 'eva-emg-desc' : null"
        [style.--emg-full]="fullMs()"
      >
        @let wl = wall();
        <div class="eu-emg-wall" [attr.data-settled]="settled() ? '' : null" [attr.data-pulse]="pulse()" aria-hidden="true">
          @if (wl) {
            @for (t of wl.tiles; track t.key) {
              <div
                class="eu-emg-tile"
                [style.left.px]="t.x"
                [style.top.px]="t.y"
                [style.--emg-d]="t.delay + 'ms'"
                [style.--emg-hi]="t.hi.toFixed(2)"
              >
                <eva-emergency-hex [word]="label()" [size]="wl.size" [lit]="t.lit" [ignite]="true" [decorative]="true" />
              </div>
            }
          }
        </div>
        <div class="eu-emg-crt" aria-hidden="true"></div>
        <div class="eu-emg-dock">
          <div class="eu-emg-head">
            <span class="eu-emg-jp" data-bloom="text" aria-hidden="true">非常事態</span>
            <h2 class="eu-emg-title" data-bloom="text">{{ label() }}</h2>
            @if (code()) {
              <span class="eu-emg-code">{{ code() }}</span>
            }
          </div>
          @if (message()) {
            <p class="eu-emg-msg" id="eva-emg-desc">{{ message() }}</p>
          }
          @if (dismissible()) {
            <button #ack type="button" class="eu-btn eu-emg-ack" data-variant="emergency" (click)="acknowledge()">
              ACKNOWLEDGE
            </button>
          }
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'eva-emergency',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class EvaEmergencyComponent {
  /** Показана ли тревога. */
  readonly open = input(false, { transform: booleanAttribute });
  /** Запрос открытия/закрытия (Escape, ACKNOWLEDGE). */
  readonly openChange = output<boolean>();
  /** Нажата кнопка ACKNOWLEDGE, до закрытия. */
  readonly acknowledged = output<void>();
  /** Слово на каждой плитке и доступное имя диалога. */
  readonly label = input('EMERGENCY');
  /** Короткое сообщение оператора в доке. */
  readonly message = input<string>('');
  /** Код инцидента в доке, например «K4-ALM-0712». */
  readonly code = input<string>('');
  /** Разрешить Escape и показать ACKNOWLEDGE; иначе закрывает только родитель. */
  readonly dismissible = input(true, { transform: booleanAttribute });
  /** Порядок вспыхивания плиток. */
  readonly seed = input(1995);
  readonly from = input<EvaEmergencyFrom>('scatter');
  /** Длительность заполнения стены, мс. */
  readonly igniteMs = input(IGNITE_MS);
  /** Что делает полная стена: строб (по умолчанию), покой, дыхание или мигание. */
  readonly pulse = input<EvaEmergencyPulse>('strobe');

  private readonly documentRef = inject(DOCUMENT);
  private readonly sfx = inject(EvaSfxService);
  /** Играть сигнал тревоги при открытии (если звуки включены в `EvaSfxService`). */
  readonly sound = input(true, { transform: booleanAttribute });
  private readonly ackBtn = viewChild<ElementRef<HTMLButtonElement>>('ack');
  private readonly dlg = viewChild<ElementRef<HTMLDivElement>>('dlg');
  protected readonly view = signal<{ w: number; h: number } | null>(null);
  protected readonly settled = signal(false);
  protected readonly ignite = computed(() => Math.max(0, this.igniteMs()));
  protected readonly fullMs = computed(() => `${this.ignite() + SETTLE_MS}ms`);
  /** Раскладка стены; `null`, пока не измерен viewport. */
  protected readonly wall = computed(() => {
    const v = this.view();
    if (!v) return null;
    return layoutEmergencyWall(v.w, v.h, this.seed(), this.from(), this.ignite(), HEX_H / HEX_W);
  });

  constructor() {
    effect(() => {
      if (this.open() && this.sound()) untracked(() => this.sfx.play('alert'));
    });
    // размер окна при показе, пересчёт при resize, таймер «стена заполнена» — всё очищается при закрытии
    effect((onCleanup) => {
      if (!this.open()) return;
      const win = this.documentRef.defaultView;
      if (!win) return;
      const read = (): void => this.view.set({ w: win.innerWidth, h: win.innerHeight });
      read();
      this.settled.set(false);
      let raf = 0;
      const onResize = (): void => {
        win.cancelAnimationFrame(raf);
        raf = win.requestAnimationFrame(read);
      };
      win.addEventListener('resize', onResize);
      const t = win.setTimeout(() => this.settled.set(true), this.ignite() + SETTLE_MS + 400);
      onCleanup(() => {
        win.removeEventListener('resize', onResize);
        win.cancelAnimationFrame(raf);
        win.clearTimeout(t);
      });
    });

    // страница под тревогой не прокручивается
    effect((onCleanup) => {
      if (!this.open()) return;
      const root = this.documentRef.documentElement;
      const prev = root.style.overflow;
      root.style.overflow = 'hidden';
      onCleanup(() => {
        root.style.overflow = prev;
      });
    });

    // фокус: на ACKNOWLEDGE, либо на сам диалог, если закрыть нельзя
    afterRenderEffect(() => {
      if (!this.open()) return;
      const target = this.dismissible() ? this.ackBtn()?.nativeElement : this.dlg()?.nativeElement;
      target?.focus();
    });
  }

  /** Escape закрывает тревогу, если её можно закрыть. */
  protected onEscape(): void {
    if (this.open() && this.dismissible()) this.openChange.emit(false);
  }

  /** ACKNOWLEDGE: сначала событие `acknowledge`, затем закрытие. */
  protected acknowledge(): void {
    this.sfx.play('confirm');
    this.acknowledged.emit();
    this.openChange.emit(false);
  }
}
