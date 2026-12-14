import { TestBed } from '@angular/core/testing';
import { EvaSfxService } from './eva-sfx.service';

describe('EvaSfxService', () => {
  beforeEach(() => localStorage.clear());

  it('по умолчанию выключен и ничего не создаёт', () => {
    const ctor = vi.fn();
    vi.stubGlobal('AudioContext', ctor);
    const svc = TestBed.inject(EvaSfxService);
    expect(svc.enabled()).toBe(false);
    svc.play('click');
    expect(ctor).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('включение запоминается и запускает осциллятор', () => {
    const osc = { type: '', frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    const gain = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() };
    class FakeCtx {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator = () => osc;
      createGain = () => gain;
      resume = () => Promise.resolve();
    }
    vi.stubGlobal('AudioContext', FakeCtx);
    const svc = TestBed.inject(EvaSfxService);
    svc.setEnabled(true);
    svc.play('confirm');
    expect(osc.start).toHaveBeenCalled();
    expect(localStorage.getItem('eva-ui:sfx')).toBe('1');
    vi.unstubAllGlobals();
  });
});
