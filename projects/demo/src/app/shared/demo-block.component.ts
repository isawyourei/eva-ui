import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CodeBlockComponent } from './code-block.component';

/**
 * Демо-блок: заголовок, описание, живой пример (проецируемое содержимое) и сворачиваемый сниппет кода.
 * `<app-demo-block heading="Кнопка" description="…" [code]="snippet">…пример…</app-demo-block>`
 */
@Component({
  selector: 'app-demo-block',
  imports: [CodeBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="blk">
      <header class="blk-head">
        <h3 class="blk-title">{{ heading() }}</h3>
        @if (description()) {
          <p class="blk-desc">{{ description() }}</p>
        }
      </header>
      <div class="blk-live"><ng-content /></div>
      @if (code()) {
        <div class="blk-code">
          <button type="button" class="blk-toggle" [attr.aria-expanded]="isOpen()" (click)="userOpen.set(!isOpen())">
            {{ isOpen() ? '− Скрыть код' : '+ Показать код' }}
          </button>
          @if (isOpen()) {
            <app-code-block [code]="code()" />
          }
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .blk { border: 1.5px solid var(--eu-border-soft); background: var(--eu-surface); }
    .blk-head { padding: 14px 16px 0; }
    .blk-title {
      margin: 0 0 4px;
      font: 700 20px/1.1 var(--eva-telop), sans-serif;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--eu-accent);
    }
    .blk-desc { margin: 0; font: 400 13px/1.5 var(--eva-mono), monospace; color: var(--eu-muted); max-width: 80ch; }
    .blk-live { padding: 16px; min-width: 0; }
    .blk-code { padding: 0 16px 16px; display: flex; flex-direction: column; gap: 8px; }
    .blk-toggle {
      align-self: flex-start;
      padding: 4px 0;
      font: 400 12px/1 var(--eva-mono), monospace;
      letter-spacing: 0.06em;
      color: var(--eu-accent);
      background: none;
      border: 0;
      cursor: pointer;
    }
    .blk-toggle:hover { text-decoration: underline; }
  `,
})
export class DemoBlockComponent {
  /** Заголовок блока. */
  readonly heading = input.required<string>();
  /** Короткое описание. */
  readonly description = input<string>('');
  /** Текст сниппета; без него кнопка кода не показывается. */
  readonly code = input<string>('');
  /** Показывать ли сниппет развёрнутым при открытии страницы. */
  readonly expanded = input<boolean>(false);

  /** Выбор пользователя; пока он не нажимал кнопку — берётся `expanded`. */
  protected readonly userOpen = signal<boolean | null>(null);
  protected readonly isOpen = computed(() => this.userOpen() ?? this.expanded());
}
