import type { ApiRow, ComponentDoc } from '../types';

const r = (name: string, type: string, def: string, desc: string): ApiRow => ({ name, type, def, desc });

export const OVERLAY_DOCS: readonly ComponentDoc[] = [
  {
    slug: 'alert-dialog',
    description: 'A ready-made confirmation dialog with confirm and cancel actions.',
    symbols: ['EvaAlertDialogComponent'],
    preview: 'alert-dialog',
    keywords: 'confirm modal destructive delete',
    code: `@if (open()) {
  <eva-alert-dialog
    heading="Delete the save?"
    description="This cannot be undone."
    variant="emergency"
    confirmLabel="Delete"
    cancelLabel="Cancel"
    (confirmed)="remove()"
    (cancelled)="open.set(false)"
  />
}`,
    usage: `import { EvaAlertDialogComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaAlertDialogComponent],
  template: \`
    @if (open()) {
      <eva-alert-dialog heading="Sure?" (confirmed)="ok()" (cancelled)="open.set(false)" />
    }
  \`,
})
export class Example {
  readonly open = signal(false);
}`,
    api: [
      {
        title: 'eva-alert-dialog',
        rows: [
          r('heading', 'string', 'required', 'Title.'),
          r('description', 'string', "''", 'Explanation.'),
          r('variant', "'default' | 'emergency'", "'default'", 'Look.'),
          r('confirmLabel', 'string', "'OK'", 'Confirm button text.'),
          r('cancelLabel', 'string', "'Cancel'", 'Cancel button text.'),
          r('confirmed', 'output<void>', '—', 'Confirm pressed.'),
          r('cancelled', 'output<void>', '—', 'Cancel pressed.'),
        ],
      },
    ],
  },
  {
    slug: 'alert-flash',
    description: 'A full-screen alarm card in three looks. Also works inside a container.',
    symbols: ['EvaAlertFlashComponent'],
    preview: 'alert-flash',
    keywords: 'alarm warning marquee blink danger emergency flash',
    code: `<div style="position: relative; height: 240px">
  <eva-alert-flash variant="danger" [open]="open()" [contained]="true" align="center" tag="TEST" />
</div>`,
    usage: `import { EvaAlertFlashComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaAlertFlashComponent],
  template: \`
    <eva-alert-flash variant="emergency" [open]="open()" [duration]="4000" (done)="open.set(false)" />
  \`,
})
export class Example {
  readonly open = signal(true);
}`,
    examples: [
      { id: 'danger-with-a-tag', title: 'Danger with a tag', preview: 'alert-flash-danger', code: `<eva-alert-flash variant="danger" [contained]="true" tag="NERV" />` },
      { id: 'alert-slow-and-centred', title: 'Alert slow and centred', preview: 'alert-flash-slow', code: `<eva-alert-flash variant="alert" [contained]="true" align="center" [rate]="0.6" />` },
      { id: 'emergency-marquee', title: 'Emergency marquee', preview: 'alert-flash-marquee', code: `<eva-alert-flash variant="emergency" [contained]="true" word="EMERGENCY" [speed]="0.5" />` },
    ],
    api: [
      {
        title: 'eva-alert-flash',
        rows: [
          r('variant', "'emergency' | 'danger' | 'alert'", "'emergency'", 'Look of the card.'),
          r('open', 'boolean', 'true', 'Visible; a switch to true restarts the card.'),
          r('word', 'string | null', 'null', 'The big word; by default the variant name in capitals.'),
          r('jp', 'string | null', 'null', 'Japanese characters on the plates.'),
          r('tag', 'string | null', 'null', 'Small outlined tag (corners of "danger", plate of "alert").'),
          r('speed', 'number | null', 'null', 'Marquee speed, word lengths per second; 0 stands still.'),
          r('align', "'marquee' | 'center'", "'marquee'", '`marquee` repeats the word; `center` shows it once, centred.'),
          r('rate', 'number | null', 'null', 'Blinks per second, at most 3 (ALERT_FLASH_MAX_RATE).'),
          r('duration', 'number | null', 'null', 'Emit `done` after this many ms; null — until `open` becomes false.'),
          r('contained', 'boolean', 'false', 'Draw inside the parent block instead of the whole screen.'),
          r('done', 'output<void>', '—', 'Emitted by the timer or by Escape (full-screen mode only).'),
        ],
      },
    ],
  },
  {
    slug: 'dialog',
    description: 'A modal window with a heading, a body and an actions slot. Closes on Esc, backdrop and the ✕ button.',
    symbols: ['EvaDialogComponent'],
    preview: 'dialog',
    keywords: 'modal window popup fullscreen focus trap',
    code: `@if (open()) {
  <eva-dialog heading="Channel settings" width="32rem" (closed)="open.set(false)">
    <p>The dialog body.</p>
    <ng-container evaDialogActions>
      <button evaButton type="button" (click)="open.set(false)">Cancel</button>
      <button evaButton type="button" variant="primary">Save</button>
    </ng-container>
  </eva-dialog>
}`,
    usage: `import { EvaDialogComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaDialogComponent],
  template: \`
    @if (open()) {
      <eva-dialog heading="Title" (closed)="open.set(false)">Body</eva-dialog>
    }
  \`,
})
export class Example {
  readonly open = signal(false);
}`,
    api: [
      {
        title: 'eva-dialog',
        rows: [
          r('heading', 'string', "''", 'Title.'),
          r('variant', "'default' | 'emergency'", "'default'", 'Look.'),
          r('width', 'string | null', 'null', 'CSS width, e.g. `40rem`; by default from the theme.'),
          r('closeLabel', 'string', "'Close'", 'Accessible label of the ✕ button.'),
          r('fullscreen', 'boolean', 'false', 'Take almost the whole screen; the body stretches.'),
          r('trapFocus', 'boolean', 'true', 'Keep focus inside and restore it on close.'),
          r('closed', 'output<void>', '—', 'Esc, backdrop click or the ✕ button.'),
          r('[evaDialogActions]', 'content slot', '—', 'Buttons at the bottom.'),
        ],
      },
    ],
  },
  {
    slug: 'emergency-hex',
    description: 'A single alarm hexagon tile.',
    symbols: ['EvaEmergencyHexComponent'],
    preview: 'emergency-hex',
    keywords: 'hexagon warning tile alarm',
    code: `<eva-emergency-hex tone="red" word="ALERT" [size]="150" />
<eva-emergency-hex tone="amber" word="ALERT" [size]="150" />
<eva-emergency-hex tone="grey" word="ALERT" [size]="150" />`,
    usage: `import { EvaEmergencyHexComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaEmergencyHexComponent],
  template: \`<eva-emergency-hex word="ALERT" [size]="150" lit />\`,
})
export class Example {}`,
    examples: [
      { id: 'default', title: 'Default', preview: 'emergency-hex', code: `<eva-emergency-hex word="ALERT" [size]="150" />` },
      { id: 'custom-word-size-tone', title: 'Custom word, size, tone', preview: 'emergency-hex-custom', code: `<eva-emergency-hex word="HAZARD" [size]="220" tone="amber" />` },
      { id: 'lit-without-grain', title: 'Lit, without grain', preview: 'emergency-hex-lit', code: `<eva-emergency-hex word="ALERT" [size]="150" lit [grain]="false" />` },
    ],
    api: [
      {
        title: 'eva-emergency-hex',
        rows: [
          r('word', 'string', "'EMERGENCY'", 'Word in the middle; also the accessible name.'),
          r('size', 'number', '200', 'Width in px; the height follows (√3/2 of the width).'),
          r('tone', "'red' | 'amber' | 'grey'", "'red'", 'Tone.'),
          r('lit', 'boolean', 'false', 'Fill the whole tile (Modern, Mono) instead of an outline.'),
          r('ignite', 'boolean', 'false', 'Flash once on appearance.'),
          r('grain', 'boolean | number', 'true', 'Film grain: true, false or an amount from 0 to 1.'),
          r('decorative', 'boolean', 'false', 'Hide from assistive technology (for tiles in a wall).'),
        ],
      },
    ],
  },
  {
    slug: 'emergency',
    description: 'A full-screen wall of hexagons with a dock. Controlled from outside; Escape or ACKNOWLEDGE closes it.',
    symbols: ['EvaEmergencyComponent'],
    preview: 'emergency',
    keywords: 'alarm wall hexagons acknowledge incident',
    code: `<eva-emergency
  [open]="open()" (openChange)="open.set($event)" (acknowledged)="onAck()"
  label="EMERGENCY" message="Synchronization lost on three channels." code="E-204"
  from="center"
/>`,
    usage: `import { EvaEmergencyComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaEmergencyComponent],
  template: \`<eva-emergency [open]="open()" (openChange)="open.set($event)" message="Fault" />\`,
})
export class Example {
  readonly open = signal(false);
}`,
    examples: [
      { id: 'trigger-button', title: 'Trigger button', preview: 'emergency', code: `<button evaButton (click)="open.set(true)">Trigger</button>\n<eva-emergency [open]="open()" (openChange)="open.set($event)" />` },
      { id: 'custom-label-message-code', title: 'Custom label, message, code', preview: 'emergency-custom', code: `<eva-emergency label="CONTAINMENT" message="Core breach in sector 7." code="K4-ALM-0712" from="left" pulse="breathe" />` },
    ],
    api: [
      {
        title: 'eva-emergency',
        rows: [
          r('open', 'boolean', 'false', 'Whether the alarm is shown.'),
          r('openChange', 'output<boolean>', '—', 'Request to open or close (Escape, ACKNOWLEDGE).'),
          r('acknowledged', 'output<void>', '—', 'ACKNOWLEDGE pressed, before closing.'),
          r('label', 'string', "'EMERGENCY'", 'Word on every tile and the dialog name.'),
          r('message', 'string', "''", 'Short operator message in the dock.'),
          r('code', 'string', "''", 'Incident code in the dock.'),
          r('dismissible', 'boolean', 'true', 'Allow Escape and show ACKNOWLEDGE; otherwise only the parent closes it.'),
          r('seed', 'number', '1995', 'Order in which tiles flash.'),
          r('from', "'scatter' | 'right' | 'left' | 'center'", "'scatter'", 'How the wall fills.'),
          r('igniteMs', 'number', '2800', 'Duration of the fill, ms.'),
          r('pulse', "'strobe' | 'steady' | 'breathe' | 'blink'", "'strobe'", 'What the full wall does.'),
          r('sound', 'boolean', 'true', 'Play the alarm on open (if sound is enabled in EvaSfxService).'),
        ],
      },
    ],
  },
  {
    slug: 'popover',
    description: 'A panel anchored to an element. Closes on Esc and outside click.',
    symbols: ['EvaPopoverDirective', 'EvaPopoverPanelComponent'],
    preview: 'popover',
    keywords: 'floating panel anchor overlay detail',
    code: `<button evaButton [evaPopover]="pop">Open popover</button>
<ng-template #pop>
  <p class="eu-pop-title">Channel L3</p>
  <p class="eu-pop-desc">Offset +21° from the reference phase.</p>
</ng-template>`,
    usage: `import { EvaPopoverDirective } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaPopoverDirective],
  template: \`
    <button [evaPopover]="pop">Details</button>
    <ng-template #pop>…</ng-template>
  \`,
})
export class Example {}`,
    api: [
      {
        title: '[evaPopover]',
        rows: [
          r('evaPopover', 'TemplateRef<unknown>', 'required', 'Template shown in the panel.'),
          r('position', "'above' | 'below'", "'below'", 'Where the panel opens.'),
          r('open() / close()', 'methods', '—', 'Open or close from code.'),
        ],
      },
    ],
  },
  {
    slug: 'toast',
    description: 'Short notifications. Call the service; one outlet at the app root displays them.',
    symbols: ['EvaToastService', 'EvaToastOutletComponent'],
    preview: 'toast',
    keywords: 'notification snackbar message service',
    code: `private readonly toasts = inject(EvaToastService);

this.toasts.show('Done', { variant: 'mint' });
this.toasts.show('Fault', { variant: 'emergency', durationMs: 0 });`,
    usage: `// once, at the app root
<eva-toast-outlet />

// anywhere
import { EvaToastService } from '@isawreirecently/eva-ui';

private readonly toasts = inject(EvaToastService);
this.toasts.show('Saved');`,
    api: [
      {
        title: 'EvaToastService',
        rows: [
          r('show(message, options?)', '(string, EvaToastOptions) => number', '—', 'Shows a toast and returns its id.'),
          r('dismiss(id)', '(number) => void', '—', 'Closes a toast.'),
          r('toasts', 'Signal<readonly EvaToast[]>', '—', 'Current toasts, newest first.'),
          r('options.variant', "'default' | 'mint' | 'emergency'", "'default'", 'Look.'),
          r('options.durationMs', 'number', '3000', 'Lifetime in ms; 0 — never closes by itself.'),
          r('options.label', 'string', 'by variant', 'Short label on the left.'),
        ],
      },
      { title: 'eva-toast-outlet', rows: [r('closeLabel', 'string', "'Close'", 'Accessible label of the close button.')] },
    ],
  },
  {
    slug: 'tooltip',
    description: 'A short hint shown on hover and focus.',
    symbols: ['EvaTooltipDirective', 'EvaTooltipPanelComponent'],
    preview: 'tooltip',
    keywords: 'hint title hover help',
    code: `<button evaButton evaTooltip="Tooltip above">Above</button>
<button evaButton evaTooltip="Tooltip below" position="below">Below</button>`,
    usage: `import { EvaTooltipDirective } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaTooltipDirective],
  template: \`<button evaTooltip="Hint">?</button>\`,
})
export class Example {}`,
    api: [
      {
        title: '[evaTooltip]',
        rows: [
          r('evaTooltip', 'string', 'required', 'Hint text.'),
          r('position', "'above' | 'below'", "'above'", 'Where the hint appears.'),
        ],
      },
    ],
  },
];
