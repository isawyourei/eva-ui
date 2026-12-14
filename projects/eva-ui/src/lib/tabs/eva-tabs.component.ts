import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  contentChildren,
  input,
  model,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

/** Вкладка: `<eva-tab value="a" label="Общее">содержимое</eva-tab>`. */
@Component({
  selector: 'eva-tab',
  template: `<ng-template><ng-content /></ng-template>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaTabComponent {
  readonly value = input.required<string>();
  readonly label = input.required<string>();
  readonly disabled = input(false);
  readonly template = viewChild.required(TemplateRef);
}

/**
 * Вкладки. Выбранное значение двусторонне: `<eva-tabs [(value)]="tab">`.
 * Навигация стрелками, Home/End.
 */
@Component({
  selector: 'eva-tabs',
  imports: [NgTemplateOutlet],
  template: `
    <div class="eu-tabs">
      <div class="eu-tablist" role="tablist" (keydown)="onKey($event)">
        @for (tab of tabs(); track tab.value()) {
          <button
            type="button"
            role="tab"
            class="eu-tab"
            [id]="'eva-tab-' + tab.value()"
            [attr.aria-selected]="active() === tab.value()"
            [attr.aria-controls]="'eva-tabpanel-' + tab.value()"
            [attr.data-selected]="active() === tab.value() ? '' : null"
            [tabindex]="active() === tab.value() ? 0 : -1"
            [disabled]="tab.disabled()"
            (click)="value.set(tab.value())"
          >
            {{ tab.label() }}
          </button>
        }
      </div>
      @for (tab of tabs(); track tab.value()) {
        @if (active() === tab.value()) {
          <div
            class="eu-tabpanel"
            role="tabpanel"
            [id]="'eva-tabpanel-' + tab.value()"
            [attr.aria-labelledby]="'eva-tab-' + tab.value()"
          >
            <ng-container [ngTemplateOutlet]="tab.template()" />
          </div>
        }
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-tabs' },
})
export class EvaTabsComponent {
  readonly value = model<string>('');
  protected readonly tabs = contentChildren(EvaTabComponent);

  /** Активная вкладка: выбранная либо первая доступная. */
  protected readonly active = computed(() => {
    const list = this.tabs();
    const current = this.value();
    if (list.some((t) => t.value() === current)) return current;
    return list.find((t) => !t.disabled())?.value() ?? '';
  });

  protected onKey(event: KeyboardEvent): void {
    const list = this.tabs().filter((t) => !t.disabled());
    if (list.length === 0) return;
    const index = list.findIndex((t) => t.value() === this.active());
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % list.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + list.length) % list.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = list.length - 1;
    else return;
    event.preventDefault();
    this.value.set(list[next].value());
    queueMicrotask(() => {
      const root = event.currentTarget as HTMLElement;
      root.querySelector<HTMLElement>('[data-selected]')?.focus();
    });
  }
}
