import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CodeBlockComponent } from '../../shared/code-block.component';
import { PageTitleComponent } from '../../shared/page-title.component';
import { InstallSnippetComponent } from '../../shared/snippet.component';
import { PagerComponent } from '../../site/pager.component';

/** Docs → Installation. */
@Component({
  selector: 'app-installation-page',
  imports: [CodeBlockComponent, InstallSnippetComponent, PageTitleComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-title title="Installation" description="Add the package, include the stylesheet once, wrap the app in eva-shell." />
    <div class="prose">
      <h2 id="quick-start">Quick start</h2>
      <p>Angular 22 or newer is required, together with <code>@angular/cdk</code> (used for overlays).</p>
      <app-install-snippet packages="@isawreirecently/eva-ui @angular/cdk" />
      <p>The 3D mode of the Topographic Map needs <code>three</code>. It is an optional peer dependency and is loaded lazily:</p>
      <app-install-snippet packages="three" />

      <h2 id="styles">Styles and fonts</h2>
      <p>
        One stylesheet carries the fonts, base rules, all three themes and the styles of every component. Add it to
        <code>angular.json</code> or import it from your global stylesheet.
      </p>
      <app-code-block [code]="stylesCode" />

      <h2 id="shell">EvaShell</h2>
      <p>
        <code>eva-shell</code> is the root container. It sets <code>data-theme</code> and the <code>--eu-*</code> variables for
        everything inside. With <code>contents</code> it does not take over the screen — it only hands out tokens, which is
        convenient when you migrate an existing layout. Put one <code>eva-toast-outlet</code> next to it to show toasts.
      </p>
      <app-code-block [code]="shellCode" />

      <h2 id="theme-provider">Theme provider</h2>
      <p>
        <code>provideEvaTheme</code> picks the default theme and registers presets that can be restored from
        <code>localStorage</code>. Without it the library uses the <code>original</code> theme.
      </p>
      <app-code-block [code]="providerCode" />

      <h2 id="post-processing">Post-processing</h2>
      <p>
        The Modern and Mono themes can add bloom, vignette and film grain through WebGPU. The layer is already part of
        <code>eva-shell</code>; pass <code>[post]="false"</code> to remove it. Without WebGPU it turns itself off silently.
        The <code>P</code> key toggles it, and <code>?post=0</code> in the URL disables it for a session. The choice is kept in
        <code>localStorage['eva-ui:post']</code>.
      </p>

      <h2 id="first-component">First component</h2>
      <app-code-block [code]="firstCode" />
    </div>
    <app-pager />
  `,
})
export class InstallationPageComponent {
  protected readonly stylesCode = `// angular.json -> projects.<app>.architect.build.options.styles
"styles": ["node_modules/@isawreirecently/eva-ui/styles/eva-ui.css"]

/* or from a global stylesheet */
@import '@isawreirecently/eva-ui/styles/eva-ui.css';`;

  protected readonly shellCode = `import { Component } from '@angular/core';
import { EvaShellComponent, EvaToastOutletComponent } from '@isawreirecently/eva-ui';

@Component({
  selector: 'app-root',
  imports: [EvaShellComponent, EvaToastOutletComponent],
  template: \`
    <eva-shell contents>
      <router-outlet />
      <eva-toast-outlet />
    </eva-shell>
  \`,
})
export class AppComponent {}`;

  protected readonly providerCode = `import { bootstrapApplication } from '@angular/platform-browser';
import { EVA_PRESET_CRIMSON, provideEvaTheme } from '@isawreirecently/eva-ui';

bootstrapApplication(AppComponent, {
  providers: [provideEvaTheme({ default: EVA_PRESET_CRIMSON, presets: [EVA_PRESET_CRIMSON] })],
});`;

  protected readonly firstCode = `import { Component } from '@angular/core';
import { EvaButtonDirective } from '@isawreirecently/eva-ui';

@Component({
  selector: 'app-demo',
  imports: [EvaButtonDirective],
  template: \`<button evaButton variant="primary" type="button">Engage</button>\`,
})
export class DemoComponent {}`;
}
