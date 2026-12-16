import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageTitleComponent } from '../../shared/page-title.component';
import { PagerComponent } from '../../site/pager.component';

/** Docs → Introduction. */
@Component({
  selector: 'app-introduction-page',
  imports: [PageTitleComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title title="Introduction" description="EVA-UI is an Angular component library styled after the interfaces of Evangelion." />
    <div class="prose">
      <h2 id="what-it-is">What it is</h2>
      <p>
        A set of standalone Angular components — inputs, display blocks, overlays and live telemetry widgets — drawn in the
        visual language of the show: heavy frames, a 500&nbsp;ms beat, amber on black, Japanese captions. It is an Angular
        port of <a href="https://www.ff.bio/ui/evangelion" target="_blank" rel="noopener">Evangelion UI</a> (MIT).
      </p>

      <h2 id="what-it-is-built-on">What it is built on</h2>
      <ul>
        <li><code>Angular</code> — standalone components, signals, <code>OnPush</code>, new control flow.</li>
        <li><code>@angular/cdk</code> — overlays for tooltips and popovers.</li>
        <li><code>three</code> — optional, only for the 3D mode of the Topographic Map.</li>
        <li>Plain CSS and custom properties; there is no CSS-in-JS and no runtime style generator.</li>
      </ul>

      <h2 id="how-the-docs-are-organized">How the docs are organized</h2>
      <p>
        <b>Getting started</b> covers installation, theming and motion. <a href="#/components">Components</a> lists all 42
        components, each with a live preview, the code behind it, installation, usage, examples and an API table.
        <a href="#/blocks">Blocks</a> are larger compositions. Press <code>Ctrl K</code> to search all of it.
      </p>

      <h2 id="principles">Principles</h2>
      <ul>
        <li><b>Tokens, not colours.</b> Everything reads <code>--eu-*</code> variables, so one theme recolours every component.</li>
        <li><b>Forms are forms.</b> Input components implement <code>ControlValueAccessor</code>: <code>ngModel</code> and reactive forms just work.</li>
        <li><b>Quiet by default.</b> Sound is off, post-processing degrades silently without WebGPU, reduced motion is respected.</li>
        <li><b>Accessible controls.</b> Real buttons, roles, keyboard navigation and focus handling are part of every interactive component.</li>
      </ul>
    </div>
    <app-pager />
  `,
})
export class IntroductionPageComponent {}
