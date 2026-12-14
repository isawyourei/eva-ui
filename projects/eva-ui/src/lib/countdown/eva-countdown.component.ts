import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Битовая маска сегментов семисегментного знака: бит i — сегмент i включён. */
const DIGIT_MAP: Readonly<Record<string, number>> = {
  '0': 0b0111111,
  '1': 0b0000110,
  '2': 0b1011011,
  '3': 0b1001111,
  '4': 0b1100110,
  '5': 0b1101101,
  '6': 0b1111101,
  '7': 0b0000111,
  '8': 0b1111111,
  '9': 0b1101111,
  '-': 0b1000000,
  ' ': 0b0000000,
};

/** Полигоны семи сегментов (скошенные, с фаской) в координатах знака. */
const SEG_POLYS: readonly string[] = [
  '8,2 48,2 40,14 16,14',
  '51,5 54,10 54,46 47,49 41,42 42,16',
  '47,51 54,54 54,90 51,95 42,84 41,58',
  '16,86 40,86 48,98 8,98',
  '9,51 15,58 14,84 5,95 2,90 2,54',
  '5,5 14,16 15,42 9,49 2,46 2,10',
  '11,50 18,43 38,43 45,50 38,57 18,57',
];

/** Знак в позиции таймера: цифра, двоеточие или точка, со смещением и масштабом. */
interface CountdownItem {
  ch: string;
  x: number;
  scale: number;
  yOff: number;
  mask: number;
}

/**
 * Активный таймер «Active Time Remaining» (活動限界まで) в виде семисегментных
 * цифр SVG: `MM:SS.CC`. Включённые сегменты получают класс `eu-7seg-on`,
 * выключенные — `eu-7seg-off`; цвет задаёт тема.
 *
 * Шасси (`eu-countdown-chassis`, `data-power`) оборачивает компонент снаружи.
 *
 * @example
 * `<div class="eu-countdown-chassis" data-power="internal"><eva-countdown mins="4" secs="54" centis="08" /></div>`
 */
@Component({
  selector: 'eva-countdown',
  template: `
    <svg
      class="eu-cd-svg"
      viewBox="0 0 338 104"
      data-bloom
      role="img"
      preserveAspectRatio="xMidYMid meet"
      [attr.aria-label]="mins() + ':' + secs() + '.' + centis()"
    >
      <g transform="translate(8, 2) skewX(-5)">
        @for (it of items(); track $index) {
          <g [attr.transform]="'translate(' + it.x + ', ' + it.yOff + ') scale(' + it.scale + ')'">
            @if (it.ch === ':') {
              <circle cx="9" cy="31" r="5.2" class="eu-7seg-on" />
              <circle cx="9" cy="69" r="5.2" class="eu-7seg-on" />
            } @else if (it.ch === '.') {
              <circle cx="8" cy="91" r="5.4" class="eu-7seg-on" />
            } @else {
              @for (pts of segPolys; track $index; let i = $index) {
                <polygon [attr.points]="pts" [attr.class]="segClass(it.mask, i)" />
              }
            }
          </g>
        }
      </g>
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-countdown' },
})
export class EvaCountdownComponent {
  /** Минуты одной цифрой строкой. */
  readonly mins = input.required<string>();
  /** Секунды двумя цифрами с ведущим нулём. */
  readonly secs = input.required<string>();
  /** Сотые секунды двумя цифрами с ведущим нулём. */
  readonly centis = input.required<string>();

  protected readonly segPolys = SEG_POLYS;

  /** Знаки в позициях таймера; минуты, секунды и сотые разнесены по координатам как в исходнике. */
  protected readonly items = computed<CountdownItem[]>(() => {
    const m = this.mins();
    const s = this.secs();
    const c = this.centis();
    const raw: { ch: string; x: number; scale: number; yOff: number }[] = [
      { ch: m[0] ?? '0', x: 6, scale: 1, yOff: 0 },
      { ch: ':', x: 66, scale: 1, yOff: 0 },
      { ch: s[0] ?? '0', x: 86, scale: 1, yOff: 0 },
      { ch: s[1] ?? '0', x: 150, scale: 1, yOff: 0 },
      { ch: ':', x: 212, scale: 0.78, yOff: 22 },
      { ch: c[0] ?? '0', x: 230, scale: 0.78, yOff: 22 },
      { ch: c[1] ?? '0', x: 280, scale: 0.78, yOff: 22 },
    ];
    return raw.map((it) => ({ ...it, mask: DIGIT_MAP[it.ch] ?? 0 }));
  });

  /** Класс сегмента по битовой маске. */
  protected segClass(mask: number, i: number): string {
    return (mask & (1 << i)) !== 0 ? 'eu-7seg-on' : 'eu-7seg-off';
  }
}
