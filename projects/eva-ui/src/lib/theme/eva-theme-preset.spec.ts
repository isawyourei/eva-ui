import { TestBed } from '@angular/core/testing';
import { EVA_DEFAULT_THEME } from './eva-theme';
import { createEvaTheme, EVA_PRESET_CRIMSON } from './eva-theme-preset';
import { EvaThemeService, provideEvaTheme } from './eva-theme.service';

describe('createEvaTheme', () => {
  it('выводит все токены из одного акцента', () => {
    const p = createEvaTheme({ id: 'brand', accent: '#00c8ff' });
    expect(p.base).toBe('original');
    expect(p.label).toBe('brand');
    expect(p.vars['--eu-accent']).toBe('rgba(0, 200, 255, 1)');
    for (const name of ['bg', 'surface', 'surface-2', 'accent-hover', 'accent-ink', 'border', 'border-soft', 'ink', 'muted', 'mint', 'alert', 'alert-lift', 'blue', 'warn', 'glow', 'alert-glow']) {
      expect(p.vars[`--eu-${name}`], name).toBeTruthy();
    }
  });

  it('светлый акцент получает тёмный текст, тёмный — светлый', () => {
    expect(createEvaTheme({ id: 'a', accent: '#f4e04d' }).vars['--eu-accent-ink']).not.toBe('rgba(255, 255, 255, 1)');
    expect(createEvaTheme({ id: 'b', accent: '#123456' }).vars['--eu-accent-ink']).toBe('rgba(255, 255, 255, 1)');
  });

  it('явные значения и vars переопределяют вычисленные', () => {
    const p = createEvaTheme({ id: 'c', accent: '#ff0000', bg: '#101010', vars: { glow: 'none' } });
    expect(p.vars['--eu-bg']).toBe('rgba(16, 16, 16, 1)');
    expect(p.vars['--eu-glow']).toBe('none');
  });

  it('бросает ошибку на неразбираемый акцент', () => {
    expect(() => createEvaTheme({ id: 'x', accent: 'не цвет' })).toThrow();
  });

  it('crimson — обычный пресет с палитрой REI и белым маркером', () => {
    expect(EVA_PRESET_CRIMSON.vars['--eu-accent']).toBe('rgba(243, 65, 97, 1)');
    expect(EVA_PRESET_CRIMSON.vars['--eu-surface']).toBe('#0e0e10');
    expect(EVA_PRESET_CRIMSON.vars['--eu-marker']).toBe('rgba(255, 255, 255, 1)');
  });

  it('--eu-marker выставляется только если задан marker или vars.marker', () => {
    expect(createEvaTheme({ id: 'm0', accent: '#00c8ff' }).vars['--eu-marker']).toBeUndefined();
    expect(createEvaTheme({ id: 'm1', accent: '#00c8ff', marker: '#ff0000' }).vars['--eu-marker']).toBe('rgba(255, 0, 0, 1)');
    expect(createEvaTheme({ id: 'm2', accent: '#00c8ff', vars: { marker: 'rgb(1, 2, 3)' } }).vars['--eu-marker']).toBe('rgb(1, 2, 3)');
  });
});

describe('EvaThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('по умолчанию тема Original', () => {
    const s = TestBed.inject(EvaThemeService);
    expect(EVA_DEFAULT_THEME).toBe('original');
    expect(s.theme()).toBe('original');
    expect(s.skinTheme()).toBe('original');
    expect(s.vars()).toBeNull();
  });

  it('пресет задаёт переменные, основу и тему скинов custom', () => {
    const s = TestBed.inject(EvaThemeService);
    s.setPreset(EVA_PRESET_CRIMSON);
    expect(s.preset()?.id).toBe('crimson');
    expect(s.theme()).toBe('original');
    expect(s.skinTheme()).toBe('custom');
    expect(s.vars()?.['--eu-accent']).toBe('rgba(243, 65, 97, 1)');
    s.setTheme('mono');
    expect(s.preset()).toBeNull();
    expect(s.skinTheme()).toBe('mono');
  });

  it('provideEvaTheme: пресет по умолчанию и восстановление выбора по id', () => {
    TestBed.configureTestingModule({
      providers: [provideEvaTheme({ default: EVA_PRESET_CRIMSON, presets: [EVA_PRESET_CRIMSON] })],
    });
    const s = TestBed.inject(EvaThemeService);
    expect(s.preset()?.id).toBe('crimson');

    TestBed.inject(EvaThemeService).setTheme('modern');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideEvaTheme({ default: EVA_PRESET_CRIMSON })] });
    expect(TestBed.inject(EvaThemeService).theme()).toBe('modern');
  });

  it('persist: false не пишет в localStorage', () => {
    TestBed.configureTestingModule({ providers: [provideEvaTheme({ persist: false })] });
    TestBed.inject(EvaThemeService).setTheme('mono');
    expect(localStorage.getItem('eva-ui:theme')).toBeNull();
  });
});
