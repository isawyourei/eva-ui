import { EvaSyncModel, evaSyncPreset } from './eva-sync-model';

const CH = [
  { id: 'a', label: 'A', target: 40, noise: 0 },
  { id: 'b', label: 'B', target: -10, noise: 0 },
];

describe('EvaSyncModel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'Date'] });
  });
  afterEach(() => vi.useRealTimers());

  function advance(model: EvaSyncModel, ms: number): void {
    for (let i = 0; i < ms / 16; i++) vi.advanceTimersByTime(16);
    void model;
  }

  it('сценарий locked даёт малые смещения и состояние lock', () => {
    const m = new EvaSyncModel(CH, { scenario: 'locked' });
    advance(m, 1000);
    const f = m.frame();
    expect(Math.abs(f.offsets['a'])).toBeLessThan(5);
    expect(m.reading().state).toBe('lock');
    m.dispose();
  });

  it('контролируемые смещения точны, а состояние ступенчатое', () => {
    const m = new EvaSyncModel(CH, { offsets: { a: 50, b: 5 } });
    advance(m, 500);
    const f = m.frame();
    expect(f.controlled).toBe(true);
    expect(f.offsets['a']).toBeCloseTo(50, 5);
    expect(f.states['a']).toBe('out');
    expect(f.states['b']).toBe('lock');
    expect(m.reading().state).toBe('out');
    m.dispose();
  });

  it('переход в drifting доводит канал к цели', () => {
    const m = new EvaSyncModel(CH, { scenario: 'locked', duration: 500 });
    m.setScenario('drifting', 500);
    advance(m, 1500);
    expect(m.frame().offsets['a']).toBeGreaterThan(30);
    m.dispose();
  });

  it('история ограничена опцией history', () => {
    const m = new EvaSyncModel(CH, { history: 2 });
    advance(m, 3000);
    const len = m.frame().history['a'].length;
    expect(len).toBeLessThanOrEqual(Math.round(2 / 0.05) + 1);
    expect(len).toBeGreaterThan(8);
    m.dispose();
  });

  it('после dispose цикл не обновляет кадр', () => {
    const m = new EvaSyncModel(CH, { scenario: 'drifting', duration: 100 });
    advance(m, 200);
    m.dispose();
    const t = m.frame().t;
    advance(m, 500);
    expect(m.frame().t).toBe(t);
  });

  it('evaSyncPreset: berserk — сценарий lost и шесть каналов', () => {
    const p = evaSyncPreset('berserk');
    expect(p.scenario).toBe('lost');
    expect(p.channels.length).toBe(6);
  });
});
