/**
 * Лёгкая координация между анимированными `<canvas data-bloom>` (waveform, hex-field, topo-map
 * и др.) и слоем пост-обработки {@link EvaPostLayerComponent}.
 *
 * 1. Хранит набор зарегистрированных канвасов, которые нарисовали свежий кадр, чтобы движок
 *    не загружал в GPU простаивающие канвасы и полностью «засыпал», когда ничего не менялось.
 * 2. Уведомляет движок о появлении нового канваса: он переставляет свой rAF в хвост очереди
 *    анимационных колбэков браузера, и пост-обработка гарантированно видит свежие пиксели
 *    в том же vsync-кадре (bloom без запаздывания, безопасно для WebGL с
 *    `preserveDrawingBuffer: false`).
 * 3. При запуске движка позволяет запросить у «успокоившихся» канвасов один перерисованный
 *    кадр, чтобы начальные bloom-текстуры наполнились сразу.
 *
 * Состояние модульное (общее для страницы): слой и инструменты не обязаны знать друг о друге.
 */

const registered = new Map<HTMLCanvasElement, (() => void) | undefined>();
const dirty = new Set<HTMLCanvasElement>();
const onRegisterListeners = new Set<() => void>();
const onDirtyListeners = new Set<() => void>();

/**
 * Регистрирует canvas как источник bloom.
 * @param canvas Канвас, помеченный `data-bloom`.
 * @param requestRepaint Синхронная перерисовка кадра (нужна «успокоившимся» канвасам).
 * @returns Функция отмены регистрации; вызывать при уничтожении компонента.
 */
export function registerBloomCanvas(canvas: HTMLCanvasElement, requestRepaint?: () => void): () => void {
  registered.set(canvas, requestRepaint);
  dirty.add(canvas);
  onRegisterListeners.forEach((fn) => fn());
  return () => {
    registered.delete(canvas);
    dirty.delete(canvas);
  };
}

/** Помечает зарегистрированный canvas как «нарисован свежий кадр» (вызывать после отрисовки). */
export function markBloomCanvasDirty(canvas: HTMLCanvasElement): void {
  dirty.add(canvas);
  onDirtyListeners.forEach((fn) => fn());
}

/** Зарегистрирован ли canvas в координации bloom. */
export function isRegisteredBloomCanvas(canvas: HTMLCanvasElement): boolean {
  return registered.has(canvas);
}

/** Есть ли хотя бы один «грязный» канвас, требующий загрузки в GPU. */
export function hasDirtyBloomCanvas(): boolean {
  return dirty.size > 0;
}

/** Снимает пометку «грязный» с канваса; возвращает, была ли она. */
export function consumeDirtyBloomCanvas(canvas: HTMLCanvasElement): boolean {
  return dirty.delete(canvas);
}

/** Движок просит один свежий кадр у видимого «успокоившегося» канваса перед загрузкой в GPU. */
export function requestBloomCanvasRepaint(canvas: HTMLCanvasElement): void {
  const repaint = registered.get(canvas);
  if (repaint) {
    repaint();
    dirty.add(canvas);
  }
}

/** Движок просит все зарегистрированные канвасы перерисоваться один раз (старт, смена режима). */
export function requestAllBloomCanvasRepaints(): void {
  registered.forEach((repaint, canvas) => {
    dirty.add(canvas);
    repaint?.();
  });
}

/** Обработчики событий координации bloom. */
export interface EvaBloomCanvasEventHandlers {
  /** Зарегистрирован новый canvas. */
  readonly onRegister?: () => void;
  /** Какой-то canvas нарисовал свежий кадр. */
  readonly onDirty?: () => void;
}

/**
 * Подписывается на события координации.
 * @returns Функция отписки.
 */
export function subscribeBloomCanvasEvents(handlers: EvaBloomCanvasEventHandlers): () => void {
  if (handlers.onRegister) onRegisterListeners.add(handlers.onRegister);
  if (handlers.onDirty) onDirtyListeners.add(handlers.onDirty);
  return () => {
    if (handlers.onRegister) onRegisterListeners.delete(handlers.onRegister);
    if (handlers.onDirty) onDirtyListeners.delete(handlers.onDirty);
  };
}
