import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  EvaButtonDirective,
  EvaSegmentedComponent,
  EvaSelectComponent,
  EvaSliderComponent,
  EvaThemeService,
  type EvaOption,
  type EvaSegment,
} from '@isawreirecently/eva-ui';
import { PageTitleComponent } from '../shared/page-title.component';

/** Семейство шрифта для выбора: id, подпись и CSS-значение (через токен библиотеки). */
interface FontChoice {
  readonly id: string;
  readonly label: string;
  readonly css: string;
}

/** Шрифты библиотеки. Значения — токены `--eva-*`, поэтому в Modern и Mono они подменяются темой. */
const FONTS: readonly FontChoice[] = [
  { id: 'telop', label: 'Barlow Condensed (telop)', css: 'var(--eva-telop), sans-serif' },
  { id: 'display', label: 'League Gothic (display)', css: 'var(--eva-display), sans-serif' },
  { id: 'wide', label: 'Archivo (wide)', css: 'var(--eva-wide), sans-serif' },
  { id: 'serif', label: 'Newsreader (serif)', css: 'var(--eva-serif), Georgia, serif' },
  { id: 'mincho', label: 'Shippori Mincho (mincho)', css: 'var(--eva-mincho), serif' },
  { id: 'type', label: 'Courier Prime (type)', css: 'var(--eva-type), monospace' },
  { id: 'mono', label: 'Share Tech Mono (mono)', css: 'var(--eva-mono), monospace' },
];

const FONT_OPTIONS: readonly EvaOption[] = FONTS.map((f) => ({ id: f.id, label: f.label }));
const FLOWS: readonly EvaSegment[] = [
  { value: 'single', label: 'Single' },
  { value: 'columns', label: 'Columns' },
  { value: 'justify', label: 'Justified' },
];

/** Страница Typeset: панель управления типографикой и образец статьи, который она перекраивает. */
@Component({
  selector: 'app-typeset-page',
  imports: [FormsModule, EvaButtonDirective, EvaSegmentedComponent, EvaSelectComponent, EvaSliderComponent, PageTitleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title title="Typeset" description="Type for the active theme. Change the fonts, the measure and the rhythm and watch the sample update." />

    <div class="ts">
      <aside class="ts-panel" aria-label="Typography controls">
        <h2 class="ts-h" id="controls">Controls</h2>

        <label class="ts-field">
          <span>Measure <b>{{ measure() }} ch</b></span>
          <eva-slider ariaLabel="Measure" [min]="32" [max]="110" [step]="2" [ngModel]="measure()" (ngModelChange)="measure.set($event)" />
        </label>
        <div class="ts-field">
          <span>Heading font</span>
          <eva-select ariaLabel="Heading font" [options]="fontOptions" [ngModel]="heading()" (ngModelChange)="heading.set($event ?? 'telop')" />
        </div>
        <div class="ts-field">
          <span>Body font</span>
          <eva-select ariaLabel="Body font" [options]="fontOptions" [ngModel]="body()" (ngModelChange)="body.set($event ?? 'serif')" />
        </div>
        <div class="ts-field">
          <span>Mono font</span>
          <eva-select ariaLabel="Mono font" [options]="fontOptions" [ngModel]="mono()" (ngModelChange)="mono.set($event ?? 'mono')" />
        </div>
        <label class="ts-field">
          <span>Size <b>{{ size() }} px</b></span>
          <eva-slider ariaLabel="Size" [min]="12" [max]="24" [step]="1" [ngModel]="size()" (ngModelChange)="size.set($event)" />
        </label>
        <label class="ts-field">
          <span>Leading <b>{{ leading().toFixed(2) }}</b></span>
          <eva-slider ariaLabel="Leading" [min]="1.1" [max]="2" [step]="0.05" [ngModel]="leading()" (ngModelChange)="leading.set($event)" />
        </label>
        <div class="ts-field">
          <span>Flow</span>
          <eva-segmented [options]="flows" [ngModel]="flow()" (ngModelChange)="flow.set($event ?? 'single')" ariaLabel="Flow" />
        </div>
        <div class="ts-actions">
          <button evaButton type="button" variant="primary" (click)="shuffle()">Shuffle</button>
          <button evaButton type="button" (click)="reset()">Reset</button>
        </div>
        <p class="ts-note">Theme: <b>{{ theme.preset()?.label ?? theme.theme() }}</b>. Modern and Mono replace every family with Geist.</p>
      </aside>

      <article class="ts-sample" [style]="vars()" [attr.data-flow]="flow()" aria-label="Sample article">
        <p class="ts-eyebrow">Technical memorandum · 技術覚書</p>
        <h2 class="ts-title" id="sample">On the keeping of a steady phase</h2>
        <p class="ts-lede">
          A signal is only as steady as the clock that reads it. This sample sets one article in the faces of the library so you
          can judge the measure, the size and the leading on the page you will actually ship.
        </p>
        <p>
          Every console in the bridge shows the same three things: where the signal should be, where it is, and how long it has
          been wrong. The first is a line, the second is a line, and the third is a number that must be readable from across the
          room. Good type does for that number what a bright rail does for the line: it removes the need to ask.
        </p>
        <h3 class="ts-h3" id="measure-and-rhythm">Measure and rhythm</h3>
        <p>
          A line of about sixty-six characters is comfortable for running text; below forty the eye hops too often, above ninety it
          loses the start of the next line. Leading follows from it — a longer line wants more air between lines, a short one can
          sit tighter.
        </p>
        <blockquote class="ts-quote">“Make the failure state louder than the nominal one, and never the other way round.”</blockquote>
        <h3 class="ts-h3" id="figures">Figures and code</h3>
        <p>
          Readouts use tabular figures so a changing value does not jitter: <code class="ts-code">SYNC 87.4 %</code>,
          <code class="ts-code">OFFSET +21.0°</code>, <code class="ts-code">LIMIT ±30°</code>. Identifiers read as monospace:
          <code class="ts-code">--eu-accent</code>, <code class="ts-code">EvaSyncModel.setScenario('lost')</code>.
        </p>
        <pre class="ts-pre">const model = createEvaSyncModel(preset.channels, {{ '{' }} scenario: 'locked' {{ '}' }}, destroyRef);
model.setScenario('drifting');</pre>
        <ul class="ts-list">
          <li>Headings carry the voice of the interface.</li>
          <li>Body text carries the argument.</li>
          <li>Monospace carries the exact value.</li>
        </ul>
        <p class="ts-jp">警告。位相が許容範囲を逸脱しました。直ちに確認してください。</p>
      </article>
    </div>
  `,
  styles: `
    :host { display: block; }
    .ts { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 28px; align-items: start; }
    .ts-panel { position: sticky; top: 76px; display: flex; flex-direction: column; gap: 16px; padding: 16px; background: var(--eu-surface); border: 1.5px solid var(--eu-border-soft); }
    .ts-h { margin: 0; font: 700 18px/1 var(--eva-telop), sans-serif; letter-spacing: 0.1em; text-transform: uppercase; color: var(--eu-accent); }
    .ts-field { display: flex; flex-direction: column; gap: 8px; font: 400 12px/1 var(--eva-mono), monospace; letter-spacing: 0.06em; text-transform: uppercase; color: var(--eu-muted); }
    .ts-field b { margin-left: 6px; color: var(--eu-ink); font-weight: 400; }
    .ts-actions { display: flex; gap: 8px; }
    .ts-note { margin: 0; font: 400 11px/1.5 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ts-note b { color: var(--eu-ink); font-weight: 400; }

    .ts-sample {
      --ts-head: var(--eva-telop), sans-serif;
      --ts-body: var(--eva-serif), serif;
      --ts-mono: var(--eva-mono), monospace;
      --ts-size: 16px;
      --ts-lead: 1.55;
      --ts-measure: 66ch;
      min-width: 0;
      padding: 28px clamp(16px, 3vw, 40px);
      background: var(--eu-surface);
      border: 1.5px solid var(--eu-border-soft);
      font-family: var(--ts-body);
      font-size: var(--ts-size);
      line-height: var(--ts-lead);
      color: var(--eu-ink);
    }
    .ts-sample > * { max-width: var(--ts-measure); }
    .ts-sample p { margin: 0 0 1em; }
    .ts-eyebrow { font: 400 0.78em/1 var(--ts-mono); letter-spacing: 0.16em; text-transform: uppercase; color: var(--eu-muted); }
    .ts-title { margin: 0 0 0.5em; font: 700 2.6em/1.05 var(--ts-head); letter-spacing: 0.02em; text-transform: uppercase; color: var(--eu-accent); text-shadow: var(--eu-glow); scroll-margin-top: 76px; }
    .ts-h3 { margin: 1.6em 0 0.5em; font: 700 1.5em/1.15 var(--ts-head); letter-spacing: 0.04em; text-transform: uppercase; color: var(--eu-ink); scroll-margin-top: 76px; }
    .ts-lede { font-size: 1.18em; color: var(--eu-ink); }
    .ts-quote { margin: 1.4em 0; padding: 0.2em 0 0.2em 1.1em; border-left: 3px solid var(--eu-accent); font-style: italic; font-size: 1.15em; color: var(--eu-muted); }
    .ts-code { font-family: var(--ts-mono); font-size: 0.88em; color: var(--eu-accent); font-variant-numeric: tabular-nums; }
    .ts-pre { margin: 0 0 1.2em; padding: 14px 16px; overflow-x: auto; background: var(--eu-bg); border: 1.5px solid var(--eu-border-soft); font: 400 0.84em/1.55 var(--ts-mono); }
    .ts-list { margin: 0 0 1em; padding-left: 1.3em; }
    .ts-jp { font-family: var(--eva-mincho), serif; font-weight: 800; color: var(--eu-alert); }

    .ts-sample[data-flow='justify'] p { text-align: justify; hyphens: auto; }
    .ts-sample[data-flow='columns'] { columns: 2 320px; column-gap: 2.4em; }
    .ts-sample[data-flow='columns'] > * { max-width: none; break-inside: avoid-column; }
    .ts-sample[data-flow='columns'] .ts-title, .ts-sample[data-flow='columns'] .ts-eyebrow { column-span: all; }

    @media (max-width: 960px) {
      .ts { grid-template-columns: minmax(0, 1fr); }
      .ts-panel { position: static; }
    }
  `,
})
export class TypesetPageComponent {
  protected readonly theme = inject(EvaThemeService);

  protected readonly fontOptions = FONT_OPTIONS;
  protected readonly flows = FLOWS;

  protected readonly measure = signal(66);
  protected readonly heading = signal('telop');
  protected readonly body = signal('serif');
  protected readonly mono = signal('mono');
  protected readonly size = signal(16);
  protected readonly leading = signal(1.55);
  protected readonly flow = signal<string>('single');

  /** Переменные образца: страница меняет только их, а не сами правила. */
  protected readonly vars = computed(() => ({
    '--ts-head': FONTS.find((f) => f.id === this.heading())?.css ?? FONTS[0]!.css,
    '--ts-body': FONTS.find((f) => f.id === this.body())?.css ?? FONTS[3]!.css,
    '--ts-mono': FONTS.find((f) => f.id === this.mono())?.css ?? FONTS[6]!.css,
    '--ts-size': `${this.size()}px`,
    '--ts-lead': String(this.leading()),
    '--ts-measure': `${this.measure()}ch`,
  }));

  /** Случайная пара шрифтов: один из заголовочных, один из текстовых и один моно. */
  protected shuffle(): void {
    const pick = (ids: readonly string[]): string => ids[Math.floor(Math.random() * ids.length)] ?? ids[0]!;
    this.heading.set(pick(['telop', 'display', 'wide', 'serif']));
    this.body.set(pick(['serif', 'wide', 'type', 'telop']));
    this.mono.set(pick(['mono', 'type']));
  }

  protected reset(): void {
    this.measure.set(66);
    this.heading.set('telop');
    this.body.set('serif');
    this.mono.set('mono');
    this.size.set(16);
    this.leading.set(1.55);
    this.flow.set('single');
  }
}
