import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CodeBlockComponent } from './code-block.component';

/** Менеджеры пакетов для вкладок установки. */
const MANAGERS = ['npm', 'pnpm', 'bun'] as const;
type Manager = (typeof MANAGERS)[number];

/** Команда установки для выбранного менеджера. */
function installCommand(manager: Manager, packages: string): string {
  switch (manager) {
    case 'pnpm':
      return `pnpm add ${packages}`;
    case 'bun':
      return `bun add ${packages}`;
    default:
      return `npm i ${packages}`;
  }
}

/** Блок установки пакета: вкладки npm / pnpm / bun и копирование. */
@Component({
  selector: 'app-install-snippet',
  imports: [CodeBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="is-tabs" role="tablist" aria-label="Package manager">
      @for (m of managers; track m) {
        <button type="button" role="tab" class="is-tab" [attr.aria-selected]="m === manager()" (click)="manager.set(m)">{{ m }}</button>
      }
    </div>
    <app-code-block [code]="command()" />
  `,
  styles: `
    :host { display: block; }
    .is-tabs { display: flex; gap: 2px; margin-bottom: -1.5px; position: relative; z-index: 1; }
    .is-tab { padding: 5px 12px; font: 400 12px/1 var(--eva-mono), monospace; color: var(--eu-muted); background: var(--eu-surface); border: 1.5px solid var(--eu-border-soft); border-bottom: 0; cursor: pointer; }
    .is-tab[aria-selected='true'] { color: var(--eu-accent); background: var(--eu-bg); border-color: var(--eu-border-soft); }
  `,
})
export class InstallSnippetComponent {
  /** Пакеты через пробел. */
  readonly packages = input('@isawreirecently/eva-ui @angular/cdk');

  protected readonly managers = MANAGERS;
  protected readonly manager = signal<Manager>('npm');
  protected readonly command = computed(() => installCommand(this.manager(), this.packages()));
}
