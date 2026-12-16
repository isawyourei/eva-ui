import type { ApiRow, ComponentDoc } from '../types';

const r = (name: string, type: string, def: string, desc: string): ApiRow => ({ name, type, def, desc });

export const DISPLAY_DOCS: readonly ComponentDoc[] = [
  {
    slug: 'accordion',
    description: 'Collapsible sections with a numbered header. Open items are a two-way array.',
    symbols: ['EvaAccordionComponent', 'EvaAccordionItemComponent'],
    preview: 'accordion',
    keywords: 'expand collapse sections faq panel',
    code: `<eva-accordion [(value)]="opened" multiple>
  <eva-accordion-item value="launch" heading="Launch protocol" num="01" jp="起動">…</eva-accordion-item>
  <eva-accordion-item value="sync" heading="Synchronization" num="02" jp="同期">…</eva-accordion-item>
  <eva-accordion-item value="cooling" heading="Cooling" num="03" jp="冷却">…</eva-accordion-item>
</eva-accordion>`,
    usage: `import { EvaAccordionComponent, EvaAccordionItemComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaAccordionComponent, EvaAccordionItemComponent],
  template: \`
    <eva-accordion [(value)]="opened">
      <eva-accordion-item value="a" heading="First" num="01">…</eva-accordion-item>
    </eva-accordion>
  \`,
})
export class Example {
  readonly opened = signal<readonly string[]>(['a']);
}`,
    api: [
      {
        title: 'eva-accordion',
        rows: [
          r('value', 'readonly string[]', '[]', 'Values of the open items (two-way: [(value)]).'),
          r('multiple', 'boolean', 'false', 'Allow several open panels at once.'),
        ],
      },
      {
        title: 'eva-accordion-item',
        rows: [
          r('value', 'string', 'required', 'Unique value of the item.'),
          r('heading', 'string', 'required', 'Title.'),
          r('num', 'string', "''", 'Number shown before the title.'),
          r('jp', 'string', "''", 'Japanese caption.'),
          r('disabled', 'boolean', 'false', 'Block opening.'),
        ],
      },
    ],
  },
  {
    slug: 'alert',
    description: 'A message block with a coloured rail. Three severities.',
    symbols: ['EvaAlertComponent'],
    preview: 'alert',
    keywords: 'message notice banner warning error info',
    code: `<eva-alert variant="nominal" heading="All systems nominal" label="正常">Synchronization is stable.</eva-alert>
<eva-alert variant="warning" heading="Attention" label="警告">Offset has passed half of the tolerance.</eva-alert>
<eva-alert variant="emergency" heading="Emergency" label="非常">Synchronization lost on three channels.</eva-alert>`,
    usage: `import { EvaAlertComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaAlertComponent],
  template: \`<eva-alert variant="warning" heading="Attention">Text</eva-alert>\`,
})
export class Example {}`,
    examples: [
      {
        id: 'nominal-emergency',
        title: 'Nominal, Emergency',
        preview: 'alert',
        code: `<eva-alert variant="nominal" heading="All systems nominal">…</eva-alert>
<eva-alert variant="emergency" heading="Emergency">…</eva-alert>`,
      },
    ],
    api: [
      {
        title: 'eva-alert',
        rows: [
          r('variant', "'nominal' | 'warning' | 'emergency'", "'warning'", 'Colour and rail.'),
          r('heading', 'string', "''", 'Title.'),
          r('label', 'string', "''", 'Short caption above the title (Japanese in the original).'),
          r('<ng-content>', '—', '—', 'The message text.'),
        ],
      },
    ],
  },
  {
    slug: 'badge',
    description: 'A small status label.',
    symbols: ['EvaBadgeComponent'],
    preview: 'badge',
    keywords: 'label tag status chip pill',
    code: `<eva-badge>accent</eva-badge>
<eva-badge variant="blue">blue</eva-badge>
<eva-badge variant="mint">mint</eva-badge>
<eva-badge variant="emergency">emergency</eva-badge>
<eva-badge variant="red-plate">red-plate</eva-badge>
<eva-badge variant="monolith">monolith</eva-badge>`,
    usage: `import { EvaBadgeComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaBadgeComponent],
  template: \`<eva-badge variant="mint">LOCK</eva-badge>\`,
})
export class Example {}`,
    examples: [
      { id: 'status-variants', title: 'Status variants', preview: 'badge', code: `<eva-badge variant="mint">LOCK</eva-badge>\n<eva-badge variant="emergency">OUT</eva-badge>` },
    ],
    api: [
      {
        title: 'eva-badge',
        rows: [
          r('variant', "'accent' | 'blue' | 'mint' | 'emergency' | 'red-plate' | 'monolith'", "'accent'", 'Look. `accent` follows the theme accent.'),
          r('<ng-content>', '—', '—', 'The label.'),
        ],
      },
    ],
  },
  {
    slug: 'card',
    description: 'A card in three archetypes of the original — episode, monolith, chamber — plus a plain panel with an optional heading.',
    symbols: ['EvaCardComponent'],
    preview: 'card',
    keywords: 'panel container box dashboard episode monolith chamber vote magi',
    code: `<eva-card variant="episode" kicker="第 3 話" kanji="使徒 襲来" subtitle="ANGEL ATTACK" />
<eva-card variant="monolith" top="SOUND ONLY" number="01" label="MONOLITH" />
<eva-card variant="chamber" code="MAGI-01" name="MELCHIOR" verdict="APPROVED" vote="approved" />`,
    usage: `import { EvaCardComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaCardComponent],
  template: \`<eva-card variant="chamber" name="CASPER" vote="rejected" />\`,
})
export class Example {}`,
    examples: [
      {
        id: 'chamber-votes',
        title: 'Chamber votes',
        description: '`vote` sets the colour of the chamber plate.',
        preview: 'card-chamber',
        code: `<eva-card variant="chamber" code="MAGI-01" name="MELCHIOR" verdict="APPROVED" vote="approved" />
<eva-card variant="chamber" code="MAGI-02" name="BALTHASAR" verdict="DELIBERATING" vote="deliberating" />
<eva-card variant="chamber" code="MAGI-03" name="CASPER" verdict="REJECTED" vote="rejected" />`,
      },
      {
        id: 'panel',
        title: 'Panel',
        description: 'The default variant: a container with an optional heading and projected content.',
        preview: 'card-panel',
        code: `<eva-card heading="Reactor">Output is stable.</eva-card>
<eva-card>A card without a heading.</eva-card>`,
      },
    ],
    api: [
      {
        title: 'eva-card',
        rows: [
          r('variant', "'panel' | 'episode' | 'monolith' | 'chamber'", "'panel'", 'Look of the card.'),
          r('heading', 'string', "''", '`panel`: heading; without it the header is not rendered.'),
          r('kicker', 'string', "''", '`episode`: top line.'),
          r('kanji', 'string | readonly string[]', "''", '`episode`: kanji, one per line; a string is split on whitespace.'),
          r('subtitle', 'string', "''", '`episode`: caption under the rule.'),
          r('top', 'string', "''", '`monolith`: top mono line.'),
          r('number', 'string', "''", '`monolith`: large outlined numeral.'),
          r('label', 'string', "''", '`monolith`: caption above the red rule.'),
          r('code', 'string', "''", '`chamber`: plate code.'),
          r('name', 'string', "''", '`chamber`: plate name.'),
          r('verdict', 'string', "''", '`chamber`: verdict text.'),
          r('vote', "'approved' | 'rejected' | 'deliberating'", "'approved'", '`chamber`: colour of the plate (`data-vote`).'),
          r('<ng-content>', '—', '—', '`panel`: the body.'),
        ],
      },
    ],
  },
  {
    slug: 'collapsible',
    description: 'A single block that opens and closes, with a caption and a toggle label.',
    symbols: ['EvaCollapsibleComponent'],
    preview: 'collapsible',
    keywords: 'expand collapse reveal toggle hidden',
    code: `<eva-collapsible heading="Classified data" jp="機密開示" [(open)]="open" openLabel="Reveal" closeLabel="Hide">
  The hidden content of the block.
</eva-collapsible>`,
    usage: `import { EvaCollapsibleComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaCollapsibleComponent],
  template: \`<eva-collapsible heading="Details" [(open)]="open">…</eva-collapsible>\`,
})
export class Example {
  readonly open = signal(false);
}`,
    api: [
      {
        title: 'eva-collapsible',
        rows: [
          r('heading', 'string', 'required', 'Title.'),
          r('jp', 'string', "''", 'Japanese caption.'),
          r('open', 'boolean', 'false', 'Open state (two-way: [(open)]).'),
          r('openLabel', 'string', "'Open'", 'Button label while the block is closed.'),
          r('closeLabel', 'string', "'Close'", 'Button label while the block is open.'),
        ],
      },
    ],
  },
  {
    slug: 'stat-tile',
    description: 'A key figure: label, large value with a unit and a caption.',
    symbols: ['EvaStatTileComponent'],
    preview: 'stat-tile',
    keywords: 'kpi metric number value readout',
    code: `<eva-stat-tile label="Sync ratio" labelJp="同期率" [value]="'87.4'" unit="%" caption="+0.6 over 24 h" tone="ok" />
<eva-stat-tile label="Core temp" labelJp="炉心" [value]="'412'" unit="°C" caption="limit 450" tone="warn" />`,
    usage: `import { EvaStatTileComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaStatTileComponent],
  template: \`<eva-stat-tile label="Members" [value]="1280" caption="+12 today" tone="ok" />\`,
})
export class Example {}`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'stat-tile', code: `<eva-stat-tile [value]="42" />` },
      { id: 'key-and-value', title: 'Key and value', preview: 'stat-tile', code: `<eva-stat-tile label="Sync ratio" [value]="'87.4'" unit="%" />` },
      { id: 'alert', title: 'Alert', preview: 'stat-tile', code: `<eva-stat-tile label="Pattern" [value]="'BLUE'" tone="alert" />` },
    ],
    api: [
      {
        title: 'eva-stat-tile',
        rows: [
          r('label', 'string', "''", 'Key.'),
          r('labelJp', 'string', "''", 'Japanese caption beside the key.'),
          r('value', 'string | number | null', 'null', 'Already formatted value.'),
          r('unit', 'string', "''", 'Unit after the value.'),
          r('caption', 'string | null', 'null', 'Caption below. An empty string keeps the height, null removes the row.'),
          r('tone', "'default' | 'ok' | 'warn' | 'alert'", "'default'", 'Colour of the value.'),
        ],
      },
    ],
  },
  {
    slug: 'status-plate',
    description: 'A compact status plate whose text follows its tone.',
    symbols: ['EvaStatusPlateComponent'],
    preview: 'status-plate',
    keywords: 'state indicator lock drift lost',
    code: `<eva-status-plate tone="neutral" />
<eva-status-plate tone="ok" />
<eva-status-plate tone="warn" />
<eva-status-plate tone="alert" />`,
    usage: `import { EvaStatusPlateComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaStatusPlateComponent],
  template: \`<eva-status-plate tone="ok" label="LOCKED" />\`,
})
export class Example {}`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'status-plate', code: `<eva-status-plate tone="ok" />` },
      { id: 'secondary-text', title: 'With secondary text', preview: 'status-plate', code: `<eva-status-plate tone="warn" label="DRIFTING" labelJp="漂流" />` },
    ],
    api: [
      {
        title: 'eva-status-plate',
        rows: [
          r('tone', "'neutral' | 'ok' | 'warn' | 'alert'", "'neutral'", 'Tone of the plate.'),
          r('label', 'string | null', 'null', 'Text; by default a word for the tone.'),
          r('labelJp', 'string', "''", 'Japanese caption.'),
          r('live', 'boolean', 'true', 'role="status" with polite announcements; false makes it a static badge.'),
        ],
      },
    ],
  },
  {
    slug: 'tabs',
    description: 'Tabs with a two-way selected value and keyboard navigation.',
    symbols: ['EvaTabsComponent', 'EvaTabComponent'],
    preview: 'tabs',
    keywords: 'navigation panels switch views',
    code: `<eva-tabs [(value)]="tab">
  <eva-tab value="status" label="Status">All channels are within tolerance.</eva-tab>
  <eva-tab value="log" label="Log">12:04 — switched to standby.</eva-tab>
  <eva-tab value="off" label="Offline" [disabled]="true">—</eva-tab>
</eva-tabs>`,
    usage: `import { EvaTabComponent, EvaTabsComponent } from '@isawreirecently/eva-ui';

@Component({
  imports: [EvaTabsComponent, EvaTabComponent],
  template: \`
    <eva-tabs [(value)]="tab">
      <eva-tab value="a" label="A">…</eva-tab>
      <eva-tab value="b" label="B">…</eva-tab>
    </eva-tabs>
  \`,
})
export class Example {
  readonly tab = signal('a');
}`,
    api: [
      { title: 'eva-tabs', rows: [r('value', 'string', "''", 'Selected tab value (two-way: [(value)]). Arrow keys, Home and End move between tabs.')] },
      {
        title: 'eva-tab',
        rows: [
          r('value', 'string', 'required', 'Unique value.'),
          r('label', 'string', 'required', 'Tab title.'),
          r('disabled', 'boolean', 'false', 'Block selection.'),
          r('<ng-content>', '—', '—', 'The panel content.'),
        ],
      },
    ],
  },
];
