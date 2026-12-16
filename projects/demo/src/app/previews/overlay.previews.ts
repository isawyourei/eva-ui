import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  EvaAlertDialogComponent,
  EvaAlertFlashComponent,
  EvaButtonDirective,
  EvaDialogComponent,
  EvaEmergencyComponent,
  EvaEmergencyHexComponent,
  EvaPopoverDirective,
  EvaToastService,
  EvaTooltipDirective,
  type AlertFlashVariant,
  type EvaEmergencyHexTone,
  type EvaToastVariant,
} from '@isawreirecently/eva-ui';

const OUT = `.out { margin: 0; font: 400 12px/1.5 var(--eva-mono), monospace; color: var(--eu-muted); } .out b { color: var(--eu-ink); font-weight: 400; }`;
const ROW = `.row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }`;

@Component({
  selector: 'pv-dialog',
  imports: [EvaButtonDirective, EvaDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <button evaButton type="button" (click)="open.set(true)">Open dialog</button>
      <button evaButton type="button" variant="emergency" (click)="emg.set(true)">Emergency variant</button>
    </div>
    @if (open()) {
      <eva-dialog heading="Channel settings" width="32rem" (closed)="open.set(false)">
        <p class="out">The dialog body. Focus stays inside the window until it closes.</p>
        <ng-container evaDialogActions>
          <button evaButton type="button" (click)="open.set(false)">Cancel</button>
          <button evaButton type="button" variant="primary" (click)="open.set(false)">Save</button>
        </ng-container>
      </eva-dialog>
    }
    @if (emg()) {
      <eva-dialog heading="Critical fault" variant="emergency" width="30rem" (closed)="emg.set(false)">
        <p class="out">The emergency variant with a hazard stripe.</p>
        <ng-container evaDialogActions>
          <button evaButton type="button" variant="emergency" (click)="emg.set(false)">Understood</button>
        </ng-container>
      </eva-dialog>
    }
  `,
  styles: ROW + OUT,
})
export class PvDialogComponent {
  protected readonly open = signal(false);
  protected readonly emg = signal(false);
}

@Component({
  selector: 'pv-alert-dialog',
  imports: [EvaAlertDialogComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <button evaButton type="button" variant="emergency" (click)="open.set(true)">Delete the save</button>
      <span class="out">Last answer: <b>{{ answer() }}</b></span>
    </div>
    @if (open()) {
      <eva-alert-dialog
        heading="Delete the save?"
        description="This cannot be undone."
        variant="emergency"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        (confirmed)="answer.set('deleted'); open.set(false)"
        (cancelled)="answer.set('cancelled'); open.set(false)"
      />
    }
  `,
  styles: ROW + OUT,
})
export class PvAlertDialogComponent {
  protected readonly open = signal(false);
  protected readonly answer = signal('—');
}

@Component({
  selector: 'pv-alert-flash',
  imports: [EvaAlertFlashComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <div class="row">
        @for (v of variants; track v) {
          <button evaButton type="button" [variant]="variant() === v ? 'primary' : 'secondary'" (click)="variant.set(v)">{{ v }}</button>
        }
        <button evaButton type="button" (click)="show.set(!show())">{{ show() ? 'Hide' : 'Show' }}</button>
      </div>
      <div class="stage"><eva-alert-flash [variant]="variant()" [open]="show()" [contained]="true" align="center" tag="TEST" /></div>
    </div>
  `,
  styles: `${ROW} .col { display: flex; flex-direction: column; gap: 14px; } .stage { position: relative; height: 240px; overflow: hidden; border: 1.5px solid var(--eu-border-soft); background: var(--eu-bg); }`,
})
export class PvAlertFlashComponent {
  protected readonly variants: readonly AlertFlashVariant[] = ['emergency', 'danger', 'alert'];
  protected readonly variant = signal<AlertFlashVariant>('danger');
  protected readonly show = signal(true);
}

@Component({
  selector: 'pv-alert-flash-danger',
  imports: [EvaAlertFlashComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="stage"><eva-alert-flash variant="danger" [contained]="true" tag="NERV" /></div>`,
  styles: `.stage { position: relative; height: 240px; overflow: hidden; border: 1.5px solid var(--eu-border-soft); background: var(--eu-bg); }`,
})
export class PvAlertFlashDangerComponent {}

@Component({
  selector: 'pv-alert-flash-slow',
  imports: [EvaAlertFlashComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="stage"><eva-alert-flash variant="alert" [contained]="true" align="center" [rate]="0.6" /></div>`,
  styles: `.stage { position: relative; height: 240px; overflow: hidden; border: 1.5px solid var(--eu-border-soft); background: var(--eu-bg); }`,
})
export class PvAlertFlashSlowComponent {}

@Component({
  selector: 'pv-alert-flash-marquee',
  imports: [EvaAlertFlashComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="stage"><eva-alert-flash variant="emergency" [contained]="true" word="EMERGENCY" [speed]="0.5" /></div>`,
  styles: `.stage { position: relative; height: 240px; overflow: hidden; border: 1.5px solid var(--eu-border-soft); background: var(--eu-bg); }`,
})
export class PvAlertFlashMarqueeComponent {}

@Component({
  selector: 'pv-emergency-hex',
  imports: [EvaEmergencyHexComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      @for (t of tones; track t) {
        <eva-emergency-hex [tone]="t" [size]="150" word="ALERT" />
      }
    </div>
  `,
  styles: ROW,
})
export class PvEmergencyHexComponent {
  protected readonly tones: readonly EvaEmergencyHexTone[] = ['red', 'amber', 'grey'];
}

@Component({
  selector: 'pv-emergency-hex-custom',
  imports: [EvaEmergencyHexComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <eva-emergency-hex word="HAZARD" [size]="220" tone="amber" />
      <eva-emergency-hex word="IDLE" [size]="120" tone="grey" />
    </div>
  `,
  styles: ROW,
})
export class PvEmergencyHexCustomComponent {}

@Component({
  selector: 'pv-emergency-hex-lit',
  imports: [EvaEmergencyHexComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <eva-emergency-hex word="ALERT" [size]="150" lit [grain]="false" />
      <eva-emergency-hex word="ALERT" [size]="150" tone="amber" lit [grain]="false" />
    </div>
  `,
  styles: ROW,
})
export class PvEmergencyHexLitComponent {}

@Component({
  selector: 'pv-emergency',
  imports: [EvaEmergencyComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button evaButton type="button" variant="emergency" (click)="open.set(true)">Trigger emergency</button>
    <eva-emergency
      [open]="open()"
      (openChange)="open.set($event)"
      label="EMERGENCY"
      message="Synchronization lost on three channels."
      code="E-204"
      from="center"
    />
  `,
})
export class PvEmergencyComponent {
  protected readonly open = signal(false);
}

@Component({
  selector: 'pv-emergency-custom',
  imports: [EvaEmergencyComponent, EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button evaButton type="button" variant="emergency" (click)="open.set(true)">Custom label and code</button>
    <eva-emergency
      [open]="open()"
      (openChange)="open.set($event)"
      label="CONTAINMENT"
      message="Core breach in sector 7."
      code="K4-ALM-0712"
      from="left"
      pulse="breathe"
    />
  `,
})
export class PvEmergencyCustomComponent {
  protected readonly open = signal(false);
}

@Component({
  selector: 'pv-popover',
  imports: [EvaButtonDirective, EvaPopoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button evaButton type="button" [evaPopover]="pop">Open popover</button>
    <ng-template #pop>
      <p class="eu-pop-title">Channel L3</p>
      <p class="eu-pop-desc">Offset +21° from the reference phase.</p>
    </ng-template>
  `,
})
export class PvPopoverComponent {}

@Component({
  selector: 'pv-toast',
  imports: [EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      @for (v of variants; track v) {
        <button evaButton type="button" (click)="show(v)">{{ v }}</button>
      }
    </div>
  `,
  styles: ROW,
})
export class PvToastComponent {
  private readonly toasts = inject(EvaToastService);
  protected readonly variants: readonly EvaToastVariant[] = ['default', 'mint', 'emergency'];

  protected show(v: EvaToastVariant): void {
    this.toasts.show(`A "${v}" notification`, { variant: v });
  }
}

@Component({
  selector: 'pv-tooltip',
  imports: [EvaButtonDirective, EvaTooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <button evaButton type="button" evaTooltip="Tooltip above">Above</button>
      <button evaButton type="button" evaTooltip="Tooltip below" position="below">Below</button>
    </div>
  `,
  styles: ROW,
})
export class PvTooltipComponent {}
