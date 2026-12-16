import type { Type } from '@angular/core';
import type { Route } from '../site/site-map';

/** Загруженная страница: класс компонента и его входы. */
export interface LoadedPage {
  readonly type: Type<unknown>;
  readonly inputs: Record<string, unknown>;
}

/** Загружает (lazy) компонент страницы для маршрута. */
export async function loadPage(route: Route): Promise<LoadedPage> {
  switch (route.kind) {
    case 'docs': {
      switch (route.slug) {
        case 'introduction':
          return { type: (await import('./docs/introduction.page')).IntroductionPageComponent, inputs: {} };
        case 'installation':
          return { type: (await import('./docs/installation.page')).InstallationPageComponent, inputs: {} };
        case 'theming':
          return { type: (await import('./docs/theming.page')).ThemingPageComponent, inputs: {} };
        default:
          return { type: (await import('./docs/motion-sound.page')).MotionSoundPageComponent, inputs: {} };
      }
    }
    case 'component':
      return { type: (await import('./component-page.component')).ComponentPageComponent, inputs: { slug: route.slug } };
    case 'components':
      return { type: (await import('./index-page.component')).IndexPageComponent, inputs: { kind: 'components' } };
    case 'blocks':
      return { type: (await import('./index-page.component')).IndexPageComponent, inputs: { kind: 'blocks' } };
    case 'block':
      return { type: (await import('./component-page.component')).ComponentPageComponent, inputs: { slug: route.slug } };
    case 'overview':
      return { type: (await import('./overview.page')).OverviewPageComponent, inputs: {} };
    case 'typeset':
      return { type: (await import('./typeset.page')).TypesetPageComponent, inputs: {} };
    default:
      return { type: (await import('./stub-page.component')).StubPageComponent, inputs: { kind: 'not-found' } };
  }
}
