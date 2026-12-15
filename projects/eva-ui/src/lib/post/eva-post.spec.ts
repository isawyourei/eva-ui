import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaThemeService } from '../theme/eva-theme.service';
import { EvaShellComponent } from '../shell/eva-shell.component';
import { EvaPostLayerComponent } from './eva-post-layer.component';
import { EvaPostService } from './eva-post.service';
import {
  consumeDirtyBloomCanvas,
  hasDirtyBloomCanvas,
  isRegisteredBloomCanvas,
  markBloomCanvasDirty,
  registerBloomCanvas,
  requestAllBloomCanvasRepaints,
  requestBloomCanvasRepaint,
  subscribeBloomCanvasEvents,
} from './eva-post-sync';

function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = document): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
}

describe('EvaPostService', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => window.history.replaceState({}, '', '/'));

  it('по умолчанию включён; toggle и setEnabled сохраняют выбор', () => {
    const svc = TestBed.inject(EvaPostService);
    expect(svc.enabled()).toBe(true);
    svc.toggle();
    expect(svc.enabled()).toBe(false);
    expect(localStorage.getItem('eva-ui:post')).toBe('0');
    svc.setEnabled(true);
    expect(svc.enabled()).toBe(true);
    expect(localStorage.getItem('eva-ui:post')).toBe('1');
  });

  it('читает сохранённое значение', () => {
    localStorage.setItem('eva-ui:post', '0');
    expect(TestBed.inject(EvaPostService).enabled()).toBe(false);
  });

  it('?post=0 и ?post=off стартуют выключенными и не пишут в хранилище', () => {
    for (const v of ['0', 'off']) {
      TestBed.resetTestingModule();
      window.history.replaceState({}, '', `/?post=${v}`);
      const svc = TestBed.inject(EvaPostService);
      expect(svc.enabled()).toBe(false);
      expect(localStorage.getItem('eva-ui:post')).toBeNull();
    }
  });

  it('клавиша P переключает; модификаторы и поля ввода игнорируются', () => {
    const svc = TestBed.inject(EvaPostService);
    press('p');
    expect(svc.enabled()).toBe(false);
    press('P');
    expect(svc.enabled()).toBe(true);
    press('p', { ctrlKey: true });
    press('p', { metaKey: true });
    press('p', { altKey: true });
    expect(svc.enabled()).toBe(true);
    const input = document.createElement('input');
    document.body.append(input);
    press('p', {}, input);
    input.remove();
    expect(svc.enabled()).toBe(true);
  });

  it('в jsdom без navigator.gpu supported() ложно; reportFailure предупреждает один раз', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const svc = TestBed.inject(EvaPostService);
    expect(svc.supported()).toBe(false);
    svc.reportFailure('первый');
    svc.reportFailure('второй');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(svc.failed()).toBe(true);
    warn.mockRestore();
  });
});

describe('eva-post-sync', () => {
  it('регистрация, dirty и отписка', () => {
    const canvas = document.createElement('canvas');
    const off = registerBloomCanvas(canvas);
    expect(isRegisteredBloomCanvas(canvas)).toBe(true);
    expect(hasDirtyBloomCanvas()).toBe(true);
    expect(consumeDirtyBloomCanvas(canvas)).toBe(true);
    expect(consumeDirtyBloomCanvas(canvas)).toBe(false);
    markBloomCanvasDirty(canvas);
    expect(consumeDirtyBloomCanvas(canvas)).toBe(true);
    off();
    expect(isRegisteredBloomCanvas(canvas)).toBe(false);
  });

  it('события и запросы перерисовки', () => {
    const canvas = document.createElement('canvas');
    const repaint = vi.fn();
    const onRegister = vi.fn();
    const onDirty = vi.fn();
    const unsub = subscribeBloomCanvasEvents({ onRegister, onDirty });
    const off = registerBloomCanvas(canvas, repaint);
    expect(onRegister).toHaveBeenCalledTimes(1);
    markBloomCanvasDirty(canvas);
    expect(onDirty).toHaveBeenCalledTimes(1);
    consumeDirtyBloomCanvas(canvas);
    requestBloomCanvasRepaint(canvas);
    expect(repaint).toHaveBeenCalledTimes(1);
    expect(consumeDirtyBloomCanvas(canvas)).toBe(true);
    requestAllBloomCanvasRepaints();
    expect(repaint).toHaveBeenCalledTimes(2);
    unsub();
    markBloomCanvasDirty(canvas);
    expect(onDirty).toHaveBeenCalledTimes(1);
    consumeDirtyBloomCanvas(canvas);
    off();
  });
});

describe('EvaPostLayerComponent', () => {
  beforeEach(() => localStorage.clear());

  @Component({
    selector: 'eva-post-host',
    imports: [EvaShellComponent],
    template: '<eva-shell><p>контент</p></eva-shell>',
  })
  class HostComponent {}

  it('в jsdom без WebGPU не монтирует канвас даже в modern', () => {
    TestBed.inject(EvaThemeService).setTheme('modern');
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('canvas')).toBeNull();
    expect(el.querySelector('.eu-post-light, .eu-post-vignette, .eu-post-grain')).toBeNull();
    expect(el.querySelector('.eu-post')).toBeNull();
  });

  it('для original и при отключённом post слой пуст', () => {
    TestBed.inject(EvaThemeService).setTheme('original');
    const layer = TestBed.createComponent(EvaPostLayerComponent);
    layer.detectChanges();
    expect(layer.nativeElement.children.length).toBe(0);
  });

  it('вход post=false убирает eva-post-layer из eva-shell', () => {
    const fixture = TestBed.createComponent(EvaShellComponent);
    fixture.componentRef.setInput('post', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('eva-post-layer')).toBeNull();
  });

  it('при наличии WebGPU, но отказе адаптера делает один warn и ничего не оставляет', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('navigator', { ...navigator, gpu: { requestAdapter: () => Promise.resolve(null) } });
    try {
      TestBed.resetTestingModule();
      TestBed.inject(EvaThemeService).setTheme('mono');
      const layer = TestBed.createComponent(EvaPostLayerComponent);
      layer.detectChanges();
      // движок подгружается динамическим import: ждём warn по условию, а не по числу тиков
      await vi.waitFor(() => expect(warn).toHaveBeenCalled(), { timeout: 2000 });
      layer.detectChanges();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(layer.nativeElement.querySelector('canvas')).toBeNull();
      expect(TestBed.inject(EvaPostService).supported()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      warn.mockRestore();
    }
  });
});
