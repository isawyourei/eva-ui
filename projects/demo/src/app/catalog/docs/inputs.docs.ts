import type { ApiRow, ComponentDoc } from '../types';

const r = (name: string, type: string, def: string, desc: string): ApiRow => ({ name, type, def, desc });

const CVA_NOTE = 'Works with ngModel and reactive forms (ControlValueAccessor).';

export const INPUTS_DOCS: readonly ComponentDoc[] = [
  {
    slug: 'button',
    description: 'A framed action button in five variants. A directive: it styles a native button or link.',
    symbols: ['EvaButtonDirective'],
    preview: 'button',
    keywords: 'action click variant primary emergency monolith nominal',
    code: `<button evaButton type="button" variant="primary">Engage</button>
<button evaButton type="button">Standby</button>
<button evaButton type="button" variant="nominal">Nominal</button>
<button evaButton type="button" variant="emergency">Abort</button>
<button evaButton type="button" variant="monolith">Monolith</button>`,
    usage: `import { EvaButtonDirective } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaButtonDirective],
  template: \`<button evaButton type="button" variant="primary" (click)="save()">Save</button>\`,
})
export class Example {}`,
    examples: [
      {
        id: 'button-variants',
        title: 'Button variants',
        description: 'The same directive on a button and on a link.',
        preview: 'button-variants',
        code: `<button evaButton type="button" variant="primary">primary</button>
<a evaButton href="#/components/button" variant="primary">link</a>`,
      },
    ],
    api: [
      {
        title: 'button[evaButton], a[evaButton]',
        rows: [r('variant', "'primary' | 'secondary' | 'nominal' | 'emergency' | 'monolith'", "'secondary'", 'Visual variant.')],
      },
    ],
  },
  {
    slug: 'checkbox',
    description: 'A square checkbox with the label as its content.',
    symbols: ['EvaCheckboxComponent'],
    preview: 'checkbox',
    keywords: 'check tick boolean form ngModel',
    code: `<eva-checkbox [(ngModel)]="agree">I accept the protocol</eva-checkbox>
<eva-checkbox [(ngModel)]="logging">Keep the flight log</eva-checkbox>`,
    usage: `import { FormsModule } from '@angular/forms';
import { EvaCheckboxComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [FormsModule, EvaCheckboxComponent],
  template: \`<eva-checkbox [(ngModel)]="agree">I accept</eva-checkbox>\`,
})
export class Example {
  readonly agree = signal(false);
}`,
    api: [
      {
        title: 'eva-checkbox',
        rows: [
          r('ngModel / formControl', 'boolean', 'false', `Checked state. ${CVA_NOTE}`),
          r('disabled', 'boolean', 'false', 'Set through the form control or [disabled] with ngModel.'),
          r('<ng-content>', '—', '—', 'The label.'),
        ],
      },
    ],
  },
  {
    slug: 'input',
    description: 'Text input and textarea. A directive on the native elements, so every attribute works as usual.',
    symbols: ['EvaInputDirective', 'EvaFieldComponent'],
    preview: 'input',
    keywords: 'text field textarea form label hint error password',
    code: `<eva-field label="Call sign" hint="Up to 24 characters">
  <input evaInput [(ngModel)]="callsign" placeholder="Pilot-01" />
</eva-field>

<eva-field label="Access code" error="The call sign needs at least 3 characters">
  <input evaInput type="password" />
</eva-field>

<textarea evaInput [(ngModel)]="note"></textarea>`,
    usage: `import { EvaFieldComponent, EvaInputDirective } from '@isawreirecently/eva-ui';

@Component({
  imports: [FormsModule, EvaFieldComponent, EvaInputDirective],
  template: \`
    <eva-field label="Name"><input evaInput [(ngModel)]="name" /></eva-field>
  \`,
})
export class Example {}`,
    api: [
      { title: 'input[evaInput], textarea[evaInput]', rows: [r('—', '—', '—', 'No inputs. Adds the EVA input styles; use the native attributes (placeholder, type, rows…).')] },
      {
        title: 'eva-field',
        rows: [
          r('label', 'string', "''", 'Caption above the control.'),
          r('hint', 'string', "''", 'Hint below the control.'),
          r('error', 'string', "''", 'Error message; replaces the hint when set.'),
        ],
      },
    ],
  },
  {
    slug: 'radio',
    description: 'A group of radio buttons holding a string value.',
    symbols: ['EvaRadioGroupComponent', 'EvaRadioComponent'],
    preview: 'radio',
    keywords: 'option choice group form',
    code: `<eva-radio-group [(ngModel)]="mode">
  <eva-radio value="auto">Automatic</eva-radio>
  <eva-radio value="manual">Manual</eva-radio>
  <eva-radio value="standby">Standby</eva-radio>
</eva-radio-group>`,
    usage: `import { EvaRadioComponent, EvaRadioGroupComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [FormsModule, EvaRadioGroupComponent, EvaRadioComponent],
  template: \`
    <eva-radio-group [(ngModel)]="mode">
      <eva-radio value="a">A</eva-radio>
      <eva-radio value="b">B</eva-radio>
    </eva-radio-group>
  \`,
})
export class Example {
  readonly mode = signal<string | null>('a');
}`,
    api: [
      { title: 'eva-radio-group', rows: [r('ngModel / formControl', 'string | null', 'null', `Selected value. ${CVA_NOTE}`)] },
      {
        title: 'eva-radio',
        rows: [
          r('value', 'string', 'required', 'Value the group receives when this option is chosen.'),
          r('<ng-content>', '—', '—', 'The label.'),
        ],
      },
    ],
  },
  {
    slug: 'segmented-control',
    description: 'A segmented switch: exactly one value from a set.',
    symbols: ['EvaSegmentedComponent', 'EvaSegment'],
    preview: 'segmented-control',
    keywords: 'segment switch tabs choice one of',
    code: `<eva-segmented [options]="segments" [(ngModel)]="view" ariaLabel="View" />`,
    usage: `import { EvaSegmentedComponent, type EvaSegment } from '@isawreirecently/eva-ui';

readonly segments: EvaSegment[] = [
  { value: 'map', label: 'Map' },
  { value: 'alarm', label: 'Alarm', tone: 'alert' },
];`,
    api: [
      {
        title: 'eva-segmented',
        rows: [
          r('options', 'readonly EvaSegment[]', 'required', 'Segments: { value, label, tone?: "default" | "mint" | "alert", disabled? }.'),
          r('ariaLabel', 'string', "''", 'Accessible name of the group.'),
          r('ngModel / formControl', 'string | null', 'null', `Selected value. ${CVA_NOTE}`),
        ],
      },
    ],
  },
  {
    slug: 'select',
    description: 'A dropdown list, plus a multi-select with search and tags.',
    symbols: ['EvaSelectComponent', 'EvaMultiSelectComponent', 'EvaOption'],
    preview: 'select',
    keywords: 'dropdown combobox multi search options',
    code: `<eva-select [options]="pilots" [(ngModel)]="pilot" placeholder="Pilot" clearLabel="— nobody —" />
<eva-multi-select [options]="pilots" [(ngModel)]="squad" placeholder="Squad" [max]="3" searchPlaceholder="Search" />`,
    usage: `import { EvaSelectComponent, type EvaOption } from '@isawreirecently/eva-ui';

readonly pilots: EvaOption[] = [
  { id: 'rei', label: 'Rei Ayanami' },
  { id: 'asuka', label: 'Asuka Langley' },
];`,
    api: [
      {
        title: 'eva-select',
        rows: [
          r('options', 'readonly EvaOption[]', 'required', 'Options: { id, label }.'),
          r('placeholder', 'string', "''", 'Text when nothing is selected.'),
          r('clearLabel', 'string | null', 'null', 'If set, adds an empty first option with this label (value null).'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
          r('ngModel / formControl', 'string | null', 'null', `Selected id. ${CVA_NOTE}`),
        ],
      },
      {
        title: 'eva-multi-select',
        rows: [
          r('options', 'readonly EvaOption[]', 'required', 'Options: { id, label }.'),
          r('placeholder', 'string', "''", 'Text when nothing is selected.'),
          r('max', 'number | null', 'null', 'Limit on the number of selected values.'),
          r('searchable', 'boolean', 'true', 'Show the search field in the panel.'),
          r('searchPlaceholder', 'string', "''", 'Placeholder of the search field.'),
          r('localFilter', 'boolean', 'true', 'Filter locally. Turn off if the server loads options on `search`.'),
          r('emptyLabel', 'string', "'—'", 'Text of an empty list.'),
          r('removeLabel', 'string', "'Remove'", 'Start of the remove-chip button label.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
          r('search', 'output<string>', '—', 'Emits the search text.'),
          r('ngModel / formControl', 'readonly string[]', '[]', `Selected ids. ${CVA_NOTE}`),
        ],
      },
    ],
  },
  {
    slug: 'slider',
    description: 'A slider with drag, touch and keyboard control.',
    symbols: ['EvaSliderComponent'],
    preview: 'slider',
    keywords: 'range number drag value',
    code: `<eva-slider ariaLabel="Gain" [min]="0" [max]="100" [step]="5" [(ngModel)]="gain" />`,
    usage: `import { EvaSliderComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [FormsModule, EvaSliderComponent],
  template: \`<eva-slider ariaLabel="Gain" [(ngModel)]="gain" />\`,
})
export class Example {
  readonly gain = signal(40);
}`,
    api: [
      {
        title: 'eva-slider',
        rows: [
          r('min', 'number', '0', 'Minimum.'),
          r('max', 'number', '100', 'Maximum.'),
          r('step', 'number', '1', 'Step; values snap to it.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
          r('ngModel / formControl', 'number', '0', `Value. Arrow keys, Home/End and PageUp/PageDown work. ${CVA_NOTE}`),
        ],
      },
    ],
  },
  {
    slug: 'switch',
    description: 'An on/off toggle. Needs an aria label when there is no visible caption.',
    symbols: ['EvaSwitchComponent'],
    preview: 'switch',
    keywords: 'toggle on off boolean power',
    code: `<eva-switch ariaLabel="Power" [(ngModel)]="power" />`,
    usage: `import { EvaSwitchComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [FormsModule, EvaSwitchComponent],
  template: \`<eva-switch ariaLabel="Power" [(ngModel)]="power" />\`,
})
export class Example {
  readonly power = signal(true);
}`,
    api: [
      {
        title: 'eva-switch',
        rows: [
          r('ariaLabel', 'string', "''", 'Accessible name when there is no visible label.'),
          r('ngModel / formControl', 'boolean', 'false', `State. ${CVA_NOTE}`),
        ],
      },
    ],
  },
  {
    slug: 'toggle-group',
    description: 'A group of pressable buttons. The value is an array of pressed items.',
    symbols: ['EvaToggleGroupComponent', 'EvaToggleOption'],
    preview: 'toggle-group',
    keywords: 'pressed buttons multiple layers',
    code: `<eva-toggle-group [options]="layers" multiple [(ngModel)]="active" ariaLabel="Layers" />`,
    usage: `import { EvaToggleGroupComponent, type EvaToggleOption } from '@isawreirecently/eva-ui';

readonly layers: EvaToggleOption[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'contours', label: 'Contours' },
];`,
    api: [
      {
        title: 'eva-toggle-group',
        rows: [
          r('options', 'readonly EvaToggleOption[]', 'required', 'Items: { value, label }.'),
          r('multiple', 'boolean', 'false', 'Allow several pressed items. Without it at most one.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
          r('ngModel / formControl', 'readonly string[]', '[]', `Pressed values. ${CVA_NOTE}`),
        ],
      },
    ],
  },
];
