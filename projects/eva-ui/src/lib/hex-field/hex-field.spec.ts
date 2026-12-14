import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaHexFieldComponent } from './eva-hex-field.component';

/** В jsdom нет canvas и наблюдателей: заглушки только для теста. */
class FakeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

@Component({
  imports: [EvaHexFieldComponent],
  template: `
    <eva-hex-field [mode]="mode()" [bands]="bands()" [label]="label()" title="SHIELD HOLDING" [tags]="tags" />
  `,
})
class HostComponent {
  mode = signal<'operation' | 'breach' | 'spread'>('operation');
  bands = signal<boolean | 'top' | 'bottom'>(true);
  label = signal(true);
  tags = [{ code: 'A-1', label: 'GATE' }];
}

describe('eva-hex-field', () => {
  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', FakeObserver);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('выводит режим, плашку и метки', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.eu-atf')?.getAttribute('data-mode')).toBe('operation');
    expect(el.querySelector('.eu-atf-headline')?.textContent).toContain('SHIELD HOLDING');
    expect(el.querySelector('.eu-atf-tag-code')?.textContent).toBe('A-1');
    expect(el.querySelectorAll('.eu-atf-band').length).toBe(2);
  });

  it('bands=false и label=false убирают полосы и плашку', async () => {
    const f = TestBed.createComponent(HostComponent);
    f.componentInstance.bands.set(false);
    f.componentInstance.label.set(false);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.eu-atf')?.getAttribute('data-bands')).toBe('none');
    expect(el.querySelector('.eu-atf-plate-outer')).toBeNull();
    expect(el.querySelector('.eu-atf-tags')).toBeNull();
  });
});
