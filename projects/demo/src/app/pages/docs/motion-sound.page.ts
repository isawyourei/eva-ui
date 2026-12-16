import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EvaButtonDirective, EvaSfxService, EvaSwitchComponent, type EvaSfxKind } from '@isawreirecently/eva-ui';
import { CodeBlockComponent } from '../../shared/code-block.component';
import { PageTitleComponent } from '../../shared/page-title.component';
import { PagerComponent } from '../../site/pager.component';

/** Docs → Motion and Sound. */
@Component({
  selector: 'app-motion-sound-page',
  imports: [FormsModule, EvaButtonDirective, EvaSwitchComponent, CodeBlockComponent, PageTitleComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title title="Motion and Sound" description="One beat for everything that blinks, and short synthesized signals that are off until you ask for them." />
    <div class="prose">
      <h2 id="beat">The beat</h2>
      <p>
        Alarms, blinkers and pulses share one tempo: <code>--eu-beat</code>, 500&nbsp;ms, i.e. two beats per second. Components
        that blink stay in step with each other because they read the same token. The library never blinks faster than three
        times a second (see <code>ALERT_FLASH_MAX_RATE</code>), in line with photosensitivity guidance.
      </p>

      <h2 id="easing">Easing</h2>
      <p>
        Component transitions are short (roughly 100–200&nbsp;ms) and share one curve, <code>--eu-ease-out</code>
        (<code>cubic-bezier(0.23, 1, 0.32, 1)</code>). Use the same token in your own styles to move in step with the library.
      </p>
      <app-code-block [code]="easingCode" />

      <h2 id="reduced-motion">Reduced motion</h2>
      <p>
        Under <code>prefers-reduced-motion: reduce</code> the library switches off animations and transitions in Alert Flash,
        the charts, Connectors and the overlays. State changes remain visible; only the movement goes away.
      </p>

      <h2 id="sound">Sound</h2>
      <p>
        <code>EvaSfxService</code> synthesizes short signals with Web Audio — there are no audio files. Sound is <b>off</b> by
        default, the choice is kept in <code>localStorage['eva-ui:sfx']</code>, and browsers only allow audio after the first
        user gesture. Components such as Emergency call <code>play()</code> themselves; while the service is off the call does nothing.
      </p>
    </div>

    <div class="ms-demo">
      <div class="ms-row">
        <eva-switch ariaLabel="Sound" [ngModel]="sfx.enabled()" (ngModelChange)="sfx.setEnabled($event)" />
        <span class="ms-out">Sound: <b>{{ sfx.enabled() ? 'ON' : 'OFF' }}</b></span>
      </div>
      <div class="ms-row">
        @for (k of kinds; track k) {
          <button evaButton type="button" [disabled]="!sfx.enabled()" (click)="sfx.play(k)">{{ k }}</button>
        }
      </div>
    </div>

    <div class="prose">
      <app-code-block [code]="sfxCode" />
    </div>
    <app-pager />
  `,
  styles: `
    .ms-demo { display: flex; flex-direction: column; gap: 14px; max-width: 78ch; margin: 0 0 18px; padding: 18px; background: var(--eu-surface); border: 1.5px solid var(--eu-border-soft); }
    .ms-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .ms-out { font: 400 12.5px/1 var(--eva-mono), monospace; color: var(--eu-muted); }
    .ms-out b { color: var(--eu-ink); font-weight: 400; }
  `,
})
export class MotionSoundPageComponent {
  protected readonly sfx = inject(EvaSfxService);
  protected readonly kinds: readonly EvaSfxKind[] = ['click', 'select', 'confirm', 'alert', 'cut'];

  protected readonly easingCode = `.my-panel {
  transition: border-color 160ms var(--eu-ease-out);
}`;

  protected readonly sfxCode = `import { EvaSfxService } from '@isawreirecently/eva-ui';

const sfx = inject(EvaSfxService);

sfx.setEnabled(true);     // off by default; the choice is stored in localStorage
sfx.play('confirm');      // 'click' | 'select' | 'confirm' | 'alert' | 'cut'
sfx.enabled();            // Signal<boolean>`;
}
