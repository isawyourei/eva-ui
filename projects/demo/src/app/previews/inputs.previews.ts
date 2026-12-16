import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  EvaButtonDirective,
  EvaCheckboxComponent,
  EvaFieldComponent,
  EvaInputDirective,
  EvaMultiSelectComponent,
  EvaRadioComponent,
  EvaRadioGroupComponent,
  EvaSegmentedComponent,
  EvaSelectComponent,
  EvaSliderComponent,
  EvaSwitchComponent,
  EvaToggleGroupComponent,
  type EvaButtonVariant,
  type EvaOption,
  type EvaSegment,
  type EvaToggleOption,
} from '@isawyourei/eva-ui';

const PILOTS: readonly EvaOption[] = [
  { id: 'rei', label: 'Rei Ayanami' },
  { id: 'asuka', label: 'Asuka Langley' },
  { id: 'shinji', label: 'Shinji Ikari' },
  { id: 'mari', label: 'Mari Makinami' },
  { id: 'kaworu', label: 'Kaworu Nagisa' },
];

const OUT = `.out { font: 400 12px/1.4 var(--eva-mono), monospace; color: var(--eu-muted); } .out b { color: var(--eu-ink); font-weight: 400; }`;

@Component({
  selector: 'pv-button',
  imports: [EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <button evaButton type="button" variant="primary">Engage</button>
      <button evaButton type="button">Standby</button>
      <button evaButton type="button" variant="nominal">Nominal</button>
      <button evaButton type="button" variant="emergency">Abort</button>
      <button evaButton type="button" variant="monolith">Monolith</button>
      <button evaButton type="button" variant="primary" disabled>Disabled</button>
    </div>
  `,
  styles: `.row { display: flex; flex-wrap: wrap; gap: 12px; }`,
})
export class PvButtonComponent {}

@Component({
  selector: 'pv-button-variants',
  imports: [EvaButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      @for (v of variants; track v) {
        <div class="cell">
          <button evaButton type="button" [variant]="v">{{ v }}</button>
          <a evaButton href="#/components/button" [variant]="v">link</a>
        </div>
      }
    </div>
  `,
  styles: `.grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); } .cell { display: flex; gap: 10px; align-items: center; }`,
})
export class PvButtonVariantsComponent {
  protected readonly variants: readonly EvaButtonVariant[] = ['primary', 'secondary', 'nominal', 'emergency', 'monolith'];
}

@Component({
  selector: 'pv-checkbox',
  imports: [FormsModule, EvaCheckboxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-checkbox [(ngModel)]="agree">I accept the protocol</eva-checkbox>
      <eva-checkbox [(ngModel)]="logging">Keep the flight log</eva-checkbox>
      <eva-checkbox [ngModel]="false" [disabled]="true">Locked option</eva-checkbox>
      <span class="out">Accepted: <b>{{ agree() }}</b></span>
    </div>
  `,
  styles: `.col { display: flex; flex-direction: column; gap: 12px; } ${OUT}`,
})
export class PvCheckboxComponent {
  protected readonly agree = signal(true);
  protected readonly logging = signal(false);
}

@Component({
  selector: 'pv-input',
  imports: [FormsModule, EvaFieldComponent, EvaInputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <eva-field label="Call sign" hint="Up to 24 characters">
        <input evaInput [(ngModel)]="callsign" placeholder="Pilot-01" />
      </eva-field>
      <eva-field label="Access code" [error]="callsign().length < 3 ? 'The call sign needs at least 3 characters' : ''">
        <input evaInput type="password" placeholder="••••" />
      </eva-field>
      <eva-field label="Note">
        <textarea evaInput [(ngModel)]="note" placeholder="Free text…"></textarea>
      </eva-field>
    </div>
  `,
  styles: `.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); align-items: start; }`,
})
export class PvInputComponent {
  protected readonly callsign = signal('Rei');
  protected readonly note = signal('');
}

@Component({
  selector: 'pv-radio',
  imports: [FormsModule, EvaRadioComponent, EvaRadioGroupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-radio-group [(ngModel)]="mode">
      <eva-radio value="auto">Automatic</eva-radio>
      <eva-radio value="manual">Manual</eva-radio>
      <eva-radio value="standby">Standby</eva-radio>
    </eva-radio-group>
    <p class="out">Mode: <b>{{ mode() }}</b></p>
  `,
  styles: OUT,
})
export class PvRadioComponent {
  protected readonly mode = signal<string | null>('auto');
}

@Component({
  selector: 'pv-segmented',
  imports: [FormsModule, EvaSegmentedComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-segmented [options]="segments" [(ngModel)]="view" ariaLabel="View" />
    <p class="out">View: <b>{{ view() }}</b></p>
  `,
  styles: OUT,
})
export class PvSegmentedComponent {
  protected readonly view = signal<string | null>('map');
  protected readonly segments: readonly EvaSegment[] = [
    { value: 'map', label: 'Map' },
    { value: 'list', label: 'List' },
    { value: 'alarm', label: 'Alarm', tone: 'alert' },
    { value: 'off', label: 'Off', disabled: true },
  ];
}

@Component({
  selector: 'pv-select',
  imports: [FormsModule, EvaSelectComponent, EvaMultiSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <div class="col">
        <eva-select [options]="pilots" [(ngModel)]="pilot" placeholder="Pilot" clearLabel="— nobody —" />
        <span class="out">Selected: <b>{{ pilot() ?? '—' }}</b></span>
      </div>
      <div class="col">
        <eva-multi-select [options]="pilots" [(ngModel)]="squad" placeholder="Squad" [max]="3" searchPlaceholder="Search" />
        <span class="out">Squad: <b>{{ squad().join(', ') || '—' }}</b></span>
      </div>
    </div>
  `,
  styles: `.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); align-items: start; } .col { display: flex; flex-direction: column; gap: 10px; } ${OUT}`,
})
export class PvSelectComponent {
  protected readonly pilots = PILOTS;
  protected readonly pilot = signal<string | null>(null);
  protected readonly squad = signal<readonly string[]>([]);
}

@Component({
  selector: 'pv-slider',
  imports: [FormsModule, EvaSliderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-slider ariaLabel="Gain" [min]="0" [max]="100" [step]="5" [(ngModel)]="gain" />
      <span class="out">Gain: <b>{{ gain() }}</b></span>
    </div>
  `,
  styles: `.col { display: flex; flex-direction: column; gap: 12px; max-width: 420px; } ${OUT}`,
})
export class PvSliderComponent {
  protected readonly gain = signal(40);
}

@Component({
  selector: 'pv-switch',
  imports: [FormsModule, EvaSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <eva-switch ariaLabel="Power" [(ngModel)]="power" />
      <span class="out">Power: <b>{{ power() ? 'ON' : 'OFF' }}</b></span>
      <eva-switch ariaLabel="Locked" [ngModel]="true" [disabled]="true" />
    </div>
  `,
  styles: `.row { display: flex; align-items: center; gap: 14px; } ${OUT}`,
})
export class PvSwitchComponent {
  protected readonly power = signal(true);
}

@Component({
  selector: 'pv-toggle-group',
  imports: [FormsModule, EvaToggleGroupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-toggle-group [options]="layers" multiple [(ngModel)]="active" ariaLabel="Layers" />
    <p class="out">Layers: <b>{{ active().join(', ') || '—' }}</b></p>
  `,
  styles: OUT,
})
export class PvToggleGroupComponent {
  protected readonly active = signal<readonly string[]>(['grid']);
  protected readonly layers: readonly EvaToggleOption[] = [
    { value: 'grid', label: 'Grid' },
    { value: 'contours', label: 'Contours' },
    { value: 'markers', label: 'Markers' },
  ];
}
