import { CdkConnectedOverlay, CdkOverlayOrigin, type ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, ElementRef, forwardRef, input, output, signal, viewChild } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { EvaInputDirective } from '../input/eva-input.directive';
import { EvaOverlayThemeDirective } from '../overlay/eva-overlay-theme.directive';
import type { EvaOption } from './eva-option';

let nextId = 0;

const POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
];

/**
 * Выбор нескольких значений: выбранные показываются чипами, список с поиском открывается в панели.
 * Значение — массив `id`. Поддерживает `ngModel` и реактивные формы.
 * Идентификаторы, которых нет среди опций (подпись ещё не загружена), показываются как есть.
 */
@Component({
  selector: 'eva-multi-select',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, EvaOverlayThemeDirective, EvaInputDirective],
  template: `
    <div
      #trigger
      class="eu-select-trigger eva-multi-trigger"
      cdkOverlayOrigin
      #origin="cdkOverlayOrigin"
      role="combobox"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="listId"
      [attr.aria-disabled]="isDisabled() || null"
      [attr.aria-label]="ariaLabel() || null"
      [attr.tabindex]="isDisabled() ? -1 : 0"
      (click)="toggle()"
      (keydown)="onKeydown($event)"
      (blur)="onTouched()"
    >
      <span class="eva-chips">
        @for (id of value(); track id) {
          <span class="eva-chip">
            <span class="eva-chip-text">{{ labelOf(id) }}</span>
            <button type="button" class="eva-chip-x" tabindex="-1" [attr.aria-label]="removeLabel() + ' ' + labelOf(id)" [disabled]="isDisabled()" (click)="remove(id, $event)">×</button>
          </span>
        } @empty {
          <span class="eva-placeholder">{{ placeholder() }}</span>
        }
      </span>
      <span class="eva-select-chevron" aria-hidden="true">▾</span>
    </div>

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
          @if (searchable()) {
            <div class="eva-select-search">
              <input
                #searchInput
                evaInput
                [id]="searchId"
                type="text"
                autocomplete="off"
                [placeholder]="searchPlaceholder()"
                [value]="query()"
                (input)="onSearch(searchInput.value)"
                (keydown)="onKeydown($event)"
              />
            </div>
          }
          <div class="eu-select-list" role="listbox" aria-multiselectable="true" [id]="listId">
            @for (option of filtered(); track option.id; let i = $index) {
              <div
                class="eu-select-item"
                role="option"
                [id]="optionId(i)"
                [attr.aria-selected]="isSelected(option.id)"
                [attr.aria-disabled]="isBlocked(option.id) || null"
                [attr.data-selected]="isSelected(option.id) ? '' : null"
                [attr.data-highlighted]="i === active() ? '' : null"
                [class.eva-blocked]="isBlocked(option.id)"
                (click)="toggleOption(option)"
                (mouseenter)="active.set(i)"
              >
                <span class="eu-select-ind" aria-hidden="true">{{ isSelected(option.id) ? '■' : '□' }}</span>
                <span class="eva-select-text">{{ option.label }}</span>
              </div>
            } @empty {
              <div class="eva-select-empty">{{ emptyLabel() }}</div>
            }
          </div>
        </div>
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'eva-select eva-multi-select' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EvaMultiSelectComponent), multi: true }],
})
export class EvaMultiSelectComponent implements ControlValueAccessor {
  /** Доступные опции. */
  readonly options = input.required<readonly EvaOption[]>();

  /** Текст, когда ничего не выбрано. */
  readonly placeholder = input<string>('');

  /** Ограничение числа выбранных значений. */
  readonly max = input<number | null>(null);

  /** Показывать ли поле поиска в панели. */
  readonly searchable = input(true);

  /** Подсказка в поле поиска. */
  readonly searchPlaceholder = input<string>('');

  /** Фильтровать ли список локально по тексту поиска (отключите, если опции подгружает сервер по событию `search`). */
  readonly localFilter = input(true);

  /** Текст пустого списка. */
  readonly emptyLabel = input<string>('—');

  /** Начало подписи кнопки удаления чипа (дополняется названием). */
  readonly removeLabel = input<string>('Remove');

  /** Доступное имя для скринридеров. */
  readonly ariaLabel = input<string>('');

  /** Текст поиска (для живого поиска на сервере). */
  readonly search = output<string>();

  protected readonly positions = POSITIONS;
  protected readonly listId = `eva-ms-list-${nextId}`;
  protected readonly searchId = `eva-ms-search-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected readonly query = signal('');
  protected readonly isDisabled = signal(false);
  protected readonly triggerWidth = signal(0);
  protected readonly value = signal<readonly string[]>([]);

  private readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  private onChange: (value: readonly string[]) => void = () => undefined;
  private onTouchedFn: () => void = () => undefined;

  /** Опции после локального фильтра. */
  protected readonly filtered = computed<readonly EvaOption[]>(() => {
    const q = this.query().trim().toLowerCase();
    if (!q || !this.localFilter()) return this.options();
    return this.options().filter((o) => o.label.toLowerCase().includes(q));
  });

  private readonly labels = computed(() => new Map(this.options().map((o) => [o.id, o.label])));

  protected labelOf(id: string): string {
    return this.labels().get(id) ?? id;
  }

  protected isSelected(id: string): boolean {
    return this.value().includes(id);
  }

  /** Достигнут ли лимит выбора (невыбранные опции блокируются). */
  protected isBlocked(id: string): boolean {
    const max = this.max();
    return max !== null && !this.isSelected(id) && this.value().length >= max;
  }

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
    this.query.set('');
  }

  protected onOutsideClick(event: MouseEvent): void {
    if (!this.trigger().nativeElement.contains(event.target as Node)) this.close();
  }

  protected onSearch(text: string): void {
    this.query.set(text);
    this.active.set(0);
    this.search.emit(text);
  }

  protected toggleOption(option: EvaOption): void {
    if (this.isSelected(option.id)) this.commit(this.value().filter((id) => id !== option.id));
    else if (!this.isBlocked(option.id)) this.commit([...this.value(), option.id]);
  }

  protected remove(id: string, event: Event): void {
    event.stopPropagation();
    this.commit(this.value().filter((v) => v !== id));
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.filtered().length;
    const inSearch = (event.target as HTMLElement).id === this.searchId;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open()) this.openList();
        else if (count > 0) this.moveActive((this.active() + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
        return;
      case 'Enter':
        event.preventDefault();
        if (!this.open()) this.openList();
        else this.activate();
        return;
      case ' ':
        if (inSearch) return;
        event.preventDefault();
        if (!this.open()) this.openList();
        else this.activate();
        return;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.close();
          this.trigger().nativeElement.focus();
        }
        return;
      case 'Tab':
        this.close();
        return;
    }
  }

  private activate(): void {
    const option = this.filtered()[this.active()];
    if (option) this.toggleOption(option);
  }

  private commit(next: readonly string[]): void {
    this.value.set(next);
    this.onChange(next);
  }

  private openList(): void {
    if (this.isDisabled()) return;
    this.triggerWidth.set(this.trigger().nativeElement.getBoundingClientRect().width);
    this.active.set(0);
    this.open.set(true);
    if (this.searchable()) setTimeout(() => document.getElementById(this.searchId)?.focus());
  }

  private moveActive(index: number): void {
    this.active.set(index);
    setTimeout(() => document.getElementById(this.optionId(index))?.scrollIntoView({ block: 'nearest' }));
  }

  writeValue(value: readonly string[] | null): void {
    this.value.set(value ?? []);
  }

  registerOnChange(fn: (value: readonly string[]) => void): void {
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
