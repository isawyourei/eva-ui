import { computed, inject, Injectable, InjectionToken, makeEnvironmentProviders, signal, type EnvironmentProviders } from '@angular/core';
import { EVA_DEFAULT_THEME, evaDataTheme, evaIsFui, type EvaSkinTheme, type EvaTheme, isEvaTheme } from './eva-theme';
import type { EvaThemePreset } from './eva-theme-preset';

const STORAGE_KEY = 'eva-ui:theme';
/** Полное описание пресета, которого нет в реестре (например, собранного пользователем через `createEvaTheme`). */
const CUSTOM_KEY = 'eva-ui:theme-custom';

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

  /** Снимок темы до предпросмотра; `null`, пока предпросмотр не идёт. */
  private beforePreview: { readonly builtin: EvaTheme; readonly preset: EvaThemePreset | null } | null = null;

  /**
   * Временно показывает пресет, не сохраняя его (живой предпросмотр, например с пипетки).
   * Закрепляется вызовом {@link setPreset}, откатывается вызовом {@link cancelPreview}.
   */
  previewPreset(preset: EvaThemePreset): void {
    this.beforePreview ??= { builtin: this.builtin(), preset: this.active() };
    this.active.set(preset);
  }

  /** Возвращает тему, которая была до предпросмотра. Без предпросмотра ничего не делает. */
  cancelPreview(): void {
    if (!this.beforePreview) return;
    this.builtin.set(this.beforePreview.builtin);
    this.active.set(this.beforePreview.preset);
    this.beforePreview = null;
  }

  /** Выбирает встроенную тему и запоминает её. */
  setTheme(theme: EvaTheme): void {
    this.beforePreview = null;
    this.builtin.set(theme);
    this.active.set(null);
    this.save(theme);
  }

  /** Применяет пресет (и регистрирует его для восстановления) и запоминает выбор. */
  setPreset(preset: EvaThemePreset): void {
    this.beforePreview = null;
    this.registry.set(preset.id, preset);
    this.active.set(preset);
    this.save(preset.id);
    this.saveCustom(preset);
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
    const preset = saved ? (this.registry.get(saved) ?? this.loadCustom(saved)) : undefined;
    if (preset) return void this.active.set(preset);
    if (typeof def === 'string') this.builtin.set(def);
    else if (def) this.active.set(def);
  }

  /** Пресет вне реестра хранится целиком (id + переменные), иначе после перезагрузки его не восстановить. */
  private saveCustom(preset: EvaThemePreset): void {
    if (this.config.persist === false) return;
    const known = (this.config.presets ?? []).some((p) => p.id === preset.id) || (typeof this.config.default !== 'string' && this.config.default?.id === preset.id);
    try {
      if (known) localStorage.removeItem(CUSTOM_KEY);
      else localStorage.setItem(CUSTOM_KEY, JSON.stringify(preset));
    } catch {
      /* хранилище недоступно */
    }
  }

  private loadCustom(id: string): EvaThemePreset | undefined {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      if (!raw) return undefined;
      const p: unknown = JSON.parse(raw);
      if (!p || typeof p !== 'object') return undefined;
      const { id: pid, label, base, vars } = p as Partial<EvaThemePreset>;
      if (pid !== id || typeof label !== 'string' || !base || !isEvaTheme(base) || !vars || typeof vars !== 'object') return undefined;
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(vars)) if (k.startsWith('--eu-') && typeof v === 'string') clean[k] = v;
      return { id: pid, label, base, vars: clean };
    } catch {
      return undefined;
    }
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
