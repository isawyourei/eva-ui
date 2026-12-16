import type { ApiRow, ComponentDoc } from '../types';

const r = (name: string, type: string, def: string, desc: string): ApiRow => ({ name, type, def, desc });

export const BLOCK_DOCS: readonly ComponentDoc[] = [
  {
    slug: 'sync-block',
    description: 'A ready-made phase synchronization block: header with a state plate, four readouts, phase plot, scope and offset history on one shared model.',
    symbols: ['EvaSyncBlockComponent', 'createEvaSyncModel', 'evaSyncPreset'],
    preview: 'sync-block',
    keywords: 'sync block locked drifting lost scenario plates spread model dashboard',
    code: `<eva-sync-block alert="standby" source="SOURCE : LCL-2" meta="NERV HQ · BRIDGE" />`,
    usage: `import { EvaSyncBlockComponent } from '@isawreirecently/eva-ui';

// 1. self-contained: the block creates its own model from an alert preset
<eva-sync-block alert="contact" />

// 2. driven from outside: pass a shared model
import { createEvaSyncModel, evaSyncPreset } from '@isawreirecently/eva-ui';

const preset = evaSyncPreset('standby');
readonly model = createEvaSyncModel(
  preset.channels,
  { scenario: preset.scenario, threshold: preset.threshold },
  inject(DestroyRef),
);

model.setScenario('drifting');   // 'locked' | 'drifting' | 'lost'

<eva-sync-block [model]="model" />`,
    examples: [
      {
        id: 'scenarios',
        title: 'Scenarios: locked, drifting, lost',
        description: 'One model, switched from outside. The plate, readouts and all three panels follow it.',
        preview: 'sync-block-scenarios',
        code: `readonly m = createEvaSyncModel(preset.channels, { scenario: 'locked' }, inject(DestroyRef));

<eva-segmented [options]="scenarios" [ngModel]="scenario()" (ngModelChange)="m.setScenario($event)" />
<eva-sync-block [model]="m" source="SOURCE : LCL-2" />`,
      },
      {
        id: 'spread-and-plates',
        title: 'Alert levels and plates',
        description: 'Each alert preset brings its own channels and spread; the state plate changes between LOCKED, DRIFTING and OUT OF PHASE.',
        preview: 'sync-block-plates',
        code: `m.setScenario(evaSyncPreset('berserk').scenario);   // 'standby' | 'contact' | 'critical' | 'berserk'`,
      },
      {
        id: 'parts',
        title: 'Only some parts',
        preview: 'sync-block-parts',
        code: `<eva-sync-block alert="contact" title="OFFSET WATCH" titleJp="偏差監視" [readouts]="false" [plot]="false" />`,
      },
    ],
    api: [
      {
        title: 'eva-sync-block',
        rows: [
          r('model', 'EvaSyncModel | null', 'null', 'Shared model. Without it the block creates its own from `alert`.'),
          r('alert', "'standby' | 'contact' | 'critical' | 'berserk'", "'standby'", 'Alert preset of the own model. Read once, when the block is created.'),
          r('title', 'string', "'PHASE SYNC'", 'Header title.'),
          r('titleJp', 'string', "'位相同期'", 'Japanese caption of the title.'),
          r('source', 'string', "''", 'Signal source in the header.'),
          r('meta', 'string', "''", 'Small line under the source.'),
          r('readouts', 'boolean', 'true', 'Show the row of four readouts.'),
          r('plot', 'boolean', 'true', 'Show the phase plot.'),
          r('scope', 'boolean', 'true', 'Show the scope.'),
          r('strips', 'boolean', 'true', 'Show the offset history.'),
        ],
      },
    ],
  },
];
