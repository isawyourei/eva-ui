import { booleanAttribute, ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { EvaPostLayerComponent } from '../post/eva-post-layer.component';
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
  imports: [EvaPostLayerComponent],
  template: `
    @if (post()) {
      <eva-post-layer />
    }
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'eu-shell',
    '[attr.data-theme]': 'dataTheme()',
    '[attr.data-fui]': 'fui() ? "" : null',
    '[class.eva-shell-contents]': 'contents()',
    '[style]': 'presetVars()',
  },
})
export class EvaShellComponent {
  private readonly themes = inject(EvaThemeService);

  /**
   * Режим «без собственного бокса» (`display: contents`): shell только раздаёт токены темы
   * потомкам и не занимает экран целиком. Нужен при постепенной миграции существующего layout.
   */
  readonly contents = input(false, { transform: booleanAttribute });

  /**
   * Подключить слой пост-обработки (bloom, виньетка, зерно) для тем Modern и Mono.
   * Слой сам ничего не делает без WebGPU и в других темах; `false` убирает его совсем.
   */
  readonly post = input(true, { transform: booleanAttribute });

  /** Явно заданная тема (необязательно). */
  readonly theme = input<EvaTheme>();

  protected readonly dataTheme = computed(() => evaDataTheme(this.themes.theme()));
  protected readonly fui = computed(() => evaIsFui(this.themes.theme()));
  /** Переменные активного пресета (`--eu-*`); у встроенных тем — `null`. */
  protected readonly presetVars = computed(() => this.themes.vars());

  constructor() {
    effect(() => {
      const explicit = this.theme();
      if (explicit) this.themes.setTheme(explicit);
    });
  }
}
