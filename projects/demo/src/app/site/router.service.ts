import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { pagePathOf, parseHash, type Route } from './site-map';

/** Хэш-роутер демо-сайта: `#/docs/theming`, `#/components/<slug>`, `#/blocks/<slug>`. Работает на GitHub Pages в подпути. */
@Injectable({ providedIn: 'root' })
export class SiteRouter {
  private readonly state = signal<Route>(parseHash(location.hash));
  private pendingAnchor: string | null = null;

  /** Текущий маршрут. */
  readonly route = this.state.asReadonly();

  constructor() {
    const onHash = (): void => {
      this.state.set(parseHash(location.hash));
      if (this.pendingAnchor) this.scrollToAnchor(this.pendingAnchor);
      else window.scrollTo({ top: 0 });
      this.pendingAnchor = null;
    };
    window.addEventListener('hashchange', onHash);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('hashchange', onHash));
  }

  /** Путь текущей страницы (`docs/theming`, `components/tabs`, `''` — Overview). */
  pagePath(): string | null {
    return pagePathOf(this.state());
  }

  /** Переходит на страницу по пути (`components/tabs`); `anchor` — id заголовка, к которому прокрутить после загрузки. */
  go(path: string, anchor: string | null = null): void {
    const next = path ? `#/${path}` : '#/';
    if (location.hash === next || (next === '#/' && !location.hash)) {
      if (anchor) this.scrollToAnchor(anchor);
      return;
    }
    this.pendingAnchor = anchor;
    location.hash = next;
  }

  /** Ждёт появления элемента (страницы грузятся лениво) и прокручивает к нему. */
  scrollToAnchor(id: string): void {
    const started = performance.now();
    const tryScroll = (): void => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ block: 'start' });
        return;
      }
      if (performance.now() - started < 3000) requestAnimationFrame(tryScroll);
    };
    requestAnimationFrame(tryScroll);
  }
}
