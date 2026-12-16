/**
 * Чтение токенов темы `--eu-*` для canvas-компонентов.
 * Canvas не понимает CSS-переменные, поэтому цвета читаются из computed style хоста,
 * разбираются в RGBA и затем собираются в строки для `fillStyle` / `strokeStyle`.
 */

/** Цвет в RGBA: каналы 0–255 (целые), прозрачность 0–1. */
export type EvaRgba = readonly [number, number, number, number];

/** Цветовые токены темы, по которым строятся скины canvas. Ключ — имя без префикса. */
export interface EvaTokens {
  readonly bg: EvaRgba;
  readonly surface: EvaRgba;
  readonly surface2: EvaRgba;
  readonly accent: EvaRgba;
  readonly accentInk: EvaRgba;
  readonly border: EvaRgba;
  readonly borderSoft: EvaRgba;
  readonly ink: EvaRgba;
  readonly muted: EvaRgba;
  readonly mint: EvaRgba;
  readonly alert: EvaRgba;
  readonly alertLift: EvaRgba;
  readonly blue: EvaRgba;
  /** Предупреждение (`--eu-warn`); в TopoMap — жёлтый тон. */
  readonly warn: EvaRgba;
  /** Цвет маркеров на картах; `null`, если тема его не задаёт (тогда скин выводит контрастный к акценту). */
  readonly marker: EvaRgba | null;
}

/** Поэлементное сравнение наборов токенов (для `signal({ equal })`, чтобы не пересчитывать скин без изменений). */
export function equalEvaTokens(a: EvaTokens, b: EvaTokens): boolean {
  return (Object.keys(EVA_TOKEN_VARS) as (keyof EvaTokens)[]).every((key) => {
    const x = a[key];
    const y = b[key];
    if (x === null || y === null) return x === y;
    return x[0] === y[0] && x[1] === y[1] && x[2] === y[2] && x[3] === y[3];
  });
}

/** Соответствие ключей `EvaTokens` именам CSS-переменных. */
export const EVA_TOKEN_VARS: Readonly<Record<keyof EvaTokens, string>> = {
  marker: '--eu-marker',
  bg: '--eu-bg',
  surface: '--eu-surface',
  surface2: '--eu-surface-2',
  accent: '--eu-accent',
  accentInk: '--eu-accent-ink',
  border: '--eu-border',
  borderSoft: '--eu-border-soft',
  ink: '--eu-ink',
  muted: '--eu-muted',
  mint: '--eu-mint',
  alert: '--eu-alert',
  alertLift: '--eu-alert-lift',
  blue: '--eu-blue',
  warn: '--eu-warn',
};

/** Запасные значения (палитра Original) для токенов, которые не удалось прочитать. */
export const EVA_TOKEN_DEFAULTS: EvaTokens = {
  bg: [6, 4, 5, 1],
  surface: [11, 6, 7, 1],
  surface2: [18, 9, 10, 1],
  accent: [240, 135, 36, 1],
  accentInk: [6, 4, 5, 1],
  border: [240, 135, 36, 0.5],
  borderSoft: [240, 135, 36, 0.24],
  ink: [244, 232, 220, 1],
  muted: [244, 232, 220, 0.62],
  mint: [94, 227, 155, 1],
  alert: [227, 28, 24, 1],
  alertLift: [74, 7, 0, 1],
  blue: [76, 150, 255, 1],
  warn: [213, 180, 101, 1],
  marker: null,
};

const WHITE: EvaRgba = [255, 255, 255, 1];
const BLACK: EvaRgba = [0, 0, 0, 1];
const CACHE_LIMIT = 256;
const colorCache = new Map<string, EvaRgba | null>();
let probeContext: CanvasRenderingContext2D | null | undefined;

/** Зажимает число в диапазон [0, 1]. */
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Округляет канал до целого и зажимает в 0–255. */
const channel = (v: number): number => Math.min(255, Math.max(0, Math.round(v)));

/** Разбирает один канал: число 0–255 или процент. */
function parseChannel(raw: string): number | null {
  const n = Number.parseFloat(raw);
  if (!Number.isFinite(n)) return null;
  return raw.endsWith('%') ? (n / 100) * 255 : n;
}

/** Разбирает альфу: число 0–1 или процент. */
function parseAlpha(raw: string | undefined): number | null {
  if (raw === undefined) return 1;
  const n = Number.parseFloat(raw);
  if (!Number.isFinite(n)) return null;
  return clamp01(raw.endsWith('%') ? n / 100 : n);
}

/** Разбор `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`. */
function parseHex(v: string): EvaRgba | null {
  const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(v);
  if (!m) return null;
  const h = m[1] ?? '';
  const full = h.length <= 4 ? h.split('').map((c) => c + c).join('') : h;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const a = full.length === 8 ? Number.parseInt(full.slice(6, 8), 16) / 255 : 1;
  return [r, g, b, a];
}

/** Разбор `rgb()/rgba()` (запятые или пробелы, `/` перед альфой) и `color(srgb r g b / a)`. */
function parseFunctional(v: string): EvaRgba | null {
  const fn = /^(rgba?|color)\((.*)\)$/.exec(v);
  if (!fn) return null;
  const isColor = fn[1] === 'color';
  let body = (fn[2] ?? '').trim();
  if (isColor) {
    if (!body.startsWith('srgb')) return null;
    body = body.slice(4).trim();
  }
  const parts = body.split(/[\s,/]+/).filter((p) => p.length > 0);
  if (parts.length !== 3 && parts.length !== 4) return null;
  const [rr, gg, bb, aa] = parts;
  if (rr === undefined || gg === undefined || bb === undefined) return null;
  // в color(srgb …) каналы — доли 0–1 (проценты обрабатываются как в rgb)
  const toChannel = (raw: string): number | null => {
    const n = parseChannel(raw);
    if (n === null || !isColor || raw.endsWith('%')) return n;
    return n * 255;
  };
  const r = toChannel(rr);
  const g = toChannel(gg);
  const b = toChannel(bb);
  const a = parseAlpha(aa);
  if (r === null || g === null || b === null || a === null) return null;
  return [channel(r), channel(g), channel(b), a];
}

/**
 * Быстрый разбор без canvas: `#hex`, `rgb()/rgba()`, `color(srgb …)`, `transparent`.
 * Возвращает `null` для всего остального (например, `color-mix()`), тогда нужна нормализация через canvas.
 */
export function parseEvaColor(value: string): EvaRgba | null {
  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (v === 'transparent') return [0, 0, 0, 0];
  return parseHex(v) ?? parseFunctional(v);
}

/** Ленивый 1×1 canvas для нормализации; `null`, если canvas недоступен (jsdom без пакета canvas). */
function getProbeContext(): CanvasRenderingContext2D | null {
  if (probeContext !== undefined) return probeContext;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    probeContext = canvas.getContext('2d', { willReadFrequently: true });
  } catch {
    probeContext = null;
  }
  return probeContext ?? null;
}

/** Прогоняет любую CSS-строку цвета через canvas и читает один пиксель. */
function canvasColor(value: string): EvaRgba | null {
  const ctx = getProbeContext();
  if (!ctx) return null;
  // невалидная строка оставляет предыдущий fillStyle: сравниваем с контрольным значением
  const sentinel = '#010203';
  ctx.fillStyle = sentinel;
  ctx.fillStyle = value;
  if (ctx.fillStyle === sentinel && value.trim().toLowerCase() !== sentinel) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 0) / 255];
}

/**
 * Любая CSS-строка цвета → RGBA. Сначала быстрый разбор, затем canvas (для `color-mix()` и прочего).
 * Результаты кешируются. Возвращает `null`, если цвет не распознан.
 */
export function normalizeEvaColor(value: string): EvaRgba | null {
  const key = value.trim();
  if (!key) return null;
  const cached = colorCache.get(key);
  if (cached !== undefined) return cached;
  const result = parseEvaColor(key) ?? canvasColor(key);
  if (colorCache.size >= CACHE_LIMIT) colorCache.clear();
  colorCache.set(key, result);
  return result;
}

/** Смешивает два цвета (каналы и альфа); `t` — доля второго цвета, зажимается в [0, 1]. */
export function mixRgba(a: EvaRgba, b: EvaRgba, t: number): EvaRgba {
  const k = clamp01(t);
  return [
    channel(a[0] + (b[0] - a[0]) * k),
    channel(a[1] + (b[1] - a[1]) * k),
    channel(a[2] + (b[2] - a[2]) * k),
    a[3] + (b[3] - a[3]) * k,
  ];
}

/** Тот же цвет с заданной прозрачностью (зажимается в [0, 1]). */
export function withAlpha(c: EvaRgba, alpha: number): EvaRgba {
  return [c[0], c[1], c[2], clamp01(alpha)];
}

/** Осветляет: смешивает с белым. */
export function lighten(c: EvaRgba, t: number): EvaRgba {
  return mixRgba(c, WHITE, t);
}

/** Затемняет: смешивает с чёрным. */
export function darken(c: EvaRgba, t: number): EvaRgba {
  return mixRgba(c, BLACK, t);
}

/** CSS-строка `rgba(r, g, b, a)`; `alpha` переопределяет альфу цвета. */
export function rgbaCss(c: EvaRgba, alpha?: number): string {
  const a = alpha === undefined ? c[3] : clamp01(alpha);
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/** Строка `r, g, b` без альфы (для градиентов `rgba(${…}, 0)`). */
export function rgbTriple(c: EvaRgba): string {
  return `${c[0]}, ${c[1]}, ${c[2]}`;
}

/**
 * Читает все цветовые токены из computed style элемента.
 * Нераспознанные или пустые значения заменяются запасными (`EVA_TOKEN_DEFAULTS`).
 */
export function readEvaTokens(el: Element | null): EvaTokens {
  if (!el || typeof getComputedStyle !== 'function') return EVA_TOKEN_DEFAULTS;
  const cs = getComputedStyle(el);
  const out = {} as Record<keyof EvaTokens, EvaRgba | null>;
  for (const key of Object.keys(EVA_TOKEN_VARS) as (keyof EvaTokens)[]) {
    out[key] = normalizeEvaColor(cs.getPropertyValue(EVA_TOKEN_VARS[key])) ?? EVA_TOKEN_DEFAULTS[key];
  }
  return out as EvaTokens;
}

/**
 * Следит за сменой темы и токенов: `data-theme`, `class` и `style` у ближайшего `.eu-shell`/`.eva-shell`
 * (или у корня документа) и у самого элемента. Возвращает функцию отписки.
 */
export function observeEvaTokens(el: Element, onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => undefined;
  const root: Element = el.closest('.eu-shell, .eva-shell') ?? document.documentElement;
  const observer = new MutationObserver(() => onChange());
  const options: MutationObserverInit = { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] };
  observer.observe(root, options);
  if (root !== el) observer.observe(el, options);
  return () => observer.disconnect();
}
