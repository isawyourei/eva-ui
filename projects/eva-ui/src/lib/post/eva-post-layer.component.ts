import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import type { EvaTheme } from '../theme/eva-theme';
import { EvaThemeService } from '../theme/eva-theme.service';
import type { EvaPostHandle } from './eva-post-engine';
import { EvaPostService, type EvaPostMode } from './eva-post.service';

/**
 * Слой пост-обработки для тем Modern и Mono: bloom половинного разрешения на WebGPU
 * от помеченных `data-bloom` инструментов плюс виньетка и плёночное зерно на лёгких
 * фиксированных слоях композитора. Для темы Original (и Crimson) никогда не рисуется.
 *
 * Канвас-слои монтируются, только если одновременно: тема modern/mono, есть `navigator.gpu`,
 * `EvaPostService.enabled()` истинно и не было отказа (device lost, ошибка шейдера).
 * Иначе компонент ничего не рендерит и страница не затрагивается.
 *
 * Обычно подключается автоматически внутри `eva-shell` (вход `post`); отдельно ставится
 * как первый ребёнок позиционируемого контейнера.
 */
@Component({
  selector: 'eva-post-layer',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // класс только у активного слоя: он делает оболочку `position: relative` (см. стили темы)
    '[class.eu-post]': 'active()',
    'aria-hidden': 'true',
  },
})
export class EvaPostLayerComponent {
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly themes = inject(EvaThemeService);
  private readonly post = inject(EvaPostService);
  private readonly destroyRef = inject(DestroyRef);

  /** Явная тема; по умолчанию берётся из `EvaThemeService`. */
  readonly theme = input<EvaTheme>();

  /** Режим слоя или `null`, если для текущей темы слой не рисуется. */
  private readonly mode = computed<EvaPostMode | null>(() => {
    const t = this.theme() ?? this.themes.theme();
    return t === 'modern' || t === 'mono' ? t : null;
  });

  /** Нужно ли сейчас держать слой смонтированным. */
  protected readonly active = computed(
    () => this.mode() !== null && this.post.enabled() && this.post.supported(),
  );

  private handle: EvaPostHandle | null = null;
  private elements: HTMLElement[] = [];
  /** Номер запуска: отменяет результат устаревшего асинхронного старта. */
  private run = 0;

  constructor() {
    effect(() => {
      const active = this.active();
      const mode = this.mode();
      untracked(() => {
        if (active && mode) this.mount(mode);
        else this.unmount();
      });
    });
    this.destroyRef.onDestroy(() => this.unmount());
  }

  /** Создаёт слои и запускает движок; повторный вызов только переключает вид. */
  private mount(mode: EvaPostMode): void {
    if (this.handle || this.elements.length > 0) {
      this.handle?.setMode(mode);
      return;
    }
    // свежий canvas на каждый запуск: canvas хранит WebGPU-контекст своего устройства
    const light = document.createElement('canvas');
    const vignette = document.createElement('div');
    const grain = document.createElement('div');
    light.className = 'eu-post-light';
    vignette.className = 'eu-post-vignette';
    grain.className = 'eu-post-grain';
    this.host.append(light, vignette, grain);
    this.elements = [light, vignette, grain];
    const run = ++this.run;

    // движок грузится лениво: пользователям темы original он не нужен
    import('./eva-post-engine')
      .then(({ startEvaPost }) =>
        startEvaPost(this.host, light, vignette, grain, mode, (reason) => {
          if (run !== this.run) return;
          this.post.reportFailure(`потеряно GPU-устройство (${reason})`);
        }),
      )
      .then((h) => {
        if (run !== this.run) {
          h.stop();
          return;
        }
        this.handle = h;
        // тема могла смениться, пока шёл асинхронный старт
        const current = untracked(() => this.mode());
        if (current) h.setMode(current);
      })
      .catch((err: unknown) => {
        if (run !== this.run) return;
        this.post.reportFailure('WebGPU не удалось запустить', err);
      });
  }

  /** Останавливает движок и убирает слои. */
  private unmount(): void {
    this.run++;
    this.handle?.stop();
    this.handle = null;
    for (const el of this.elements) el.remove();
    this.elements = [];
  }
}
