import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { EvaToastService } from '@isawyourei/eva-ui';

/** Блок кода (текст в `<pre>`) с кнопкой копирования. Цвета — только токены `--eu-*`. */
@Component({
  selector: 'app-code-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cb">
      <button type="button" class="cb-copy" (click)="copy()">Копировать</button>
      <pre class="cb-pre"><code>{{ code() }}</code></pre>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .cb { position: relative; border: 1.5px solid var(--eu-border-soft); background: var(--eu-bg); }
    .cb-pre {
      margin: 0;
      padding: 14px 16px;
      overflow-x: auto;
      font: 400 12.5px/1.55 var(--eva-mono), monospace;
      color: var(--eu-ink);
      tab-size: 2;
    }
    .cb-copy {
      position: absolute;
      top: 6px;
      right: 6px;
      padding: 3px 8px;
      font: 400 11px/1 var(--eva-mono), monospace;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--eu-accent);
      background: var(--eu-surface-2);
      border: 1px solid var(--eu-border-soft);
      cursor: pointer;
    }
    .cb-copy:hover { border-color: var(--eu-accent); }
  `,
})
export class CodeBlockComponent {
  private readonly toast = inject(EvaToastService);

  /** Текст кода. */
  readonly code = input.required<string>();

  /** Копирует код в буфер обмена и сообщает результат уведомлением. */
  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code());
      this.toast.show('Код скопирован в буфер обмена', { variant: 'mint' });
    } catch {
      this.toast.show('Не удалось скопировать код', { variant: 'emergency' });
    }
  }
}
