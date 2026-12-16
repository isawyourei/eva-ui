import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, input, signal, type Type } from '@angular/core';
import { PREVIEWS } from '../previews/registry';

/** Загружает превью по ключу из реестра отдельным lazy-чанком и показывает его. */
@Component({
  selector: 'app-preview-host',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cmp(); as c) {
      <ng-container *ngComponentOutlet="c" />
    } @else if (failed()) {
      <p class="ph-msg">Preview "{{ name() }}" is not available.</p>
    } @else {
      <p class="ph-msg">LOADING…</p>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .ph-msg { margin: 0; font: 400 12px/1 var(--eva-mono), monospace; letter-spacing: 0.1em; color: var(--eu-muted); }
  `,
})
export class PreviewHostComponent {
  /** Ключ превью в реестре `PREVIEWS`. */
  readonly name = input.required<string>();

  protected readonly cmp = signal<Type<unknown> | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    effect((onCleanup) => {
      const key = this.name();
      let stale = false;
      onCleanup(() => (stale = true));
      this.cmp.set(null);
      this.failed.set(false);
      const load = PREVIEWS[key];
      if (!load) {
        this.failed.set(true);
        return;
      }
      load().then(
        (c) => {
          if (!stale) this.cmp.set(c);
        },
        () => {
          if (!stale) this.failed.set(true);
        },
      );
    });
  }
}
