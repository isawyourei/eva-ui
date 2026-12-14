/**
 * Общие типы и математика для частей синхронизации фаз (сканирование, график фаз, полосы смещений).
 * Часы и симуляция React-версии (`sync/model.ts`) здесь не портируются: данные передаются через `frame`.
 */

/** Ступенчатое состояние канала: в фазе, уплывает, вне допуска. */
export type EvaSyncState = 'lock' | 'drift' | 'out';

/** Канал синхронизации. */
export interface EvaSyncChannel {
  /** Уникальный идентификатор; по нему берутся смещения и история из `frame`. */
  id: string;
  /** Подпись слева от строки, например «LINK 03». */
  label: string;
  /** Гц; по умолчанию равна опорной частоте. */
  frequency?: number;
  /** 0..1 от половины высоты сканирования; по умолчанию 1. */
  amplitude?: number;
  /** Джиттер смещения, градусы; по умолчанию 1.2. */
  noise?: number;
}

/** Кадр данных одного тика часов. */
export interface EvaSyncFrame {
  /** Секунды (как `performance.now() / 1000`). */
  t: number;
  /** Текущие смещения по id канала, градусы в диапазоне -180..180. */
  offsets: Readonly<Record<string, number>>;
  /** Ступенчатое состояние по id канала. */
  states: Readonly<Record<string, EvaSyncState>>;
  /** 0..1: насколько далеко зашло «потеряно» (запутывает осциллограмму). */
  loss: number;
  /** true, если смещения заданы извне (без шума). */
  controlled: boolean;
  /** История смещений по id канала, от старого к новому. */
  history: Readonly<Record<string, readonly number[]>>;
}

/** Пустой кадр: все смещения нулевые, история пуста. */
export const EVA_SYNC_EMPTY_FRAME: EvaSyncFrame = {
  t: 0,
  offsets: {},
  states: {},
  loss: 0,
  controlled: true,
  history: {},
};

/** Ограничивает число `v` отрезком [a, b]. */
export function evaClamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

/** Сглаженный value-noise в диапазоне -1..1. */
export function evaVnoise(t: number, seed: number): number {
  const hash = (n: number): number => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const i = Math.floor(t);
  const f = t - i;
  const a = hash(i + seed * 57.3);
  const b = hash(i + 1 + seed * 57.3);
  return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1;
}

/** Знаковое число с настоящим минусом: «+1.2», «−3.4», «0.0». */
export function evaSigned(v: number, digits = 1): string {
  const r = v.toFixed(digits);
  if (Number(r) === 0) return (0).toFixed(digits);
  return v > 0 ? `+${r}` : r.replace('-', '−');
}

/** Подпись оси: «±0», «+30», «−30». */
export function evaTickLabel(v: number): string {
  return v === 0 ? '±0' : v > 0 ? `+${v}` : `−${-v}`;
}

/** Худшее состояние из набора: out > drift > lock. */
export function evaWorstState(states: Iterable<EvaSyncState>): EvaSyncState {
  let worst: EvaSyncState = 'lock';
  for (const s of states) {
    if (s === 'out') return 'out';
    if (s === 'drift') worst = 'drift';
  }
  return worst;
}
