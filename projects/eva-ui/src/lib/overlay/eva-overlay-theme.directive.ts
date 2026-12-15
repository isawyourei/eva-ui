import { Directive, inject } from '@angular/core';
import { EvaThemeService } from '../theme/eva-theme.service';

/**
 * Переносит токены темы на содержимое оверлея. Оверлеи CDK рендерятся в `body`, вне `eva-shell`,
 * поэтому без этой директивы панель не получила бы цвета и шрифты. Ставится на корневой элемент панели.
 */
@Directive({
  selector: '[evaOverlayTheme]',
  host: {
    class: 'eu-shell eva-shell-contents',
    '[attr.data-theme]': 'themes.dataTheme()',
    '[attr.data-fui]': 'themes.fui() ? "" : null',
    '[style]': 'themes.vars()',
  },
})
export class EvaOverlayThemeDirective {
  protected readonly themes = inject(EvaThemeService);
}
