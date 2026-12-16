import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, signal, type Type } from '@angular/core';
import { EvaShellComponent, EvaToastOutletComponent } from '@isawreirecently/eva-ui';
import { HeaderComponent } from './site/header.component';
import { SearchDialogComponent } from './site/search-dialog.component';
import { SidebarComponent } from './site/sidebar.component';
import { TocComponent } from './site/toc.component';
import { SiteRouter } from './site/router.service';
import { loadPage } from './pages/page-loader';

/**
 * Корень демо-сайта: шапка (FX, поиск), левый сайдбар, контент страницы и правая колонка «On this page».
 * Страницы грузятся динамическим `import()` по хэш-маршруту (`#/docs/...`, `#/components/<slug>`, `#/blocks/...`).
 */
@Component({
  selector: 'app-root',
  imports: [EvaShellComponent, EvaToastOutletComponent, NgComponentOutlet, HeaderComponent, SidebarComponent, TocComponent, SearchDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-shell>
      <app-header (menu)="menuOpen.set(!menuOpen())" />
      <div class="layout" [class.layout-wide]="wide()">
        <aside class="side" [class.side-open]="menuOpen()"><app-sidebar (click)="menuOpen.set(false)" /></aside>
        <main class="main">
          <div class="page">
            @if (page(); as p) {
              <ng-container *ngComponentOutlet="p.type; inputs: p.inputs" />
            } @else if (loadError()) {
              <p class="load-msg">Could not load the page. Reload the site.</p>
            } @else {
              <p class="load-msg">LOADING…</p>
            }
          </div>
        </main>
        @if (!wide()) {
          <aside class="toc"><app-toc /></aside>
        }
      </div>
      <eva-toast-outlet />
      <app-search-dialog />
    </eva-shell>
  `,
  styles: `
    :host { display: contents; }
    .layout { display: grid; grid-template-columns: 260px minmax(0, 1fr) 220px; flex: 1; min-height: 0; }
    .layout-wide { grid-template-columns: 260px minmax(0, 1fr); }
    .side { position: sticky; top: 56px; align-self: start; max-height: calc(100dvh - 56px); overflow-y: auto; background: var(--eu-surface); border-right: 1.5px solid var(--eu-border-soft); }
    .main { min-width: 0; padding: 32px clamp(16px, 3vw, 44px) 72px; }
    .page { max-width: 980px; margin: 0 auto; }
    .layout-wide .page { max-width: 1280px; }
    .toc { padding: 32px 18px 0 0; }
    .load-msg { font: 400 13px/1 var(--eva-mono), monospace; color: var(--eu-muted); letter-spacing: 0.1em; }
    @media (max-width: 1180px) {
      .layout, .layout-wide { grid-template-columns: 240px minmax(0, 1fr); }
      .toc { display: none; }
    }
    @media (max-width: 820px) {
      .layout, .layout-wide { grid-template-columns: minmax(0, 1fr); }
      .side { display: none; position: static; max-height: none; border-right: 0; border-bottom: 1.5px solid var(--eu-border-soft); }
      .side.side-open { display: block; }
    }
  `,
})
export class AppComponent {
  private readonly router = inject(SiteRouter);

  protected readonly menuOpen = signal(false);
  protected readonly page = signal<{ type: Type<unknown>; inputs: Record<string, unknown> } | null>(null);
  protected readonly loadError = signal(false);
  /** На Overview и Typeset правая колонка не нужна — страницам нужна вся ширина. */
  protected readonly wide = signal(false);

  constructor() {
    effect((onCleanup) => {
      const route = this.router.route();
      let stale = false;
      onCleanup(() => (stale = true));
      this.menuOpen.set(false);
      this.loadError.set(false);
      this.page.set(null);
      this.wide.set(route.kind === 'overview' || route.kind === 'typeset');
      loadPage(route).then(
        (p) => {
          if (!stale) this.page.set(p);
        },
        () => {
          if (!stale) this.loadError.set(true);
        },
      );
    });
  }
}
