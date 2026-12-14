import { computed, Injectable, signal } from '@angular/core';
import { EVA_DEFAULT_THEME, evaDataTheme, evaIsFui, type EvaTheme, isEvaTheme } from './eva-theme';

const STORAGE_KEY = 'eva-ui:theme';

/** Хранит активную тему EVA-UI (сигнал) и сохраняет выбор в localStorage. */
@Injectable({ providedIn: 'root' })
export class EvaThemeService {
  private readonly state = signal<EvaTheme>(this.restore());

  /** Текущая тема (только чтение). */
  readonly theme = this.state.asReadonly();

  /** Значение `data-theme` для CSS (нужно оверлеям, которые рендерятся вне `eva-shell`). */
  readonly dataTheme = computed(() => evaDataTheme(this.state()));

  /** Нужен ли оверлеям атрибут `data-fui`. */
  readonly fui = computed(() => evaIsFui(this.state()));

  /** Устанавливает тему и запоминает её. */
  setTheme(theme: EvaTheme): void {
    this.state.set(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* хранилище недоступно (приватный режим) — тема живёт только в памяти */
    }
  }

  private restore(): EvaTheme {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return isEvaTheme(saved) ? saved : EVA_DEFAULT_THEME;
    } catch {
      return EVA_DEFAULT_THEME;
    }
  }
}
