import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEvaTheme } from './eva-theme-preset';
import { EvaThemeService } from './eva-theme.service';

/** Создаёт свежий сервис: каждый тест имитирует «перезагрузку страницы». */
function boot(): EvaThemeService {
  TestBed.resetTestingModule();
  return TestBed.inject(EvaThemeService);
}

describe('EvaThemeService: пользовательский пресет', () => {
  beforeEach(() => localStorage.clear());

  it('восстанавливает пресет вне реестра после перезагрузки', () => {
    boot().setPreset(createEvaTheme({ id: 'custom', label: 'Custom', accent: '#2fd37a', base: 'modern' }));
    const svc = boot();
    expect(svc.preset()?.id).toBe('custom');
    expect(svc.preset()?.vars['--eu-accent']).toBeTruthy();
    expect(svc.theme()).toBe('modern');
  });

  it('встроенная тема после пресета выигрывает при восстановлении', () => {
    const svc = boot();
    svc.setPreset(createEvaTheme({ id: 'custom', accent: '#2fd37a' }));
    svc.setTheme('mono');
    expect(boot().preset()).toBeNull();
    expect(boot().theme()).toBe('mono');
  });

  it('игнорирует повреждённые данные', () => {
    localStorage.setItem('eva-ui:theme', 'custom');
    localStorage.setItem('eva-ui:theme-custom', '{"id":"custom","base":"nope"}');
    expect(boot().preset()).toBeNull();
  });

  it('предпросмотр не сохраняется и откатывается', () => {
    const svc = boot();
    svc.previewPreset(createEvaTheme({ id: 'custom', accent: '#2fd37a' }));
    expect(svc.preset()?.id).toBe('custom');
    expect(localStorage.getItem('eva-ui:theme')).toBeNull();
    svc.cancelPreview();
    expect(svc.preset()).toBeNull();
    expect(boot().preset()).toBeNull();
  });

  it('Apply после предпросмотра закрепляет тему и переживает перезагрузку', () => {
    const svc = boot();
    const p = createEvaTheme({ id: 'custom', accent: '#2fd37a' });
    svc.previewPreset(createEvaTheme({ id: 'custom', accent: '#ff0000' }));
    svc.previewPreset(p);
    svc.setPreset(p);
    svc.cancelPreview();
    expect(svc.preset()?.id).toBe('custom');
    expect(boot().preset()?.vars['--eu-accent']).toBe(p.vars['--eu-accent']);
  });
});
