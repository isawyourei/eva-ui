import { TestBed } from '@angular/core/testing';
import { EvaEmergencyComponent, layoutEmergencyWall } from './eva-emergency.component';

describe('eva-emergency', () => {
  it('раскладка стены детерминирована по seed и укладывается в срок заполнения', () => {
    const a = layoutEmergencyWall(1600, 900, 1995, 'scatter', 2800, Math.sqrt(3) / 2);
    const b = layoutEmergencyWall(1600, 900, 1995, 'scatter', 2800, Math.sqrt(3) / 2);
    expect(a.tiles.length).toBeGreaterThan(50);
    expect(a.tiles.map((t) => t.delay)).toEqual(b.tiles.map((t) => t.delay));
    expect(Math.max(...a.tiles.map((t) => t.delay))).toBeLessThanOrEqual(2800);
  });

  it('закрытая тревога не рисует диалог', () => {
    const f = TestBed.createComponent(EvaEmergencyComponent);
    f.componentRef.setInput('open', false);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.eu-emg')).toBeNull();
  });
});
