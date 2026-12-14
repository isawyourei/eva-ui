import { type DestroyRef, signal, type Signal, type WritableSignal } from '@angular/core';
import {
  EVA_SYNC_EMPTY_FRAME,
  type EvaSyncChannel,
  type EvaSyncFrame,
  type EvaSyncState,
  evaClamp,
  evaVnoise,
} from './eva-sync.model';

/**
 * Симуляция синхронизации: один rAF-час на модель, плавные переходы каналов между сценариями
 * (или контролируемые смещения), ступенчатые состояния с гистерезисом, история смещений.
 * Порт `useSyncModel` из React-кита. Части (`eva-scope`, `eva-phase-plot`, `eva-offset-strips`)
 * получают модель через input `model` и читают `frame` как сигнал.
 */

/** Сценарий: каналы в фазе, уплывают или потеряны. */
export type EvaSyncScenario = 'locked' | 'drifting' | 'lost';

/** Уровень тревоги для пресета. */
export type EvaSyncAlert = 'standby' | 'contact' | 'critical' | 'berserk';

/** Опции модели; часть из них можно менять позже через методы модели. */
export interface EvaSyncModelOptions {
  /** Куда движутся каналы; смена сценария начинает переход из текущего положения. По умолчанию `locked`. */
  scenario?: EvaSyncScenario;
  /** Длительность перехода между сценариями, мс; по умолчанию 6000. */
  duration?: number;
  /** Управляемый режим: точные смещения по id, градусы. Перекрывает сценарий и шум. */
  offsets?: Readonly<Record<string, number>>;
  /** Предел, градусы: за ним канал вне фазы, за половиной — уплывает; по умолчанию 30. */
  threshold?: number;
  /** Шкала смещения от -range до +range, градусы; по умолчанию 90. */
  range?: number;
  /** Опорная частота, Гц (для перевода в миллисекунды); по умолчанию 1. */
  frequency?: number;
  /** Секунды истории смещений; по умолчанию 12. */
  history?: number;
  /** Заморозить на текущем кадре; по умолчанию false. */
  paused?: boolean;
  /** Множитель разведения каналов (цели и уплывание); по умолчанию 1. */
  spread?: number;
}

/** Пресет тревоги: каналы и параметры модели. */
export interface EvaSyncPreset {
  channels: EvaSyncChannel[];
  scenario: EvaSyncScenario;
  threshold: number;
  duration: number;
}

/** Показания модели; обновляются ~8 раз в секунду и сразу при смене состояния. */
export interface EvaSyncReading {
  /** 0..100: среднее max(0, cos смещения) по каналам. */
  ratio: number;
  /** Канал, самый далёкий от эталона. */
  worst: { id: string; label: string; offset: number; ms: number };
  /** Скорость смещения самого быстрого канала за последнюю секунду, градусы в секунду. */
  drift: number;
  /** Канал, которому принадлежит скорость. */
  fastest: { id: string; label: string };
  /** id каналов вне допуска. */
  out: string[];
  /** Худшее состояние из всех каналов. */
  state: EvaSyncState;
  /** Ступенчатое состояние по id. */
  states: Readonly<Record<string, EvaSyncState>>;
  /** Текущие смещения по id, градусы в -180..180. */
  offsets: Readonly<Record<string, number>>;
}

/** Канал с подставленными значениями по умолчанию. */
export type EvaSyncResolvedChannel = Required<EvaSyncChannel>;

/** Период записи истории, секунды. */
export const EVA_SYNC_STEP = 0.05;

/** Период обновления показаний, секунды. */
const TEXT_EVERY = 0.12;

const LINKS = ['LINK 01', 'LINK 02', 'LINK 03', 'LINK 04', 'LINK 05', 'LINK 06'];

/** На каждый уровень тревоги: цели смещения, скорости уплывания, джиттер и сценарий. */
const PRESET_TABLE: Record<
  EvaSyncAlert,
  { target: number[]; drift: number[]; noise: number; scenario: EvaSyncScenario }
> = {
  standby: { target: [6, -9, 14, -7, 11, 8], drift: [6, -9, 14, -5, 11, -8], noise: 0.9, scenario: 'locked' },
  contact: { target: [5, -9, 21, -12, 17, 7], drift: [6, -9, 14, -5, 11, -8], noise: 1.2, scenario: 'drifting' },
  critical: { target: [9, -17, 47, -24, 36, 13], drift: [8, -12, 18, -7, 15, -10], noise: 1.6, scenario: 'drifting' },
  berserk: { target: [58, -84, 126, -42, 104, -146], drift: [14, -22, 31, -9, 26, -18], noise: 3, scenario: 'lost' },
};

const AMPS = [1, 0.94, 0.97, 0.9, 0.96, 0.92];
const FREQ_SKEW = [0, 0.01, -0.015, 0.02, -0.01, 0.015];

/** Уровни сценария: s — доля целей, l — доля потери. */
const LEVEL: Record<EvaSyncScenario, { s: number; l: number }> = {
  locked: { s: 0, l: 0 },
  drifting: { s: 1, l: 0 },
  lost: { s: 1, l: 1 },
};

/** Пустые показания до первого тика. */
const EMPTY_READING: EvaSyncReading = {
  ratio: 100,
  worst: { id: '', label: '', offset: 0, ms: 0 },
  drift: 0,
  fastest: { id: '', label: '' },
  out: [],
  state: 'lock',
  states: {},
  offsets: {},
};

/**
 * Каналы, сценарий и предел для уровня тревоги: все в фазе; чуть уплывают, все в допуске;
 * уплывают, два канала за пределом; потеряны, все уплывают.
 * @param alert уровень тревоги
 * @returns каналы и параметры для `EvaSyncModel`
 */
export function evaSyncPreset(alert: EvaSyncAlert): EvaSyncPreset {
  const row = PRESET_TABLE[alert];
  return {
    channels: LINKS.map((label, i) => ({
      id: `l${i + 1}`,
      label,
      frequency: 1 + (FREQ_SKEW[i] ?? 0),
      amplitude: AMPS[i] ?? 1,
      noise: row.noise,
      target: row.target[i] ?? 0,
      drift: row.drift[i] ?? 0,
    })),
    scenario: row.scenario,
    threshold: 30,
    duration: alert === 'berserk' ? 3000 : 6000,
  };
}

/** Приводит угол к диапазону -180..180. */
function wrapDeg(d: number): number {
  const r = ((((d + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
}

/** Сглаживание перехода: smoothstep от 0 до 1. */
function ease(u: number): number {
  return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
}

/** Интеграл `ease` от 0 до u. */
function easeInt(u: number): number {
  const x = evaClamp(u, 0, 1);
  return x * x * x - (x * x * x * x) / 2;
}

/** Текущий сегмент перехода: от s0/l0 к s1/l1 за T секунд, начиная с t0. */
interface EvaSyncSegment {
  t0: number;
  T: number;
  s0: number;
  s1: number;
  l0: number;
  l1: number;
  /** накопленное уплывание каждого канала к началу сегмента, градусы (без развёртки) */
  w0: number[];
}

/** Уровни сегмента в момент t и доля перехода. */
function levels(seg: EvaSyncSegment, t: number): { s: number; l: number; e: number } {
  const e = seg.T > 0 ? ease((t - seg.t0) / seg.T) : t >= seg.t0 ? 1 : 0;
  return { s: seg.s0 + (seg.s1 - seg.s0) * e, l: seg.l0 + (seg.l1 - seg.l0) * e, e };
}

/** Интеграл уровня потери от t0 до t (для уплывания). */
function lossInt(seg: EvaSyncSegment, t: number): number {
  const d = Math.max(0, t - seg.t0);
  const tail = seg.T > 0 ? seg.T * easeInt(d / seg.T) + Math.max(0, d - seg.T) : d;
  return seg.l0 * d + (seg.l1 - seg.l0) * tail;
}

/** Накопленное уплывание канала k, градусы (без развёртки). */
function slipAt(seg: EvaSyncSegment, ch: EvaSyncResolvedChannel, k: number, t: number, e: number): number {
  return seg.l1 > 0 ? (seg.w0[k] ?? 0) + ch.drift * lossInt(seg, t) : (seg.w0[k] ?? 0) * (1 - e);
}

/** Ступенчатое состояние с гистерезисом: выход из состояния только при уходе ниже порога минус запас. */
function nextState(prev: EvaSyncState, a: number, lim: number, warn: number, hyst: number): EvaSyncState {
  if (prev === 'out') return a > lim - hyst ? 'out' : a > warn ? 'drift' : 'lock';
  if (prev === 'drift') return a > lim ? 'out' : a < warn - hyst ? 'lock' : 'drift';
  return a > lim ? 'out' : a > warn ? 'drift' : 'lock';
}

/** Худшее состояние из набора: out > drift > lock. */
function worstOf(states: readonly EvaSyncState[]): EvaSyncState {
  if (states.includes('out')) return 'out';
  return states.includes('drift') ? 'drift' : 'lock';
}

/** Время в секундах по `performance.now()`. */
function nowS(): number {
  return performance.now() / 1000;
}

/** Копирует каналы и подставляет значения по умолчанию. */
function resolveChannels(list: readonly EvaSyncChannel[], frequency: number): EvaSyncResolvedChannel[] {
  return list.map((c) => ({
    id: c.id,
    label: c.label,
    frequency: c.frequency ?? frequency,
    amplitude: c.amplitude ?? 1,
    noise: c.noise ?? 1.2,
    phase: c.phase ?? 0,
    target: c.target ?? 0,
    drift: c.drift ?? 0,
  }));
}

/**
 * Модель синхронизации на сигналах. Владеет одним rAF-циклом: он работает, пока хотя бы одна
 * наблюдаемая часть видна, вкладка открыта и модель не на паузе и не в `prefers-reduced-motion`.
 * При пониженной анимации и паузе цикла нет: кадр рисуется один раз при каждом изменении.
 *
 * Создавайте через `createEvaSyncModel` (очистка через `DestroyRef`) или напрямую и вызывайте `dispose()`.
 * Каналы фиксируются при создании; смена сценария и контролируемых смещений — через методы.
 */
export class EvaSyncModel {
  /** Каналы с подставленными значениями по умолчанию, в порядке передачи. */
  readonly channels: readonly EvaSyncResolvedChannel[];
  /** Предел, градусы. */
  readonly threshold: number;
  /** Шкала смещения от -range до +range, градусы. */
  readonly range: number;
  /** Опорная частота, Гц. */
  readonly frequency: number;
  /** Секунды истории смещений. */
  readonly historySeconds: number;
  /** Показания; обновляются ~8 раз в секунду и сразу при смене состояния. */
  readonly reading: Signal<EvaSyncReading>;
  /** Кадр данных; обновляется на каждом тике цикла (или при явном вызове). */
  readonly frame: Signal<EvaSyncFrame>;

  private readonly readingSig: WritableSignal<EvaSyncReading>;
  private readonly frameSig: WritableSignal<EvaSyncFrame>;
  /** Число отсчётов истории на канал. */
  private readonly samples: number;
  private scenario: EvaSyncScenario;
  private duration: number;
  private controlled: Readonly<Record<string, number>> | undefined;
  private paused: boolean;
  private readonly spread: number;
  private seg: EvaSyncSegment;
  private hist: Float32Array[];
  /** время последнего отсчёта истории, секунды */
  private lastT: number;
  private st: EvaSyncState[];
  private agg: EvaSyncState = 'lock';
  private lastText = -1;

  private raf = 0;
  private visible = true;
  private readonly mq: MediaQueryList | null;
  private readonly observed = new Set<Element>();
  private readonly shown = new Set<Element>();
  private io: IntersectionObserver | null = null;

  /**
   * @param channels каналы модели
   * @param options опции; по умолчанию сценарий `locked`, предел 30, история 12 секунд
   */
  constructor(channels: readonly EvaSyncChannel[], options: EvaSyncModelOptions = {}) {
    const frequency = options.frequency ?? 1;
    this.channels = resolveChannels(channels, frequency);
    this.threshold = options.threshold ?? 30;
    this.range = options.range ?? 90;
    this.frequency = frequency;
    this.historySeconds = options.history ?? 12;
    this.scenario = options.scenario ?? 'locked';
    this.duration = options.duration ?? 6000;
    this.controlled = options.offsets;
    this.paused = options.paused ?? false;
    this.spread = options.spread ?? 1;
    this.samples = Math.max(8, Math.round(this.historySeconds / EVA_SYNC_STEP));

    this.readingSig = signal<EvaSyncReading>(EMPTY_READING);
    this.frameSig = signal<EvaSyncFrame>(EVA_SYNC_EMPTY_FRAME);
    this.reading = this.readingSig.asReadonly();
    this.frame = this.frameSig.asReadonly();

    const t0 = nowS();
    const lv = LEVEL[this.scenario];
    this.seg = { t0, T: 0, s0: lv.s, s1: lv.s, l0: lv.l, l1: lv.l, w0: this.channels.map(() => 0) };
    this.hist = this.channels.map(() => new Float32Array(this.samples));
    this.lastT = Math.floor(t0 / EVA_SYNC_STEP) * EVA_SYNC_STEP;
    this.st = this.channels.map(() => 'lock');
    for (let k = 0; k < this.channels.length; k++) {
      for (let j = 0; j < this.samples; j++) {
        this.hist[k][j] = this.offsetAt(k, this.lastT - (this.samples - 1 - j) * EVA_SYNC_STEP);
      }
    }

    this.mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (typeof document !== 'undefined') {
      this.visible = !document.hidden;
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    this.mq?.addEventListener('change', this.onMotion);

    this.step(t0, true);
    this.refresh();
  }

  /**
   * Наблюдает за элементом: цикл работает, пока хотя бы один наблюдаемый элемент виден.
   * Без `IntersectionObserver` элементы считаются видимыми.
   * @param el элемент части (хост компонента)
   * @returns функция отписки
   */
  observe(el: Element | null): () => void {
    if (!el) return () => {};
    this.observed.add(el);
    if (typeof IntersectionObserver === 'function') {
      this.io ??= new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) this.shown.add(e.target);
            else this.shown.delete(e.target);
          }
          this.refresh();
        },
        { threshold: 0.01 },
      );
      this.io.observe(el);
    }
    return () => {
      this.observed.delete(el);
      this.shown.delete(el);
      this.io?.unobserve(el);
      this.refresh();
    };
  }

  /**
   * Переводит каналы к новому сценарию; переход начинается из их текущего положения.
   * @param scenario новый сценарий
   * @param duration длительность перехода, мс; по умолчанию прежняя
   */
  setScenario(scenario: EvaSyncScenario, duration: number = this.duration): void {
    this.duration = duration;
    if (scenario === this.scenario) return;
    const t = nowS();
    const { s, l, e } = levels(this.seg, t);
    const w0 = this.channels.map((c, k) => slipAt(this.seg, c, k, t, e));
    const lv = LEVEL[scenario];
    this.seg = {
      t0: t,
      T: this.reducedMotion() ? 0 : Math.max(0, duration) / 1000,
      s0: s,
      s1: lv.s,
      l0: l,
      l1: lv.l,
      w0,
    };
    this.scenario = scenario;
    this.step(t, true);
  }

  /**
   * Задаёт точные смещения (управляемый режим) или возвращает модель к сценарию (`undefined`).
   * @param offsets смещения по id, градусы; `undefined` — снова сценарий
   */
  setOffsets(offsets?: Readonly<Record<string, number>>): void {
    this.controlled = offsets;
    this.step(nowS(), true);
    this.refresh();
  }

  /**
   * Останавливает или возобновляет цикл; на паузе кадр замирает.
   * @param paused true — заморозить
   */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.refresh();
  }

  /** Останавливает цикл и снимает все подписки. Модель после этого не используется. */
  dispose(): void {
    this.stop();
    this.io?.disconnect();
    this.io = null;
    this.observed.clear();
    this.shown.clear();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibility);
    this.mq?.removeEventListener('change', this.onMotion);
  }

  private readonly onVisibility = (): void => {
    this.visible = !document.hidden;
    this.refresh();
  };

  private readonly onMotion = (): void => {
    this.refresh();
  };

  /** Один тик цикла. */
  private readonly tick = (): void => {
    this.raf = 0;
    if (!this.inView() || !this.visible || this.reducedMotion() || this.paused) return;
    this.step(nowS());
    this.raf = requestAnimationFrame(this.tick);
  };

  private reducedMotion(): boolean {
    return this.mq?.matches === true;
  }

  /** Есть ли видимый наблюдаемый элемент (или наблюдения нет / нет IntersectionObserver). */
  private inView(): boolean {
    return this.observed.size === 0 || this.io === null || this.shown.size > 0;
  }

  private refresh(): void {
    this.stop();
    this.start();
  }

  private start(): void {
    if (this.raf || !this.inView() || !this.visible) return;
    if (this.reducedMotion() || this.paused) {
      this.step(nowS());
      return;
    }
    if (typeof requestAnimationFrame !== 'function') return;
    this.raf = requestAnimationFrame(this.tick);
  }

  private stop(): void {
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Продвигает историю до t и рисует кадр. */
  private step(t: number, force = false): void {
    this.advance(t);
    this.draw(t, force);
  }

  /** Дописывает отсчёты истории до момента t с шагом EVA_SYNC_STEP. */
  private advance(t: number): void {
    const N = this.samples;
    const target = Math.floor(t / EVA_SYNC_STEP) * EVA_SYNC_STEP;
    let steps = Math.round((target - this.lastT) / EVA_SYNC_STEP);
    if (steps <= 0) return;
    if (steps > N) {
      this.lastT = target - N * EVA_SYNC_STEP;
      steps = N;
    }
    for (let k = 0; k < this.channels.length; k++) {
      const h = this.hist[k];
      h.copyWithin(0, steps);
      for (let s = 0; s < steps; s++) {
        h[N - steps + s] = this.offsetAt(k, this.lastT + (s + 1) * EVA_SYNC_STEP);
      }
    }
    this.lastT = target;
  }

  /** Смещение канала k в момент t, градусы в -180..180. */
  private offsetAt(k: number, t: number): number {
    const ch = this.channels[k];
    if (this.controlled) return wrapDeg(this.controlled[ch.id] ?? 0);
    const { s, l, e } = levels(this.seg, t);
    const jitter =
      ch.noise * (1 + 3 * l) * (0.65 * evaVnoise(t * 0.7, k + 1) + 0.35 * evaVnoise(t * 5, k + 11));
    return wrapDeg(ch.phase + this.spread * (s * ch.target + slipAt(this.seg, ch, k, t, e)) + jitter);
  }

  /** Рисует кадр в момент t: состояния с гистерезисом, кадр данных и (реже) показания. */
  private draw(t: number, force: boolean): void {
    const ch = this.channels;
    const N = this.samples;
    const lim = this.threshold;
    const warn = lim / 2;
    const hyst = Math.max(1, lim * 0.06);
    const controlled = this.controlled;
    const loss = controlled ? 0 : levels(this.seg, t).l;
    const off = ch.map((_, k) => this.offsetAt(k, t));

    let changed = false;
    for (let k = 0; k < ch.length; k++) {
      const next = nextState(this.st[k], Math.abs(off[k]), lim, warn, hyst);
      if (next !== this.st[k]) {
        this.st[k] = next;
        changed = true;
      }
    }
    const agg = worstOf(this.st);
    if (agg !== this.agg) {
      changed = true;
      this.agg = agg;
    }

    const offsets: Record<string, number> = {};
    const states: Record<string, EvaSyncState> = {};
    const history: Record<string, number[]> = {};
    ch.forEach((c, k) => {
      offsets[c.id] = off[k];
      states[c.id] = this.st[k];
      history[c.id] = Array.from(this.hist[k]);
    });
    this.frameSig.set({ t, offsets, states, loss, controlled: !!controlled, history });

    if (!(force || changed || t - this.lastText >= TEXT_EVERY || t < this.lastText)) return;
    this.lastText = t;

    let worst = 0;
    let sumCos = 0;
    for (let k = 0; k < ch.length; k++) {
      sumCos += Math.max(0, Math.cos((off[k] * Math.PI) / 180));
      if (Math.abs(off[k]) > Math.abs(off[worst])) worst = k;
    }
    const back = Math.min(N - 1, Math.round(1 / EVA_SYNC_STEP));
    let fast = 0;
    let rate = 0;
    for (let k = 0; k < ch.length; k++) {
      const h = this.hist[k];
      const r = wrapDeg((h[N - 1] ?? 0) - (h[N - 1 - back] ?? 0)) / (back * EVA_SYNC_STEP);
      if (Math.abs(r) > Math.abs(rate)) {
        rate = r;
        fast = k;
      }
    }
    const wc = ch[worst];
    const fc = ch[fast];
    this.readingSig.set({
      ratio: ch.length ? (sumCos / ch.length) * 100 : 100,
      worst: {
        id: wc?.id ?? '',
        label: wc?.label ?? '',
        offset: off[worst] ?? 0,
        ms: wc ? ((off[worst] ?? 0) / 360 / wc.frequency) * 1000 : 0,
      },
      drift: rate,
      fastest: { id: fc?.id ?? '', label: fc?.label ?? '' },
      out: ch.filter((_, k) => this.st[k] === 'out').map((c) => c.id),
      state: this.agg,
      states,
      offsets,
    });
  }
}

/**
 * Создаёт модель синхронизации и освобождает её при уничтожении владельца.
 * Вызывайте в injection context (конструктор компонента или сервиса) с `inject(DestroyRef)`.
 * @param channels каналы модели
 * @param options опции модели
 * @param destroyRef ссылка на жизненный цикл владельца
 * @returns модель, которую передают в input `model` частей
 */
export function createEvaSyncModel(
  channels: readonly EvaSyncChannel[],
  options: EvaSyncModelOptions,
  destroyRef: DestroyRef,
): EvaSyncModel {
  const model = new EvaSyncModel(channels, options);
  destroyRef.onDestroy(() => model.dispose());
  return model;
}
