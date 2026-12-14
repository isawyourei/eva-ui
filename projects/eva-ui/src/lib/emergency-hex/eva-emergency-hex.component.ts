import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';

/** Ширина viewBox шестиугольника (правильный плоскоориентированный, 200 × √3·100). */
export const HEX_W = 200;
/** Высота viewBox шестиугольника. */
export const HEX_H = 100 * Math.sqrt(3);

/** Тон плашки: красный (по умолчанию), янтарный или приглушённый серый. */
export type EvaEmergencyHexTone = 'red' | 'amber' | 'grey';

/** Зерно плёнки: 160 px фрактального шума как data URI, общее для всех плиток. */
const GRAIN_URL =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1"/><feComponentTransfer><feFuncR type="linear" slope="2.4" intercept="-0.7"/><feFuncG type="linear" slope="2.4" intercept="-0.7"/><feFuncB type="linear" slope="2.4" intercept="-0.7"/></feComponentTransfer></filter><rect width="160" height="160" filter="url(#n)"/></svg>`,
  );

const r1 = (n: number): number => Math.round(n * 10) / 10;
const HEX = [
  [50, 0],
  [150, 0],
  [200, HEX_H / 2],
  [150, HEX_H],
  [50, HEX_H],
  [0, HEX_H / 2],
]
  .map(([x, y]) => `${r1(x)},${r1(y)}`)
  .join(' ');
// ▲ от 10% до 38% высоты, ▼ от 62% до 90%, обе по 30% ширины
const UP = `100,${r1(HEX_H * 0.1)} 130,${r1(HEX_H * 0.38)} 70,${r1(HEX_H * 0.38)}`;
const DOWN = `70,${r1(HEX_H * 0.62)} 130,${r1(HEX_H * 0.62)} 100,${r1(HEX_H * 0.9)}`;

let uidCounter = 0;

/**
 * Одна плитка эмергенси: правильный плоскоориентированный шестиугольник с
 * большим ▲ сверху, словом по середине и большим ▼ снизу. Чистый SVG в
 * фиксированном viewBox, поэтому масштабируется без потерь; цвета задаёт
 * CSS темы (`eu-hex-*`). Из таких плиток строится стена `eva-emergency`.
 *
 * @example
 * `<eva-emergency-hex word="EMERGENCY" [size]="180" [lit]="true" />`
 */
@Component({
  selector: 'eva-emergency-hex',
  template: `
    <svg
      class="eu-hex"
      data-bloom="text"
      [attr.data-tone]="tone()"
      [attr.data-lit]="lit() ? '' : null"
      [attr.data-ignite]="ignite() ? '' : null"
      [attr.width]="size()"
      [attr.height]="h()"
      [attr.viewBox]="'0 0 ' + hexW + ' ' + vh"
      [attr.aria-hidden]="decorative() ? 'true' : null"
      [attr.role]="decorative() ? null : 'img'"
      [attr.aria-label]="decorative() ? null : word()"
    >
      @if (amount() > 0) {
        <defs>
          <pattern [attr.id]="patternId" patternUnits="userSpaceOnUse" width="90" height="90">
            <image [attr.href]="grainUrl" width="90" height="90" preserveAspectRatio="none" />
          </pattern>
        </defs>
      }
      <polygon class="eu-hex-plate" [attr.points]="hex" />
      <polygon class="eu-hex-mark" [attr.points]="up" />
      <polygon class="eu-hex-mark" [attr.points]="down" />
      <text
        class="eu-hex-word"
        x="100"
        [attr.y]="mid"
        text-anchor="middle"
        dominant-baseline="central"
        textLength="164"
        lengthAdjust="spacingAndGlyphs"
      >{{ word() }}</text>
      @if (amount() > 0) {
        <polygon class="eu-hex-grain" [attr.points]="hex" [attr.fill]="'url(#' + patternId + ')'" [style.--hex-grain]="amount()" />
      }
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-emergency-hex' },
})
export class EvaEmergencyHexComponent {
  /** Слово по середине; также доступное имя плитки. */
  readonly word = input('EMERGENCY');
  /** Ширина в px; высота следует за ней (√3/2 от ширины). */
  readonly size = input(200);
  readonly tone = input<EvaEmergencyHexTone>('red');
  /** Заливка плитки целиком (Modern, Mono) вместо контура. */
  readonly lit = input(false, { transform: booleanAttribute });
  /** Вспышка один раз при появлении. */
  readonly ignite = input(false, { transform: booleanAttribute });
  /** Зерно плёнки: true, false или величина от 0 до 1. */
  readonly grain = input<boolean | number>(true);
  /** Декоративная плитка (в стене) скрыта от вспомогательных технологий. */
  readonly decorative = input(false, { transform: booleanAttribute });

  protected readonly hexW = HEX_W;
  protected readonly vh = r1(HEX_H);
  protected readonly mid = HEX_H / 2;
  protected readonly hex = HEX;
  protected readonly up = UP;
  protected readonly down = DOWN;
  /** Зерно как доверенный URL: data URI из константы, иначе Angular заблокирует href. */
  protected readonly grainUrl: SafeUrl = inject(DomSanitizer).bypassSecurityTrustUrl(GRAIN_URL);
  protected readonly patternId = `eva-hex-${++uidCounter}-grain`;
  protected readonly h = computed(() => r1((this.size() * HEX_H) / HEX_W));
  protected readonly amount = computed(() => {
    const g = this.grain();
    if (g === true) return 0.26;
    if (g === false) return 0;
    return Math.max(0, Math.min(1, g));
  });
}
