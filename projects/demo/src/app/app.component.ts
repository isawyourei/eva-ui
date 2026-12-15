import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, type Type } from '@angular/core';
import {
  EVA_THEMES,
  EvaShellComponent,
  EvaThemeService,
  EvaToastOutletComponent,
  type EvaTheme,
  type EvaThemePreset,
} from '@isawyourei/eva-ui';
import { SECTIONS, sectionIdFromHash, type DemoSection } from './sections';
import { DEMO_PRESETS } from './theme-presets';

/**
 * Корень демо-сайта: шапка с переключателем тем, боковое меню и контент раздела.
 * Навигация — по `location.hash` (`#/themes`), поэтому работает на GitHub Pages в подпути.
 * Компонент раздела подгружается динамическим `import()` (отдельный lazy-чанк).
 */
@Component({
  selector: 'app-root',
  imports: [EvaShellComponent, EvaToastOutletComponent, NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-shell>
      <header class="hdr">
        <button
          type="button"
          class="hdr-menu"
          aria-label="Меню"
          [attr.aria-expanded]="menuOpen()"
          (click)="menuOpen.set(!menuOpen())"
        >
          ☰
        </button>
        <a class="hdr-title" href="#/intro">EVA-UI <span class="hdr-sub">DEMO</span></a>
        <div class="hdr-themes" role="group" aria-label="Тема">
          @for (t of themes; track t.id) {
            <button
              type="button"
              class="th-btn"
              [attr.data-theme-btn]="t.id"
              [attr.aria-pressed]="isBuiltinActive(t.id)"
              (click)="setTheme(t.id)"
            >
              {{ t.label }}
            </button>
          }
          @for (p of presets; track p.id) {
            <button
              type="button"
              class="th-btn"
              [attr.data-theme-btn]="p.id"
              [attr.aria-pressed]="isPresetActive(p.id)"
              (click)="setPreset(p)"
            >
              {{ p.label }}
            </button>
          }
        </div>
      </header>

      <div class="layout">
        <nav class="nav" [class.nav-open]="menuOpen()" aria-label="Разделы">
          @for (s of sections; track s.id) {
            <a class="nav-item" [href]="'#/' + s.id" [attr.aria-current]="s.id === current().id ? 'page' : null" [title]="s.hint">
              {{ s.title }}
            </a>
          }
        </nav>
        <main class="main">
          @if (component(); as cmp) {
            <ng-container *ngComponentOutlet="cmp" />
          } @else if (loadError()) {
            <p class="load-msg">Не удалось загрузить раздел. Обновите страницу.</p>
          } @else {
            <p class="load-msg">ЗАГРУЗКА…</p>
          }
        </main>
      </div>
      <eva-toast-outlet />
    </eva-shell>
  `,
  styles: `
    :host { display: contents; }
    .hdr {
      position: sticky;
      top: 0;
      z-index: 40;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 20px;
      padding: 10px 20px;
      background: var(--eu-surface);
      border-bottom: 1.5px solid var(--eu-border);
    }
    .hdr-title {
      font: 700 26px/1 var(--eva-telop), sans-serif;
      letter-spacing: 0.12em;
      color: var(--eu-accent);
      text-decoration: none;
      text-shadow: var(--eu-glow);
    }
    .hdr-sub { color: var(--eu-muted); font-size: 14px; letter-spacing: 0.2em; }
    .hdr-menu {
      display: none;
      padding: 4px 10px;
      font-size: 18px;
      color: var(--eu-accent);
      background: var(--eu-surface-2);
      border: 1.5px solid var(--eu-border);
      cursor: pointer;
    }
    .hdr-themes { display: flex; flex-wrap: wrap; gap: 6px; margin-left: auto; }
    .th-btn {
      padding: 5px 10px;
      font: 400 12px/1 var(--eva-mono), monospace;
      letter-spacing: 0.06em;
      color: var(--eu-ink);
      background: var(--eu-surface-2);
      border: 1.5px solid var(--eu-border-soft);
      cursor: pointer;
    }
    .th-btn:hover { border-color: var(--eu-accent); }
    .th-btn[aria-pressed='true'] { color: var(--eu-accent-ink); background: var(--eu-accent); border-color: var(--eu-accent); }
    .layout { display: grid; grid-template-columns: 240px minmax(0, 1fr); flex: 1; min-height: 0; }
    .nav {
      position: sticky;
      top: 56px;
      align-self: start;
      max-height: calc(100dvh - 56px);
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      padding: 14px 0;
      background: var(--eu-surface);
      border-right: 1.5px solid var(--eu-border-soft);
    }
    .nav-item {
      padding: 9px 20px;
      font: 700 16px/1.2 var(--eva-telop), sans-serif;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--eu-muted);
      text-decoration: none;
      border-left: 3px solid transparent;
    }
    .nav-item:hover { color: var(--eu-ink); background: var(--eu-surface-2); }
    .nav-item[aria-current='page'] { color: var(--eu-accent); border-left-color: var(--eu-accent); background: var(--eu-surface-2); }
    .main { min-width: 0; padding: 28px clamp(14px, 3vw, 36px) 64px; }
    .load-msg { font: 400 13px/1 var(--eva-mono), monospace; color: var(--eu-muted); letter-spacing: 0.1em; }
    @media (max-width: 820px) {
      .hdr-menu { display: inline-block; }
      .hdr-themes { margin-left: 0; width: 100%; }
      .layout { grid-template-columns: minmax(0, 1fr); }
      .nav { display: none; position: static; max-height: none; border-right: 0; border-bottom: 1.5px solid var(--eu-border-soft); }
      .nav.nav-open { display: flex; }
    }
  `,
})
export class AppComponent {
  private readonly svc = inject(EvaThemeService);

  protected readonly themes = EVA_THEMES;
  protected readonly presets: readonly EvaThemePreset[] = DEMO_PRESETS;
  protected readonly sections: readonly DemoSection[] = SECTIONS;

  protected readonly menuOpen = signal(false);
  protected readonly current = signal<DemoSection>(SECTIONS[0] as DemoSection);
  protected readonly component = signal<Type<unknown> | null>(null);
  protected readonly loadError = signal(false);

  /** Номер последней загрузки: защищает от гонки при быстрой смене разделов. */
  private loadSeq = 0;

  constructor() {
    const onHash = (): void => void this.open(sectionIdFromHash(location.hash));
    window.addEventListener('hashchange', onHash);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('hashchange', onHash));
    onHash();
  }

  protected isBuiltinActive(id: EvaTheme): boolean {
    return this.svc.preset() === null && this.svc.theme() === id;
  }

  protected isPresetActive(id: string): boolean {
    return this.svc.preset()?.id === id;
  }

  protected setTheme(t: EvaTheme): void {
    this.svc.setTheme(t);
  }

  protected setPreset(p: EvaThemePreset): void {
    this.svc.setPreset(p);
  }

  /** Подгружает компонент раздела и показывает его. */
  private async open(id: string): Promise<void> {
    const section = SECTIONS.find((s) => s.id === id) ?? (SECTIONS[0] as DemoSection);
    const seq = ++this.loadSeq;
    this.current.set(section);
    this.menuOpen.set(false);
    this.loadError.set(false);
    this.component.set(null);
    try {
      const cmp = await section.load();
      if (seq !== this.loadSeq) return;
      this.component.set(cmp);
      window.scrollTo({ top: 0 });
    } catch {
      if (seq === this.loadSeq) this.loadError.set(true);
    }
  }
}

