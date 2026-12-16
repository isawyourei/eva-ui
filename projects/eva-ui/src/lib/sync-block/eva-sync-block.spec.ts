import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaSyncBlockComponent } from './eva-sync-block.component';

@Component({
  imports: [EvaSyncBlockComponent],
  template: `<eva-sync-block title="TEST SYNC" source="SOURCE : LCL-2" />`,
})
class HostComponent {}

@Component({
  imports: [EvaSyncBlockComponent],
  template: `<eva-sync-block [plot]="false" [scope]="false" [readouts]="false" />`,
})
class MinimalHostComponent {}

/** Полная заглушка наблюдателя: тест не должен зависеть от глобалей, оставленных соседними спеками. */
class FakeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe('eva-sync-block', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', FakeObserver);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('рисует шапку, четыре показателя и три части на собственной модели', () => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.eu-sync-title')?.textContent).toContain('TEST SYNC');
    expect(el.querySelector('.eu-sync-source')?.textContent).toContain('LCL-2');
    expect(el.querySelectorAll('.eu-sync-readouts eva-stat-tile').length).toBe(4);
    expect(el.querySelector('eva-phase-plot')).not.toBeNull();
    expect(el.querySelector('eva-scope')).not.toBeNull();
    expect(el.querySelector('eva-offset-strips')).not.toBeNull();
    expect(el.querySelector('.eu-sync-plate')?.textContent).toMatch(/LOCKED|DRIFTING|OUT OF PHASE/);
  });

  it('скрывает части по флагам', () => {
    const f = TestBed.createComponent(MinimalHostComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.eu-sync-readouts')).toBeNull();
    expect(el.querySelector('eva-phase-plot')).toBeNull();
    expect(el.querySelector('eva-scope')).toBeNull();
    expect(el.querySelector('eva-offset-strips')).not.toBeNull();
  });
});
