import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, output, signal } from '@angular/core';
import { createEvaTheme, EVA_THEMES, EvaPostService, EvaThemeService, type EvaTheme, type EvaThemePreset } from '@isawreirecently/eva-ui';
import { DEMO_PRESETS } from '../theme-presets';
import { SearchService } from './search.service';
import { SiteRouter } from './router.service';

/**
 * Шапка: логотип, навигация по разделам, поиск ⌘K и FX — выбор темы (Original / Modern / Mono)
 * и переключатель Post-processing. На кнопках тем сохранён `data-theme-btn="<id>"`.
 */
@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:pointerdown)': 'outside($event)', '(document:keydown.escape)': 'closeFx()' },
  template: `
    <header class="hd">
      <button type="button" class="hd-burger" aria-label="Menu" (click)="menu.emit()">☰</button>
      <a class="hd-logo" href="#/"><span class="hd-jp">弐拾六</span> EVA-UI</a>

      <nav class="hd-nav" aria-label="Sections">
        @for (n of nav; track n.id) {
          <a class="hd-link" [class.hd-on]="n.id === top()" [href]="n.href">{{ n.label }}</a>
        }
      </nav>

      <button type="button" class="hd-search" (click)="search.show()" (pointerenter)="search.loadCatalog()" (focus)="search.loadCatalog()">
        <span>Search…</span><kbd>{{ isMac ? '⌘K' : 'Ctrl K' }}</kbd>
      </button>

      <div class="hd-fx">
        <button type="button" class="hd-fx-btn" [attr.aria-expanded]="fxOpen()" (click)="fxOpen() ? closeFx() : fxOpen.set(true)">FX</button>
        @if (fxOpen()) {
          <div class="hd-fx-pop" role="group" aria-label="FX">
            <p class="hd-fx-label">Theme</p>
            <div class="hd-themes">
              @for (t of themes; track t.id) {
                <button
                  type="button"
                  class="th-btn"
                  [attr.data-theme-btn]="t.id"
                  [attr.aria-pressed]="isActive(t.id)"
                  (click)="setTheme(t.id)"
                >
                  {{ t.label }}
                </button>
              }
            </div>
            <p class="hd-fx-label">Presets</p>
            <div class="hd-themes">
              @for (p of presets; track p.id) {
                <button
                  type="button"
                  class="th-btn"
                  [attr.data-theme-btn]="p.id"
                  [attr.aria-pressed]="svc.preset()?.id === p.id"
                  (click)="svc.setPreset(p)"
                >
                  {{ p.label.split(' ')[0] }}
                </button>
              }
            </div>
            <p class="hd-fx-label">Custom theme</p>
            <div class="hd-custom">
              <input class="hd-color" type="color" aria-label="Accent colour" [value]="custom()" (input)="onPick($event)" />
              <code class="hd-hex">{{ custom() }}</code>
              <button type="button" class="th-btn" data-theme-btn="custom" [attr.aria-pressed]="svc.preset()?.id === 'custom'" (click)="applyCustom()">Apply</button>
            </div>
            <p class="hd-fx-note hd-fx-note-top">Drag the picker to preview, then press Apply to keep it. One accent builds the whole palette. <a href="#/docs/theming">Theme editor →</a></p>
            <p class="hd-fx-label">Post-processing</p>
            <button
              type="button"
              class="th-btn hd-post"
              data-post-toggle
              role="switch"
              [attr.aria-checked]="post.enabled()"
              [disabled]="!postAvailable()"
              (click)="post.toggle()"
            >
              {{ post.enabled() && postAvailable() ? 'ON' : 'OFF' }}
            </button>
            @if (!post.supported()) {
              <p class="hd-fx-note">WebGPU is not available in this browser.</p>
            } @else if (!postAvailable()) {
              <p class="hd-fx-note">Only affects the Modern and Mono themes.</p>
            }
          </div>
        }
      </div>
    </header>
  `,
  styles: `
    :host { display: contents; }
    .hd { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; gap: 12px 22px; height: 56px; padding: 0 20px; background: var(--eu-surface); border-bottom: 1.5px solid var(--eu-border); }
    .hd-logo { font: 700 24px/1 var(--eva-telop), sans-serif; letter-spacing: 0.12em; color: var(--eu-accent); text-decoration: none; text-shadow: var(--eu-glow); white-space: nowrap; }
    .hd-jp { font-size: 16px; letter-spacing: 0.04em; color: var(--eu-muted); text-shadow: none; margin-right: 6px; }
    .hd-nav { display: flex; gap: 4px; margin-right: auto; }
    .hd-link { padding: 6px 10px; font: 400 13px/1 var(--eva-mono), monospace; letter-spacing: 0.06em; text-transform: uppercase; color: var(--eu-muted); text-decoration: none; border-bottom: 2px solid transparent; }
    .hd-link:hover { color: var(--eu-ink); }
    .hd-on { color: var(--eu-accent); border-bottom-color: var(--eu-accent); }
    .hd-burger { display: none; padding: 4px 10px; font-size: 18px; color: var(--eu-accent); background: var(--eu-surface-2); border: 1.5px solid var(--eu-border); cursor: pointer; }
    .hd-search { display: flex; align-items: center; justify-content: space-between; gap: 18px; min-width: 200px; padding: 7px 10px; font: 400 12.5px/1 var(--eva-mono), monospace; color: var(--eu-muted); background: var(--eu-bg); border: 1.5px solid var(--eu-border-soft); cursor: pointer; }
    .hd-search:hover { border-color: var(--eu-accent); color: var(--eu-ink); }
    .hd-search kbd { font: inherit; font-size: 11px; padding: 2px 5px; border: 1px solid var(--eu-border-soft); color: var(--eu-muted); }
    .hd-fx { position: relative; }
    .hd-fx-btn { padding: 7px 12px; font: 700 12.5px/1 var(--eva-mono), monospace; letter-spacing: 0.14em; color: var(--eu-accent); background: var(--eu-surface-2); border: 1.5px solid var(--eu-border); cursor: pointer; }
    .hd-fx-btn[aria-expanded='true'], .hd-fx-btn:hover { border-color: var(--eu-accent); }
    .hd-fx-pop { position: absolute; right: 0; top: calc(100% + 8px); z-index: 50; width: 270px; padding: 14px; background: var(--eu-surface); border: 1.5px solid var(--eu-accent); box-shadow: var(--eu-glow); }
    .hd-fx-label { margin: 0 0 8px; font: 700 11px/1 var(--eva-mono), monospace; letter-spacing: 0.16em; text-transform: uppercase; color: var(--eu-muted); }
    .hd-themes { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .th-btn { padding: 6px 10px; font: 400 12px/1 var(--eva-mono), monospace; letter-spacing: 0.06em; color: var(--eu-ink); background: var(--eu-surface-2); border: 1.5px solid var(--eu-border-soft); cursor: pointer; }
    .th-btn:hover:not(:disabled) { border-color: var(--eu-accent); }
    .th-btn[aria-pressed='true'], .th-btn[aria-checked='true'] { color: var(--eu-accent-ink); background: var(--eu-accent); border-color: var(--eu-accent); }
    .th-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .hd-post { min-width: 56px; }
    .hd-custom { display: flex; align-items: center; gap: 8px; }
    .hd-color { width: 36px; height: 30px; padding: 0; background: none; border: 1.5px solid var(--eu-border-soft); cursor: pointer; }
    .hd-hex { flex: 1; font: 400 12px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .hd-fx-note.hd-fx-note-top { margin: 8px 0 14px; }
    .hd-fx-note a { color: var(--eu-accent); }
    .hd-fx-note { margin: 8px 0 0; font: 400 11px/1.4 var(--eva-mono), monospace; color: var(--eu-muted); }
    @media (max-width: 1000px) {
      .hd-nav { display: none; }
      .hd-burger { display: inline-block; }
      .hd-logo { margin-right: auto; }
      .hd-search { min-width: 0; }
      .hd-search span { display: none; }
    }
  `,
})
export class HeaderComponent {
  private readonly themeSvc = inject(EvaThemeService);
  protected readonly svc = this.themeSvc;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(SiteRouter);
  protected readonly search = inject(SearchService);
  protected readonly post = inject(EvaPostService);

  /** Нажата кнопка меню (мобильный сайдбар). */
  readonly menu = output<void>();

  protected readonly themes = EVA_THEMES;
  protected readonly presets = DEMO_PRESETS;
  protected readonly custom = signal('#2fd37a');
  protected readonly fxOpen = signal(false);
  protected readonly isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  protected readonly nav = [
    { id: 'docs', label: 'Docs', href: '#/docs/introduction' },
    { id: 'components', label: 'Components', href: '#/components' },
    { id: 'blocks', label: 'Blocks', href: '#/blocks' },
    { id: 'typeset', label: 'Typeset', href: '#/typeset' },
    { id: 'overview', label: 'Overview', href: '#/' },
  ] as const;

  protected readonly top = computed(() => {
    const k = this.router.route().kind;
    if (k === 'component') return 'components';
    if (k === 'block') return 'blocks';
    return k;
  });

  /** Пост-обработка рисуется только в Modern и Mono (структурная тема не `original`). */
  protected readonly postAvailable = computed(() => this.post.supported() && this.themeSvc.theme() !== 'original');

  protected isActive(id: EvaTheme): boolean {
    return this.themeSvc.preset() === null && this.themeSvc.theme() === id;
  }

  /** Пипетка: тема меняется вживую, но не сохраняется — это только предпросмотр. */
  protected onPick(e: Event): void {
    this.custom.set((e.target as HTMLInputElement).value);
    this.themeSvc.previewPreset(this.customPreset());
  }

  /** Apply: закрепляет цвет, сохраняет его (переживёт перезагрузку) и закрывает окно. */
  protected applyCustom(): void {
    this.themeSvc.setPreset(this.customPreset());
    this.fxOpen.set(false);
  }

  /** Закрытие окна: непримённый предпросмотр откатывается. */
  protected closeFx(): void {
    this.themeSvc.cancelPreview();
    this.fxOpen.set(false);
  }

  private customPreset(): EvaThemePreset {
    return createEvaTheme({ id: 'custom', label: 'Custom', accent: this.custom(), base: this.themeSvc.theme() });
  }

  protected setTheme(id: EvaTheme): void {
    this.themeSvc.setTheme(id);
  }

  protected outside(e: PointerEvent): void {
    if (this.fxOpen() && !this.host.nativeElement.querySelector('.hd-fx')?.contains(e.target as Node)) this.closeFx();
  }
}
