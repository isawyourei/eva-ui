import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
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
import { FormsModule } from '@angular/forms';
import { DEMO_PRESETS } from '../theme-presets';
import { CodeBlockComponent } from '../shared/code-block.component';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Описание токена для таблицы. */
interface TokenRow {
  /** Имя CSS-переменной. */
  readonly name: string;
  /** Показывать ли образец цвета. */
  readonly swatch: boolean;
  /** Текущее значение из computed style. */
  readonly value: string;
}

/** Токены, значения которых показываются в таблице: [имя, образец цвета]. */
const TOKEN_LIST: readonly (readonly [string, boolean])[] = [
  ['--eu-bg', true],
  ['--eu-surface', true],
  ['--eu-surface-2', true],
  ['--eu-accent', true],
  ['--eu-accent-hover', true],
  ['--eu-accent-ink', true],
  ['--eu-border', true],
  ['--eu-border-soft', true],
  ['--eu-ink', true],
  ['--eu-muted', true],
  ['--eu-mint', true],
  ['--eu-alert', true],
  ['--eu-alert-lift', true],
  ['--eu-blue', true],
  ['--eu-warn', true],
  ['--eu-glow', false],
  ['--eu-alert-glow', false],
  ['--eu-ease-out', false],
  ['--eu-beat', false],
];

/** Темы: встроенные, пресеты, редактор темы и таблица токенов `--eu-*`. */
@Component({
  selector: 'app-themes-section',
  imports: [
    FormsModule,
    EvaBadgeComponent,
    EvaButtonDirective,
    EvaCheckboxComponent,
    EvaTableComponent,
    CodeBlockComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Темы</h2>
    <p class="sec-lead">
      Тема — это набор переменных <code>--eu-*</code> на корневом <code>eva-shell</code>. Встроенных тем три; поверх
      любой из них накладывается пресет, собранный функцией <code>createEvaTheme</code> из одного цвета.
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="Встроенные темы и пресеты"
        description="setTheme выбирает встроенную тему, setPreset — пресет поверх неё. Выбор запоминается в localStorage."
        [code]="switchCode"
      >
        <div class="d-row">
          @for (t of themes; track t.id) {
            <button
              evaButton
              type="button"
              [variant]="isBuiltinActive(t.id) ? 'primary' : 'secondary'"
              [attr.data-theme-pick]="t.id"
              (click)="svc.setTheme(t.id)"
            >
              {{ t.label }}
            </button>
          }
          @for (p of presets; track p.id) {
            <button
              evaButton
              type="button"
              [variant]="isPresetActive(p.id) ? 'primary' : 'secondary'"
              [attr.data-theme-pick]="p.id"
              (click)="svc.setPreset(p)"
            >
              {{ p.label }}
            </button>
          }
        </div>
        <p class="d-out" style="margin-top: 12px">
          Активно: <b>{{ activeLabel() }}</b>
          <eva-badge style="margin-left: 8px">base: {{ svc.theme() }}</eva-badge>
        </p>
      </app-demo-block>

      <app-demo-block
        heading="Редактор темы"
        description="Выберите цвет акцента и (по желанию) фон — тема применяется на лету через createEvaTheme и setPreset. Ниже — готовый код для копирования."
        [code]="editorCode()"
        [expanded]="true"
      >
        <div class="ed">
          <div class="ed-controls">
            <label class="ed-field">
              <span class="d-out">Акцент</span>
              <input class="ed-color" type="color" [value]="accent()" (input)="onAccent($event)" />
              <code class="d-inline">{{ accent() }}</code>
            </label>
            <label class="ed-field">
              <span class="d-out">Фон</span>
              <input class="ed-color" type="color" [value]="bg()" [disabled]="!customBg()" (input)="onBg($event)" />
              <code class="d-inline">{{ customBg() ? bg() : 'авто' }}</code>
            </label>
            <eva-checkbox [ngModel]="customBg()" (ngModelChange)="onCustomBg($event)">Свой фон</eva-checkbox>
            <div class="d-row">
              <span class="d-out">Основа:</span>
              @for (t of themes; track t.id) {
                <button
                  evaButton
                  type="button"
                  [variant]="base() === t.id ? 'primary' : 'secondary'"
                  (click)="onBase(t.id)"
                >
                  {{ t.label }}
                </button>
              }
            </div>
            <div class="d-row">
              <button evaButton type="button" variant="primary" (click)="apply()">Применить</button>
              <button evaButton type="button" (click)="reset()">Сбросить (Original)</button>
            </div>
          </div>
          <app-code-block [code]="editorCode()" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Токены темы"
        description="Текущие значения переменных, прочитанные из computed style. Таблица обновляется при смене темы."
        [code]="tokensCode"
      >
        <eva-table>
          <thead>
            <tr>
              <th>Токен</th>
              <th>Образец</th>
              <th>Значение</th>
            </tr>
          </thead>
          <tbody>
            @for (row of tokens(); track row.name) {
              <tr>
                <td class="eu-td-mono">{{ row.name }}</td>
                <td>
                  @if (row.swatch) {
                    <span class="sw" [style.background]="'var(' + row.name + ')'"></span>
                  }
                </td>
                <td class="eu-td-mono">{{ row.value || '—' }}</td>
              </tr>
            }
          </tbody>
        </eva-table>
      </app-demo-block>
    </div>
  `,
  styles: `
    .ed { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); align-items: start; }
    .ed-controls { display: flex; flex-direction: column; gap: 14px; }
    .ed-field { display: flex; align-items: center; gap: 10px; }
    .ed-color { width: 56px; height: 32px; padding: 0; border: 1.5px solid var(--eu-border); background: var(--eu-surface-2); cursor: pointer; }
    .ed-color:disabled { opacity: 0.4; cursor: not-allowed; }
    .sw { display: inline-block; width: 44px; height: 16px; border: 1px solid var(--eu-border-soft); vertical-align: middle; }
  `,
})
export class ThemesSectionComponent {
  protected readonly svc = inject(EvaThemeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly themes = EVA_THEMES;
  protected readonly presets: readonly EvaThemePreset[] = DEMO_PRESETS;

  /** Параметры редактора. */
  protected readonly accent = signal('#ff7a1a');
  protected readonly bg = signal('#0a0a0f');
  protected readonly customBg = signal(false);
  protected readonly base = signal<EvaTheme>('original');

  /** Значения токенов из computed style. */
  protected readonly tokens = signal<readonly TokenRow[]>(TOKEN_LIST.map(([name, swatch]) => ({ name, swatch, value: '' })));

  /** Подпись активной темы. */
  protected readonly activeLabel = computed(() => {
    const p = this.svc.preset();
    return p ? p.label : (this.themes.find((t) => t.id === this.svc.theme())?.label ?? this.svc.theme());
  });

  /** Код `createEvaTheme({...})` для текущих параметров редактора. */
  protected readonly editorCode = computed(() => {
    const lines = [`  id: 'brand'`, `  label: 'Brand'`, `  accent: '${this.accent()}'`];
    if (this.customBg()) lines.push(`  bg: '${this.bg()}'`);
    if (this.base() !== 'original') lines.push(`  base: '${this.base()}'`);
    return `import { createEvaTheme, provideEvaTheme } from '@isawyourei/eva-ui';\n\nconst brand = createEvaTheme({\n${lines.join(',\n')},\n});\n\n// app.config.ts\nprovideEvaTheme({ default: brand, presets: [brand] });\n// или в рантайме: inject(EvaThemeService).setPreset(brand);`;
  });

  protected readonly switchCode = `const themes = inject(EvaThemeService);

themes.setTheme('modern');                 // 'original' | 'modern' | 'mono'
themes.setPreset(EVA_PRESET_CRIMSON);      // готовый пресет

const cyan = createEvaTheme({ id: 'cyan', label: 'Cyan', accent: '#00c8ff' });
const violet = createEvaTheme({ id: 'violet', accent: '#9b6bff', base: 'modern' });
themes.setPreset(cyan);

// чтение состояния
themes.theme();    // структурная тема (для пресета — его base)
themes.preset();   // активный пресет или null`;

  protected readonly tokensCode = `const style = getComputedStyle(shellElement);
style.getPropertyValue('--eu-accent');   // 'rgba(240, 135, 36, 1)'

/* в собственных стилях используйте токены, а не жёсткие цвета */
.panel {
  background: var(--eu-surface);
  border: 1.5px solid var(--eu-border);
  color: var(--eu-ink);
  box-shadow: var(--eu-glow);
}`;

  constructor() {
    /* Перечитываем токены после того, как eva-shell применит новую тему к DOM. */
    afterRenderEffect({
      read: () => {
        this.svc.theme();
        this.svc.preset();
        const style = getComputedStyle(this.host.nativeElement);
        this.tokens.set(
          TOKEN_LIST.map(([name, swatch]) => ({ name, swatch, value: style.getPropertyValue(name).trim() })),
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
