import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { EvaCheckboxComponent } from './checkbox/eva-checkbox.component';
import { EvaInputDirective } from './input/eva-input.directive';
import { EvaRadioGroupComponent } from './radio/eva-radio-group.component';
import { EvaRadioComponent } from './radio/eva-radio.component';
import { EvaSwitchComponent } from './switch/eva-switch.component';

@Component({
  imports: [FormsModule, EvaSwitchComponent, EvaCheckboxComponent, EvaRadioGroupComponent, EvaRadioComponent, EvaInputDirective],
  template: `
    <eva-switch [(ngModel)]="on" />
    <eva-checkbox [(ngModel)]="agree">Согласен</eva-checkbox>
    <eva-radio-group [(ngModel)]="mode">
      <eva-radio value="a">A</eva-radio>
      <eva-radio value="b">B</eva-radio>
    </eva-radio-group>
    <input evaInput [(ngModel)]="name" />
    <textarea evaInput></textarea>
  `,
})
class HostComponent {
  readonly on = signal(false);
  readonly agree = signal(true);
  readonly mode = signal<string | null>('a');
  readonly name = signal('x');
}

describe('eva-ui: формы', () => {
  async function setup(): Promise<{ root: HTMLElement; host: HostComponent; stable: () => Promise<void> }> {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    const fixture = TestBed.createComponent(HostComponent);
    const stable = async (): Promise<void> => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await stable();
    return { root: fixture.nativeElement as HTMLElement, host: fixture.componentInstance, stable };
  }

  it('switch: пишет значение в модель и отражает его в aria-checked', async () => {
    const { root, host, stable } = await setup();
    const btn = root.querySelector<HTMLButtonElement>('button[role=switch]')!;
    expect(btn.getAttribute('aria-checked')).toBe('false');
    btn.click();
    await stable();
    expect(host.on()).toBe(true);
    expect(btn.getAttribute('aria-checked')).toBe('true');
    expect(btn.hasAttribute('data-checked')).toBe(true);
  });

  it('checkbox: начальное значение true, клик по подписи снимает флажок ровно один раз', async () => {
    const { root, host, stable } = await setup();
    expect(root.querySelector('.eu-check-ind')).not.toBeNull();
    root.querySelector<HTMLElement>('.eu-check-label')!.click();
    await stable();
    expect(host.agree()).toBe(false);
    expect(root.querySelector('.eu-check-ind')).toBeNull();
  });

  it('radio: выбирает значение и обновляет модель', async () => {
    const { root, host, stable } = await setup();
    const radios = root.querySelectorAll<HTMLButtonElement>('button[role=radio]');
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
    radios[1]!.click();
    await stable();
    expect(host.mode()).toBe('b');
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
    expect(radios[0]!.getAttribute('aria-checked')).toBe('false');
  });

  it('evaInput: класс по тегу и двусторонняя привязка', async () => {
    const { root, host, stable } = await setup();
    const input = root.querySelector<HTMLInputElement>('input.eu-input')!;
    expect(input.value).toBe('x');
    input.value = 'rei';
    input.dispatchEvent(new Event('input'));
    await stable();
    expect(host.name()).toBe('rei');
    expect(root.querySelector('textarea.eu-textarea')).not.toBeNull();
  });
});
