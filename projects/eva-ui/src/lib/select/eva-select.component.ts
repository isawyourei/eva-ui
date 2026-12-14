import { CdkConnectedOverlay, CdkOverlayOrigin, type ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, ElementRef, forwardRef, input, signal, viewChild } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { EvaOverlayThemeDirective } from '../overlay/eva-overlay-theme.directive';
import type { EvaOption } from './eva-option';

let nextId = 0;

/** Позиции панели: под полем, а если не помещается — над ним. */
const POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];

/**
 * Выбор одного значения из списка. Значение — `id` опции или `null`.
 * Поддерживает `ngModel` и реактивные формы, управление с клавиатуры (стрелки, Enter, Esc, Home/End).
 * `clearLabel` добавляет первым пунктом «ничего не выбрано» (значение `null`).
 */
@Component({
  selector: 'eva-select',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, EvaOverlayThemeDirective],
  template: `
    <button
      #trigger
      type="button"
      class="eu-select-trigger"
      cdkOverlayOrigin
      #origin="cdkOverlayOrigin"
      role="combobox"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="listId"
      [attr.aria-activedescendant]="open() ? optionId(active()) : null"
      [attr.aria-label]="ariaLabel() || null"
      [attr.title]="selectedLabel()"
      [disabled]="isDisabled()"
      (click)="toggle()"
      (keydown)="onKeydown($event)"
      (blur)="onTouched()"
    >
      <span class="eva-select-value" [class.eva-placeholder]="selectedLabel() === null">{{ selectedLabel() ?? placeholder() }}</span>
      <span class="eva-select-chevron" aria-hidden="true">▾</span>
    </button>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="open()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayMinWidth]="triggerWidth()"
      (overlayOutsideClick)="onOutsideClick($event)"
      (detach)="close()"
    >
      <div evaOverlayTheme>
        <div class="eu-select-content">
          <div class="eu-select-list" role="listbox" [id]="listId">
            @for (option of items(); track option.id; let i = $index) {
              <div
                class="eu-select-item"
                role="option"
                [id]="optionId(i)"
                [attr.aria-selected]="option.id === currentId()"
                [attr.data-selected]="option.id === currentId() ? '' : null"
                [attr.data-highlighted]="i === active() ? '' : null"
                (click)="choose(option)"
                (mouseenter)="active.set(i)"
              >
                <span class="eu-select-ind" aria-hidden="true">{{ option.id === currentId() ? '▶' : '' }}</span>
                <span class="eva-select-text">{{ option.label }}</span>
              </div>
            }
          </div>
        </div>
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-select' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaSelectComponent), multi: true }],
})
export class EvaSelectComponent implements ControlValueAccessor {
  /** Доступные опции. */
  readonly options = input.required<readonly EvaOption[]>();

  /** Текст, когда ничего не выбрано. */
  readonly placeholder = input<string>('');

  /** Если задан, первым пунктом добавляется «пустой» вариант с этой подписью (значение `null`). */
  readonly clearLabel = input<string | null>(null);

  /** Доступное имя для скринридеров. */
  readonly ariaLabel = input<string>('');

  protected readonly positions = POSITIONS;
  protected readonly listId = `eva-select-list-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected readonly isDisabled = signal(false);
  protected readonly triggerWidth = signal(0);

  private readonly value = signal<string | null>(null);
  private readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');

  private onChange: (value: string | null) => void = () => undefined;
  private onTouchedFn: () => void = () => undefined;

  /** Список с учётом пункта «не выбрано». */
  protected readonly items = computed<readonly EvaOption[]>(() => {
    const clear = this.clearLabel();
    return clear === null ? this.options() : [{ id: '', label: clear }, ...this.options()];
  });

  /** Идентификатор выбранной опции (`''` — пункт «не выбрано»). */
  protected readonly currentId = computed(() => this.value() ?? '');

  /** Подпись выбранного значения; `null`, если ничего не выбрано. */
  protected readonly selectedLabel = computed<string | null>(() => {
    const id = this.value();
    if (id === null || id === '') return null;
    return this.options().find((o) => o.id === id)?.label ?? id;
  });

  protected optionId(index: number): string {
    return `${this.listId}-${index}`;
  }

  protected onTouched(): void {
    this.onTouchedFn();
  }

  protected toggle(): void {
    if (this.open()) this.close();
    else this.openList();
  }

  protected close(): void {
    this.open.set(false);
  }

  protected onOutsideClick(event: MouseEvent): void {
    if (!this.trigger().nativeElement.contains(event.target as Node)) this.close();
  }

  protected choose(option: EvaOption): void {
    const next = option.id === '' ? null : option.id;
    this.value.set(next);
    this.onChange(next);
    this.close();
    this.trigger().nativeElement.focus();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.items().length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.openList();
          return;
        }
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.moveActive((this.active() + step + count) % count);
        return;
      }
      case 'Home':
      case 'End':
        if (!this.open()) return;
        event.preventDefault();
        this.moveActive(event.key === 'Home' ? 0 : count - 1);
        return;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        if (!this.open()) {
          this.openList();
          return;
        }
        const option = this.items()[this.active()];
        if (option) this.choose(option);
        return;
      }
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.close();
        }
        return;
      case 'Tab':
        this.close();
        return;
    }
  }

  private openList(): void {
    if (this.isDisabled() || this.items().length === 0) return;
    this.triggerWidth.set(this.trigger().nativeElement.getBoundingClientRect().width);
    const selected = this.items().findIndex((o) => o.id === this.currentId());
    this.active.set(Math.max(selected, 0));
    this.open.set(true);
    this.scrollToActive();
  }

  private moveActive(index: number): void {
    this.active.set(index);
    this.scrollToActive();
  }

  private scrollToActive(): void {
    setTimeout(() => document.getElementById(this.optionId(this.active()))?.scrollIntoView({ block: 'nearest' }));
  }

  writeValue(value: string | null): void {
    this.value.set(value);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouchedFn = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled);
    if (disabled) this.close();
  }
}
