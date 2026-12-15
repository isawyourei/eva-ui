import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

/** Вид пост-обработки: слой рисуется только для тем Modern и Mono. */
export type EvaPostMode = 'modern' | 'mono';

const STORAGE_KEY = 'eva-ui:post';

/** Нажата ли клавиша в поле ввода: горячую клавишу там игнорируем. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/** Есть ли в среде WebGPU (`navigator.gpu`). */
function hasWebGpu(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && !!(navigator as { gpu?: unknown }).gpu;
}

/** Начальное значение из query: `?post=0` или `?post=off` стартует выключенным. */
function queryDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const v = new URLSearchParams(window.location.search).get('post');
    return v === '0' || v === 'off';
  } catch {
    return false;
  }
}

/** Сохранённое значение (`'1'`/`'0'`) или `null`, если не сохранено или хранилище недоступно. */
function storedEnabled(): boolean | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === '1' ? true : v === '0' ? false : null;
  } catch {
    return null;
  }
}

/**
 * Глобальное состояние пост-обработки (bloom, виньетка, зерно) для тем Modern и Mono.
 *
 * - `enabled` — включена ли обработка; по умолчанию включена (рисуется лишь в Modern/Mono);
 * - `supported` — есть ли WebGPU и не было ли отказа (потеря устройства, ошибка шейдера);
 * - `?post=0` / `?post=off` в адресе стартует с выключенного состояния (без записи в хранилище);
 * - выбор, сделанный через `setEnabled`/`toggle`/клавишу `P`, сохраняется в `localStorage['eva-ui:post']`;
 * - горячая клавиша `P` (без модификаторов, не в полях ввода) переключает обработку.
 */
@Injectable({ providedIn: 'root' })
export class EvaPostService {
  private readonly enabledState = signal<boolean>(!queryDisabled() && (storedEnabled() ?? true));
  private readonly gpuPresent = hasWebGpu();
  private readonly failedState = signal(false);
  private warned = false;

  /** Включена ли пост-обработка (только чтение). */
  readonly enabled = this.enabledState.asReadonly();

  /** Доступна ли пост-обработка: есть WebGPU и не было отказа. */
  readonly supported = computed(() => this.gpuPresent && !this.failedState());

  /** Был ли отказ (потеря устройства, ошибка шейдеров): слой больше не монтируется. */
  readonly failed = this.failedState.asReadonly();

  constructor() {
    if (typeof document !== 'undefined') {
      const onKey = (e: KeyboardEvent): void => {
        if (e.key !== 'p' && e.key !== 'P') return;
        if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTypingTarget(e.target)) return;
        this.toggle();
      };
      document.addEventListener('keydown', onKey);
      inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', onKey));
    }
  }

  /** Переключает пост-обработку и запоминает выбор. */
  toggle(): void {
    this.setEnabled(!this.enabledState());
  }

  /** Явно включает или выключает пост-обработку и запоминает выбор. */
  setEnabled(next: boolean): void {
    this.enabledState.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      /* хранилище недоступно (приватный режим): значение живёт только в памяти */
    }
  }

  /**
   * Сообщает об отказе движка (нет WebGPU, device lost, ошибка шейдера): один `console.warn`
   * на всё приложение, дальше слой тихо отключён до перезагрузки страницы.
   */
  reportFailure(reason: string, detail?: unknown): void {
    this.failedState.set(true);
    if (this.warned) return;
    this.warned = true;
    console.warn(`[eva-post] ${reason}; страница рисуется без пост-обработки`, detail ?? '');
  }
}
