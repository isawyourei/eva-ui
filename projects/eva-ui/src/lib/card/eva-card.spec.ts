import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvaCardComponent } from './eva-card.component';

@Component({
  imports: [EvaCardComponent],
  template: `
    <eva-card id="panel" heading="Reactor">тело</eva-card>
    <eva-card id="plain">без заголовка</eva-card>
    <eva-card id="episode" variant="episode" kicker="第 3 話" kanji="使徒 襲来" subtitle="Angel attack" />
    <eva-card id="monolith" variant="monolith" top="SOUND ONLY" number="01" label="MONOLITH" />
    <eva-card id="chamber" variant="chamber" code="MAGI-01" name="CASPER" verdict="REJECTED" vote="rejected" />
    <eva-card id="chamber-default" variant="chamber" name="BALTHASAR" />
  `,
})
class HostComponent {}

describe('eva-card', () => {
  const setup = (): HTMLElement => {
    const f = TestBed.createComponent(HostComponent);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };

  it('по умолчанию — панель с заголовком и без data-vote', () => {
    const el = setup();
    const panel = el.querySelector('#panel') as HTMLElement;
    expect(panel.classList.contains('eva-card')).toBe(true);
    expect(panel.querySelector('.eva-card-head')?.textContent).toContain('Reactor');
    expect(panel.querySelector('.eva-card-body')?.textContent).toContain('тело');
    expect(panel.hasAttribute('data-vote')).toBe(false);
    expect((el.querySelector('#plain') as HTMLElement).querySelector('.eva-card-head')).toBeNull();
  });

  it('episode: класс архетипа, kicker, кандзи столбиком, подпись', () => {
    const card = setup().querySelector('#episode') as HTMLElement;
    expect(card.classList.contains('eu-episode-card')).toBe(true);
    expect(card.classList.contains('eva-card')).toBe(false);
    expect(card.querySelector('.eu-ep-kicker')?.textContent).toContain('第 3 話');
    const lines = Array.from(card.querySelectorAll('.eu-ep-jp span')).map((s) => s.textContent);
    expect(lines).toEqual(['使徒', '襲来']);
    expect(card.querySelector('.eu-ep-sub')?.textContent).toContain('Angel attack');
  });

  it('monolith: верхняя строка, число и подпись', () => {
    const card = setup().querySelector('#monolith') as HTMLElement;
    expect(card.classList.contains('eu-monolith-card')).toBe(true);
    expect(card.querySelector('.eu-mono-top')?.textContent).toContain('SOUND ONLY');
    expect(card.querySelector('.eu-mono-num')?.textContent).toContain('01');
    expect(card.querySelector('.eu-mono-label')?.textContent).toContain('MONOLITH');
  });

  it('chamber: data-vote по входу, по умолчанию approved', () => {
    const el = setup();
    const card = el.querySelector('#chamber') as HTMLElement;
    expect(card.classList.contains('eu-chamber-card')).toBe(true);
    expect(card.getAttribute('data-vote')).toBe('rejected');
    expect(card.querySelector('.eu-chamber-name')?.textContent).toContain('CASPER');
    expect(card.querySelector('.eu-chamber-verdict')?.textContent).toContain('REJECTED');
    expect((el.querySelector('#chamber-default') as HTMLElement).getAttribute('data-vote')).toBe('approved');
  });
});
