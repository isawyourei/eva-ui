import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { EvaMultiSelectComponent } from './eva-multi-select.component';
import type { EvaOption } from './eva-option';
import { EvaSelectComponent } from './eva-select.component';

// jsdom не реализует scrollIntoView (в браузерах он есть)
Element.prototype.scrollIntoView = (): void => undefined;

const OPTIONS: readonly EvaOption[] = [
  { id: 'a', label: 'Альфа' },
  { id: 'b', label: 'Бета' },
  { id: 'c', label: 'Гамма' },
];

@Component({
  imports: [FormsModule, EvaSelectComponent, EvaMultiSelectComponent],
  template: `
    <eva-select [options]="options" [(ngModel)]="one" clearLabel="Нет" placeholder="Выбери" />
    <eva-multi-select [options]="options" [(ngModel)]="many" [max]="2" placeholder="Пусто" />
  `,
})
class HostComponent {
  readonly options = OPTIONS;
  readonly one = signal<string | null>('b');
  readonly many = signal<readonly string[]>(['a']);
}

async function setup(): Promise<{ root: HTMLElement; host: HostComponent; stable: () => Promise<void> }> {
  TestBed.configureTestingModule({ imports: [HostComponent] });
  const fixture = TestBed.createComponent(HostComponent);
  const stable = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  };
  await stable();
  return { root: fixture.nativeElement as HTMLElement, host: fixture.componentInstance, stable };
}

const panelItems = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>('.cdk-overlay-container .eu-select-item'));
const key = (el: Element, k: string): void => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

describe('eva-select', () => {
  it('показывает подпись значения, открывает панель, выбирает пункт и пишет в модель', async () => {
    const { root, host, stable } = await setup();
    const trigger = root.querySelector<HTMLButtonElement>('button.eu-select-trigger')!;
    expect(trigger.textContent).toContain('Бета');
    trigger.click();
    await stable();
    // «Нет» + 3 опции; выбранная («Бета») помечена
    expect(panelItems().map((i) => i.textContent?.replace(/[▶\s]+/g, ' ').trim())).toEqual(['Нет', 'Альфа', 'Бета', 'Гамма']);
    expect(panelItems()[2]!.hasAttribute('data-selected')).toBe(true);
    panelItems()[3]!.click();
    await stable();
    expect(host.one()).toBe('c');
    expect(panelItems().length).toBe(0);
  });

  it('пункт «Нет» даёт null; клавиатура: стрелки и Enter', async () => {
    const { root, host, stable } = await setup();
    const trigger = root.querySelector<HTMLButtonElement>('button.eu-select-trigger')!;
    key(trigger, 'ArrowDown'); // открыть, активна «Бета» (индекс 2)
    await stable();
    key(trigger, 'ArrowUp'); // «Альфа»
    key(trigger, 'ArrowUp'); // «Нет»
    key(trigger, 'Enter');
    await stable();
    expect(host.one()).toBeNull();
    expect(trigger.textContent).toContain('Выбери');
  });

  it('Escape закрывает панель без изменения значения', async () => {
    const { root, host, stable } = await setup();
    const trigger = root.querySelector<HTMLButtonElement>('button.eu-select-trigger')!;
    trigger.click();
    await stable();
    key(trigger, 'Escape');
    await stable();
    expect(panelItems().length).toBe(0);
    expect(host.one()).toBe('b');
  });
});

describe('eva-multi-select', () => {
  it('показывает чипы, добавляет и удаляет значения, соблюдает max', async () => {
    const { root, host, stable } = await setup();
    const ms = root.querySelector('eva-multi-select')!;
    expect(ms.querySelectorAll('.eva-chip').length).toBe(1);
    ms.querySelector<HTMLElement>('.eva-multi-trigger')!.click();
    await stable();
    panelItems()[1]!.click(); // + Бета (теперь 2 из 2)
    await stable();
    expect(host.many()).toEqual(['a', 'b']);
    panelItems()[2]!.click(); // Гамма заблокирована лимитом
    await stable();
    expect(host.many()).toEqual(['a', 'b']);
    expect(panelItems()[2]!.getAttribute('aria-disabled')).toBe('true');
    // удаление чипа, не открывая и не закрывая панель по клику
    ms.querySelector<HTMLButtonElement>('.eva-chip-x')!.click();
    await stable();
    expect(host.many()).toEqual(['b']);
  });

  it('локальный поиск фильтрует список', async () => {
    const { root, stable } = await setup();
    root.querySelector<HTMLElement>('.eva-multi-trigger')!.click();
    await stable();
    const search = document.querySelector<HTMLInputElement>('.cdk-overlay-container input')!;
    search.value = 'гам';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await stable();
    expect(panelItems().map((i) => i.textContent?.includes('Гамма'))).toEqual([true]);
  });
});
