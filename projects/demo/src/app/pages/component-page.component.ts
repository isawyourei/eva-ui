import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DOCS } from '../catalog';
import { COMPONENT_INDEX, SYNC_BLOCK } from '../catalog/component-index';
import type { ApiGroup, ComponentDoc } from '../catalog/types';
import { CodeBlockComponent } from '../shared/code-block.component';
import { InstallSnippetComponent } from '../shared/snippet.component';
import { PageTitleComponent } from '../shared/page-title.component';
import { PreviewHostComponent } from '../shared/preview-host.component';
import { PagerComponent } from '../site/pager.component';

/** Универсальная страница компонента: Preview / Code, Installation, Usage, Examples, API Reference. */
@Component({
  selector: 'app-component-page',
  imports: [CodeBlockComponent, InstallSnippetComponent, PageTitleComponent, PreviewHostComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (entry(); as e) {
      <app-page-title [num]="e.num" [title]="e.name" [jp]="e.jp" [description]="doc()?.description ?? ''" />
      @if (doc(); as d) {
        <section class="cp-demo" aria-label="Demo">
          <div class="cp-bar">
            <div class="cp-tabs" role="tablist">
              <button type="button" role="tab" class="cp-tab" [attr.aria-selected]="view() === 'preview'" (click)="view.set('preview')">Preview</button>
              <button type="button" role="tab" class="cp-tab" [attr.aria-selected]="view() === 'code'" (click)="view.set('code')">Code</button>
            </div>
          </div>
          @if (view() === 'preview') {
            <div class="cp-stage"><app-preview-host [name]="d.preview" /></div>
          } @else {
            <app-code-block [code]="d.code" />
          }
        </section>

        <h2 class="cp-h2" id="installation">Installation</h2>
        <app-install-snippet />
        <p class="cp-note">
          Add the shared styles once (<code>@isawreirecently/eva-ui/styles/eva-ui.css</code>) and wrap the app in
          <code>eva-shell</code> — see <a href="#/docs/installation">Installation</a>. Then import:
          <code>{{ d.symbols.join(', ') }}</code>.
        </p>

        <h2 class="cp-h2" id="usage">Usage</h2>
        <app-code-block [code]="d.usage" />

        @if (d.examples?.length) {
          <h2 class="cp-h2" id="examples">Examples</h2>
          @for (ex of d.examples; track ex.id) {
            <h3 class="cp-h3" [id]="'example-' + ex.id">{{ ex.title }}</h3>
            @if (ex.description) {
              <p class="cp-note">{{ ex.description }}</p>
            }
            <div class="cp-stage"><app-preview-host [name]="ex.preview" /></div>
            <app-code-block [code]="ex.code" />
          }
        }

        <h2 class="cp-h2" id="api-reference">API Reference</h2>
        @for (g of d.api; track g.title) {
          <h3 class="cp-h3 cp-api-title" [id]="'api-' + slugOf(g)" [attr.data-toc]="g.title">{{ g.title }}</h3>
          <div class="cp-table-wrap">
            <table class="cp-table">
              <thead>
                <tr><th>Prop</th><th>Type</th><th>Default</th><th>Description</th></tr>
              </thead>
              <tbody>
                @for (r of g.rows; track r.name) {
                  <tr>
                    <td class="cp-mono cp-name">{{ r.name }}</td>
                    <td class="cp-mono">{{ r.type }}</td>
                    <td class="cp-mono">{{ r.def }}</td>
                    <td>{{ r.desc }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else {
        <p class="cp-note">The documentation for this component is being ported.</p>
      }
      <app-pager />
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .cp-demo { margin-bottom: 36px; }
    .cp-bar { display: flex; justify-content: space-between; align-items: end; }
    .cp-tabs { display: flex; gap: 2px; }
    .cp-tab { padding: 8px 16px; font: 700 12px/1 var(--eva-mono), monospace; letter-spacing: 0.14em; text-transform: uppercase; color: var(--eu-muted); background: var(--eu-surface); border: 1.5px solid var(--eu-border-soft); border-bottom: 0; cursor: pointer; }
    .cp-tab[aria-selected='true'] { color: var(--eu-accent); background: var(--eu-bg); border-color: var(--eu-border); }
    .cp-stage { min-width: 0; padding: 24px; margin-bottom: 14px; border: 1.5px solid var(--eu-border-soft); background: var(--eu-surface); }
    .cp-demo > .cp-stage { margin-bottom: 0; min-height: 160px; border-color: var(--eu-border); }
    .cp-h2 { margin: 44px 0 14px; padding-top: 4px; font: 700 26px/1.1 var(--eva-telop), sans-serif; letter-spacing: 0.08em; text-transform: uppercase; color: var(--eu-ink); scroll-margin-top: 76px; }
    .cp-h3 { margin: 26px 0 10px; font: 700 18px/1.2 var(--eva-telop), sans-serif; letter-spacing: 0.08em; text-transform: uppercase; color: var(--eu-accent); scroll-margin-top: 76px; }
    .cp-api-title { text-transform: none; font-family: var(--eva-mono), monospace; font-size: 14px; letter-spacing: 0.02em; }
    .cp-note { margin: 12px 0; max-width: 78ch; font: 400 13px/1.6 var(--eva-mono), monospace; color: var(--eu-muted); }
    .cp-note code { color: var(--eu-accent); }
    .cp-note a { color: var(--eu-accent); }
    .cp-table-wrap { overflow-x: auto; border: 1.5px solid var(--eu-border-soft); }
    .cp-table { width: 100%; border-collapse: collapse; font: 400 12.5px/1.5 var(--eva-mono), monospace; }
    .cp-table th { text-align: left; padding: 8px 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; font-size: 11px; color: var(--eu-muted); background: var(--eu-surface); border-bottom: 1.5px solid var(--eu-border-soft); }
    .cp-table td { padding: 8px 12px; vertical-align: top; color: var(--eu-ink); border-bottom: 1px solid var(--eu-border-soft); }
    .cp-table tr:last-child td { border-bottom: 0; }
    .cp-mono { white-space: pre-wrap; }
    .cp-name { color: var(--eu-accent); white-space: nowrap; }
  `,
})
export class ComponentPageComponent {
  /** Slug компонента из маршрута. */
  readonly slug = input.required<string>();

  protected readonly view = signal<'preview' | 'code'>('preview');
  protected readonly entry = computed(() => COMPONENT_INDEX.find((c) => c.slug === this.slug()) ?? (this.slug() === SYNC_BLOCK.slug ? SYNC_BLOCK : null));
  protected readonly doc = computed<ComponentDoc | null>(() => DOCS[this.slug()] ?? null);

  protected slugOf(g: ApiGroup): string {
    return g.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
}
