import { computed, inject, Injectable, InjectionToken, makeEnvironmentProviders, signal, type EnvironmentProviders } from '@angular/core';
import { EVA_DEFAULT_THEME, evaDataTheme, evaIsFui, type EvaSkinTheme, type EvaTheme, isEvaTheme } from './eva-theme';
import type { EvaThemePreset } from './eva-theme-preset';

const STORAGE_KEY = 'eva-ui:theme';

/** Настройки темы приложения; задаются через {@link provideEvaTheme}. */
export interface EvaThemeConfig {
  /** Тема по умолчанию: встроенная или пресет (применяется, пока пользователь не выбрал свою). */
  readonly default?: EvaTheme | EvaThemePreset;
  /** Пресеты, доступные для восстановления сохранённого выбора по идентификатору. */
  readonly presets?: readonly EvaThemePreset[];
  /** Запоминать выбор пользователя в localStorage (по умолчанию да). */
  readonly persist?: boolean;
}

/** Токен настроек темы. */
export const EVA_THEME_CONFIG = new InjectionToken<EvaThemeConfig>('EVA_THEME_CONFIG');

/**
 * Настраивает тему приложения: тему по умолчанию и набор пресетов.
 *
 * @example
 * provideEvaTheme({ default: EVA_PRESET_CRIMSON, presets: [EVA_PRESET_CRIMSON] })
 */
export function provideEvaTheme(config: EvaThemeConfig): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: EVA_THEME_CONFIG, useValue: config }]);
}

/**
 * Хранит активную тему EVA-UI (сигналы) и сохраняет выбор в localStorage.
 * Тема — это встроенная (`original`, `modern`, `mono`) либо пресет поверх встроенной.
 */
@Injectable({ providedIn: 'root' })
export class EvaThemeService {
  private readonly config = inject(EVA_THEME_CONFIG, { optional: true }) ?? {};
  private readonly registry = new Map<string, EvaThemePreset>();
  private readonly builtin = signal<EvaTheme>(EVA_DEFAULT_THEME);
  private readonly active = signal<EvaThemePreset | null>(null);

  /** Структурная тема (для пресета — его основа). Определяет `data-theme`, плоский стиль и пост-обработку. */
  readonly theme = computed<EvaTheme>(() => this.active()?.base ?? this.builtin());

  /** Активный пресет или `null` для встроенной темы. */
  readonly preset = this.active.asReadonly();

  /** Тема для скинов canvas: `custom` для пресета, иначе встроенная. */
  readonly skinTheme = computed<EvaSkinTheme>(() => (this.active() ? 'custom' : this.builtin()));

  /** Значение `data-theme` для CSS (нужно оверлеям, которые рендерятся вне `eva-shell`). */
  readonly dataTheme = computed(() => evaDataTheme(this.theme()));

  /** Нужен ли оверлеям атрибут `data-fui`. */
  readonly fui = computed(() => evaIsFui(this.theme()));

  /** CSS-переменные пресета для inline-стиля контейнера; `null`, если пресет не выбран. */
  readonly vars = computed<Readonly<Record<string, string>> | null>(() => this.active()?.vars ?? null);

  constructor() {
    for (const p of this.config.presets ?? []) this.registry.set(p.id, p);
    const def = this.config.default;
    if (def && typeof def !== 'string') this.registry.set(def.id, def);
    this.restore(def);
  }

  /** Выбирает встроенную тему и запоминает её. */
  setTheme(theme: EvaTheme): void {
    this.builtin.set(theme);
    this.active.set(null);
    this.save(theme);
  }

  /** Применяет пресет (и регистрирует его для восстановления) и запоминает выбор. */
  setPreset(preset: EvaThemePreset): void {
    this.registry.set(preset.id, preset);
    this.active.set(preset);
    this.save(preset.id);
  }

  private restore(def: EvaTheme | EvaThemePreset | undefined): void {
    let saved: string | null = null;
    if (this.config.persist !== false) {
      try {
        saved = localStorage.getItem(STORAGE_KEY);
      } catch {
        saved = null;
      }
    }
    if (saved && isEvaTheme(saved)) return void this.builtin.set(saved);
    const preset = saved ? this.registry.get(saved) : undefined;
    if (preset) return void this.active.set(preset);
    if (typeof def === 'string') this.builtin.set(def);
    else if (def) this.active.set(def);
  }

  private save(id: string): void {
    if (this.config.persist === false) return;
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* хранилище недоступно (приватный режим) — тема живёт только в памяти */
    }
  }
}
