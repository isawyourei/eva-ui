import { booleanAttribute, ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { evaDataTheme, evaIsFui, type EvaTheme } from '../theme/eva-theme';
import { EvaThemeService } from '../theme/eva-theme.service';

/**
 * Корневой контейнер EVA-UI: задаёт токены темы на `.eu-shell`.
 * Оборачивает страницу, layout или отдельную панель.
 *
 * Если `theme` не задан, берётся тема из `EvaThemeService`;
 * если задан — становится текущей темой сервиса.
 */
@Component({
  selector: 'eva-shell',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'eu-shell',
    '[attr.data-theme]': 'dataTheme()',
    '[attr.data-fui]': 'fui() ? "" : null',
    '[class.eva-shell-contents]': 'contents()',
  },
})
export class EvaShellComponent {
  private readonly themes = inject(EvaThemeService);

  /**
   * Режим «без собственного бокса» (`display: contents`): shell только раздаёт токены темы
   * потомкам и не занимает экран целиком. Нужен при постепенной миграции существующего layout.
   */
  readonly contents = input(false, { transform: booleanAttribute });

  /** Явно заданная тема (необязательно). */
  readonly theme = input<EvaTheme>();

  protected readonly dataTheme = computed(() => evaDataTheme(this.themes.theme()));
  protected readonly fui = computed(() => evaIsFui(this.themes.theme()));

  constructor() {
    effect(() => {
      const explicit = this.theme();
      if (explicit) this.themes.setTheme(explicit);
    });
  }
}
