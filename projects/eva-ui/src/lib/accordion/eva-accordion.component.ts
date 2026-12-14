import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, model } from '@angular/core';

/**
 * Аккордеон. Открытые элементы — двусторонне: `<eva-accordion [(value)]="open" multiple>`.
 * Элементы: `<eva-accordion-item value="a" heading="Заголовок" num="01">…</eva-accordion-item>`.
 */
@Component({
  selector: 'eva-accordion',
  template: `<div class="eu-accordion"><ng-content /></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-accordion' },
})
export class EvaAccordionComponent {
  /** Значения открытых элементов. */
  readonly value = model<readonly string[]>([]);
  /** Разрешить несколько открытых панелей одновременно. */
  readonly multiple = input(false, { transform: booleanAttribute });

  isOpen(value: string): boolean {
    return this.value().includes(value);
  }

  toggle(value: string): void {
    const open = this.isOpen(value);
    if (open) this.value.set(this.value().filter((v) => v !== value));
    else this.value.set(this.multiple() ? [...this.value(), value] : [value]);
  }
}

/** Элемент аккордеона. */
@Component({
  selector: 'eva-accordion-item',
  template: `
    <div class="eu-acc-item">
      <h3 class="eu-acc-header">
        <button
          type="button"
          class="eu-acc-trigger"
          [attr.aria-expanded]="open()"
          [attr.aria-controls]="panelId()"
          [id]="triggerId()"
          [disabled]="disabled()"
          (click)="accordion.toggle(value())"
        >
          @if (num()) {
            <span class="eu-acc-num">{{ num() }}</span>
          }
          <span class="eva-acc-title">{{ heading() }}</span>
          @if (jp()) {
            <span class="eu-acc-jp">{{ jp() }}</span>
          }
          <span class="eu-acc-chevron" aria-hidden="true">▶</span>
        </button>
      </h3>
      @if (open()) {
        <div class="eu-acc-panel" role="region" [id]="panelId()" [attr.aria-labelledby]="triggerId()">
          <ng-content />
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-accordion-item' },
})
export class EvaAccordionItemComponent {
  protected readonly accordion = inject(EvaAccordionComponent);
  readonly value = input.required<string>();
  readonly heading = input.required<string>();
  readonly num = input<string>('');
  readonly jp = input<string>('');
  readonly disabled = input(false);

  protected readonly open = computed(() => this.accordion.isOpen(this.value()));
  protected readonly triggerId = computed(() => `eva-acc-t-${this.value()}`);
  protected readonly panelId = computed(() => `eva-acc-p-${this.value()}`);
}
