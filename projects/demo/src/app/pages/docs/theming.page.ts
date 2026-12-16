import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  createEvaTheme,
  EVA_THEMES,
  EvaBadgeComponent,
  EvaButtonDirective,
  EvaCheckboxComponent,
  EvaTableComponent,
  EvaThemeService,
  type EvaTheme,
  type EvaThemePreset,
} from '@isawyourei/eva-ui';
import { CodeBlockComponent } from '../../shared/code-block.component';
import { PageTitleComponent } from '../../shared/page-title.component';
import { PagerComponent } from '../../site/pager.component';
import { DEMO_PRESETS } from '../../theme-presets';

/** Строка таблицы токенов. */
interface TokenRow {
  readonly name: string;
  readonly swatch: boolean;
  readonly desc: string;
  /** Значение из computed style. */
  readonly value: string;
}

/** Токены: [имя, образец цвета, описание]. */
const TOKEN_LIST: readonly (readonly [string, boolean, string])[] = [
  ['--eu-bg', true, 'Page background'],
  ['--eu-surface', true, 'Panels, cards, header'],
  ['--eu-surface-2', true, 'Raised surfaces, hovered rows'],
  ['--eu-accent', true, 'Primary accent: frames, headings, active state'],
  ['--eu-accent-hover', true, 'Accent on hover'],
  ['--eu-accent-ink', true, 'Text on top of an accent fill'],
  ['--eu-border', true, 'Strong border'],
  ['--eu-border-soft', true, 'Quiet border and dividers'],
  ['--eu-ink', true, 'Body text'],
  ['--eu-muted', true, 'Secondary text'],
  ['--eu-mint', true, 'Nominal / success'],
  ['--eu-alert', true, 'Alarm'],
  ['--eu-alert-lift', true, 'Alarm, lifted for text on dark'],
  ['--eu-blue', true, 'Data colour'],
  ['--eu-warn', true, 'Warning'],
  ['--eu-glow', false, 'Accent glow (box-shadow)'],
  ['--eu-alert-glow', false, 'Alarm glow (box-shadow)'],
  ['--eu-ease-out', false, 'Easing curve'],
  ['--eu-beat', false, 'Beat length for blinkers'],
];

/** Docs → Theming: встроенные темы, пресеты, редактор темы и таблица токенов `--eu-*`. */
@Component({
  selector: 'app-theming-page',
  imports: [
    FormsModule,
    EvaBadgeComponent,
    EvaButtonDirective,
    EvaCheckboxComponent,
    EvaTableComponent,
    CodeBlockComponent,
    PageTitleComponent,
    PagerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title title="Theming" description="A theme is a set of --eu-* variables on eva-shell. Three are built in; presets recolour any of them." />
    <div class="prose">
      <h2 id="themes">Themes</h2>
      <p>
        <b>Original</b> is the show's amber on black. <b>Modern</b> and <b>Mono</b> are the shadcn-flavoured variants
        (<code>data-fui</code>): neutral surfaces, softer frames, post-processing available. Components and canvas skins
        (Hex Field, Waveform, Topographic Map) read their colours from the tokens, so nothing else needs to change.
      </p>
      <app-code-block [code]="switchCode" />

      <h2 id="presets">Presets</h2>
      <p>
        A preset is a theme built on top of a built-in one. <code>createEvaTheme</code> derives the whole palette from a
        single accent colour; <code>EVA_PRESET_CRIMSON</code> ships ready-made.
      </p>
      <div class="th-row">
        @for (t of themes; track t.id) {
          <button evaButton type="button" [variant]="isBuiltinActive(t.id) ? 'primary' : 'secondary'" [attr.data-theme-btn]="t.id" (click)="svc.setTheme(t.id)">
            {{ t.label }}
          </button>
        }
        @for (p of presets; track p.id) {
          <button evaButton type="button" [variant]="isPresetActive(p.id) ? 'primary' : 'secondary'" [attr.data-theme-btn]="p.id" (click)="svc.setPreset(p)">
            {{ p.label }}
          </button>
        }
      </div>
      <p class="th-active">Active: <b>{{ activeLabel() }}</b> <eva-badge>base: {{ svc.theme() }}</eva-badge></p>

      <h2 id="theme-editor">Theme editor</h2>
      <p>Pick an accent (and optionally a background). The theme is applied live; the code below is ready to copy.</p>
      <div class="ed">
        <div class="ed-controls">
          <label class="ed-field">
            <span>Accent</span>
            <input class="ed-color" type="color" [value]="accent()" (input)="onAccent($event)" />
            <code>{{ accent() }}</code>
          </label>
          <label class="ed-field">
            <span>Background</span>
            <input class="ed-color" type="color" [value]="bg()" [disabled]="!customBg()" (input)="onBg($event)" />
            <code>{{ customBg() ? bg() : 'auto' }}</code>
          </label>
          <eva-checkbox [ngModel]="customBg()" (ngModelChange)="onCustomBg($event)">Custom background</eva-checkbox>
          <div class="th-row">
            <span class="ed-lbl">Base:</span>
            @for (t of themes; track t.id) {
              <button evaButton type="button" [variant]="base() === t.id ? 'primary' : 'secondary'" (click)="onBase(t.id)">{{ t.label }}</button>
            }
          </div>
          <div class="th-row">
            <button evaButton type="button" variant="primary" (click)="apply()">Apply</button>
            <button evaButton type="button" (click)="reset()">Reset (Original)</button>
          </div>
        </div>
        <app-code-block [code]="editorCode()" />
      </div>

      <h2 id="tokens">Tokens</h2>
      <p>Current values, read from the computed style of <code>eva-shell</code>. The table follows the active theme.</p>
    </div>
    <eva-table>
      <thead>
        <tr><th>Token</th><th>Swatch</th><th>Value</th><th>Role</th></tr>
      </thead>
      <tbody>
        @for (row of tokens(); track row.name) {
          <tr>
            <td class="eu-td-mono">{{ row.name }}</td>
            <td>@if (row.swatch) { <span class="sw" [style.background]="'var(' + row.name + ')'"></span> }</td>
            <td class="eu-td-mono">{{ row.value || '—' }}</td>
            <td>{{ row.desc }}</td>
          </tr>
        }
      </tbody>
    </eva-table>
    <div class="prose">
      <app-code-block [code]="tokensCode" />

      <h2 id="post-processing">Post-processing</h2>
      <p>
        Modern and Mono can add bloom, vignette and grain through WebGPU. Use the <b>FX</b> menu in the header to toggle it, or
        <code>EvaPostService</code> from code. It is a no-op in Original and in browsers without WebGPU.
      </p>
      <app-code-block [code]="postCode" />

      <h2 id="extras">Extras</h2>
      <ul>
        <li><code>[evaOverlayTheme]</code> — carries the theme into CDK overlays rendered outside <code>eva-shell</code>.</li>
        <li><code>eva-field</code> and <code>eva-multi-select</code> — form pieces that have no counterpart in the original.</li>
        <li><code>parseEvaColor</code>, <code>readEvaTokens</code> — read tokens from TypeScript, e.g. for canvas drawing.</li>
      </ul>
      <app-code-block [code]="tokensTsCode" />
    </div>
    <app-pager />
  `,
  styles: `
    .th-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }
    .th-active { font: 400 12.5px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .th-active b { color: var(--eu-ink); font-weight: 400; margin-right: 8px; }
    .ed { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); align-items: start; margin-bottom: 18px; max-width: 980px; }
    .ed-controls { display: flex; flex-direction: column; gap: 14px; padding: 16px; background: var(--eu-surface); border: 1.5px solid var(--eu-border-soft); }
    .ed-field { display: flex; align-items: center; gap: 10px; font: 400 12.5px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ed-field code { color: var(--eu-accent); }
    .ed-lbl { font: 400 12.5px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ed-color { width: 56px; height: 32px; padding: 0; border: 1.5px solid var(--eu-border); background: var(--eu-surface-2); cursor: pointer; }
    .ed-color:disabled { opacity: 0.4; cursor: not-allowed; }
    .sw { display: inline-block; width: 44px; height: 16px; border: 1px solid var(--eu-border-soft); vertical-align: middle; }
    eva-table { display: block; margin-bottom: 18px; max-width: 980px; }
  `,
})
export class ThemingPageComponent {
  protected readonly svc = inject(EvaThemeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly themes = EVA_THEMES;
  protected readonly presets: readonly EvaThemePreset[] = DEMO_PRESETS;

  protected readonly accent = signal('#ff7a1a');
  protected readonly bg = signal('#0a0a0f');
  protected readonly customBg = signal(false);
  protected readonly base = signal<EvaTheme>('original');

  protected readonly tokens = signal<readonly TokenRow[]>(TOKEN_LIST.map(([name, swatch, desc]) => ({ name, swatch, desc, value: '' })));

  protected readonly activeLabel = computed(() => {
    const p = this.svc.preset();
    return p ? p.label : (this.themes.find((t) => t.id === this.svc.theme())?.label ?? this.svc.theme());
  });

  protected readonly editorCode = computed(() => {
    const lines = [`  id: 'brand'`, `  label: 'Brand'`, `  accent: '${this.accent()}'`];
    if (this.customBg()) lines.push(`  bg: '${this.bg()}'`);
    if (this.base() !== 'original') lines.push(`  base: '${this.base()}'`);
    return `import { createEvaTheme, provideEvaTheme } from '@isawyourei/eva-ui';\n\nconst brand = createEvaTheme({\n${lines.join(',\n')},\n});\n\n// app.config.ts\nprovideEvaTheme({ default: brand, presets: [brand] });\n// or at runtime: inject(EvaThemeService).setPreset(brand);`;
  });

  protected readonly switchCode = `const themes = inject(EvaThemeService);

themes.setTheme('modern');              // 'original' | 'modern' | 'mono'
themes.setPreset(EVA_PRESET_CRIMSON);   // a preset on top of a built-in theme

themes.theme();    // structural theme (for a preset — its base)
themes.preset();   // active preset or null`;

  protected readonly tokensCode = `/* use tokens, never hard-coded colours */
.panel {
  background: var(--eu-surface);
  border: 1.5px solid var(--eu-border);
  color: var(--eu-ink);
  box-shadow: var(--eu-glow);
}`;

  protected readonly postCode = `const post = inject(EvaPostService);

post.enabled();         // Signal<boolean>
post.supported();       // Signal<boolean>: WebGPU present and no failure
post.toggle();          // also the "P" key; stored in localStorage['eva-ui:post']`;

  protected readonly tokensTsCode = `import { readEvaTokens } from '@isawyourei/eva-ui';

const tokens = readEvaTokens(shellElement);   // parsed --eu-* values, e.g. for a canvas`;

  constructor() {
    /* Перечитываем токены после того, как eva-shell применит новую тему к DOM. */
    afterRenderEffect({
      read: () => {
        this.svc.theme();
        this.svc.preset();
        const style = getComputedStyle(this.host.nativeElement);
        this.tokens.set(
          TOKEN_LIST.map(([name, swatch, desc]) => ({ name, swatch, desc, value: style.getPropertyValue(name).trim() })),
        );
      },
    });
  }

  protected isBuiltinActive(id: EvaTheme): boolean {
    return this.svc.preset() === null && this.svc.theme() === id;
  }

  protected isPresetActive(id: string): boolean {
    return this.svc.preset()?.id === id;
  }

  protected onAccent(e: Event): void {
    this.accent.set((e.target as HTMLInputElement).value);
    this.apply();
  }

  protected onBg(e: Event): void {
    this.bg.set((e.target as HTMLInputElement).value);
    this.apply();
  }

  protected onCustomBg(on: boolean): void {
    this.customBg.set(on);
    this.apply();
  }

  protected onBase(t: EvaTheme): void {
    this.base.set(t);
    this.apply();
  }

  /** Строит пресет из параметров редактора и применяет его. */
  protected apply(): void {
    this.svc.setPreset(
      createEvaTheme({
        id: 'custom',
        label: 'Custom',
        accent: this.accent(),
        base: this.base(),
        ...(this.customBg() ? { bg: this.bg() } : {}),
      }),
    );
  }

  protected reset(): void {
    this.svc.setTheme('original');
  }
}
