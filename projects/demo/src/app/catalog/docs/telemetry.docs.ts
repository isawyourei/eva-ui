import type { ApiGroup, ApiRow, ComponentDoc } from '../types';

const r = (name: string, type: string, def: string, desc: string): ApiRow => ({ name, type, def, desc });

/** Общие входы трёх графиков: заголовок, подвал, форматирование. */
const CHART_COMMON: readonly ApiRow[] = [
  r('data', 'AreaDatum[]', 'required', 'Rows: one field with the X label and a numeric field per series.'),
  r('xKey', 'string', 'required', 'Field of a row used as the X label.'),
  r('series', 'AreaSeries[]', 'required', 'Series: { key, label, tone?: "amber" | "red" | "blue" | "mint" | "grey" }.'),
  r('height', 'number', '—', 'Chart height in px.'),
  r('title', 'string', "''", 'Heading.'),
  r('titleJp', 'string', "''", 'Japanese caption beside the heading.'),
  r('description', 'string', "''", 'Line under the heading.'),
  r('footer', 'string', "''", 'Footer text.'),
  r('footerNote', 'string', "''", 'Secondary footer text.'),
  r('formatX', '(v: number | string) => string', 'String', 'X tick formatter.'),
  r('formatY', '(v: number) => string', 'k-format', 'Y tick formatter.'),
];

const chartGroup = (title: string, extra: readonly ApiRow[], height: string): ApiGroup => ({
  title,
  rows: [...CHART_COMMON.map((x) => (x.name === 'height' ? { ...x, def: height } : x)), ...extra],
});

export const TELEMETRY_DOCS_A: readonly ComponentDoc[] = [
  {
    slug: 'area-chart',
    description: 'An area chart: one or several series, optionally stacked or normalised to 100%.',
    symbols: ['EvaAreaChartComponent', 'AreaDatum', 'AreaSeries'],
    preview: 'area-chart',
    keywords: 'chart graph series stacked expanded step',
    code: `<eva-area-chart [data]="data" xKey="t" [series]="series" title="Load" titleJp="負荷"
                description="Two series over 12 hours" axes legend [height]="240" />`,
    usage: `import { EvaAreaChartComponent, type AreaDatum, type AreaSeries } from '@isawreirecently/eva-ui';

readonly data: AreaDatum[] = [{ t: '00', a: 22, b: 12 }, { t: '02', a: 31, b: 18 } /* … */];
readonly series: AreaSeries[] = [{ key: 'a', label: 'CORE A' }, { key: 'b', label: 'CORE B', tone: 'blue' }];

// template
<eva-area-chart [data]="data" xKey="t" [series]="series" axes legend />`,
    examples: [
      { id: 'stacked', title: 'Stacked', preview: 'area-chart-stacked', code: `<eva-area-chart [data]="data" xKey="t" [series]="series" stacked axes legend />` },
      { id: 'expanded', title: 'Expanded', preview: 'area-chart-expanded', code: `<eva-area-chart [data]="data" xKey="t" [series]="series" stacked expanded axes legend />` },
      { id: 'single-series-step-curve', title: 'Single series, step curve', preview: 'area-chart-single', code: `<eva-area-chart [data]="data" xKey="t" [series]="[series[0]]" curve="step" axes />` },
    ],
    api: [
      chartGroup(
        'eva-area-chart',
        [
          r('curve', "'natural' | 'linear' | 'step'", "'natural'", 'Interpolation.'),
          r('stacked', 'boolean', 'false', 'Stack the series.'),
          r('expanded', 'boolean', 'false', 'Normalise a stacked chart to 100%.'),
          r('axes', 'boolean', 'false', 'Draw axes and ticks.'),
          r('legend', 'boolean', 'false', 'Show the legend.'),
          r('ranges', 'AreaRange[] | null', 'null', 'Range toggle: { label, points } shows the last N rows.'),
        ],
        '220',
      ),
    ],
  },
  {
    slug: 'bar-chart',
    description: 'A column chart with warn and alert thresholds, highlighted columns and a spike mode.',
    symbols: ['EvaBarChartComponent', 'AreaDatum', 'AreaSeries'],
    preview: 'bar-chart',
    keywords: 'chart columns histogram threshold spike',
    code: `<eva-bar-chart [data]="data" xKey="t" [series]="series" title="Spikes" axes [height]="240" />`,
    usage: `import { EvaBarChartComponent } from '@isawreirecently/eva-ui';

<eva-bar-chart [data]="data" xKey="t" [series]="series" [warn]="60" [alert]="85" axes />`,
    examples: [
      { id: 'highlighted-columns', title: 'Highlighted columns', preview: 'bar-chart-highlight', code: `<eva-bar-chart [data]="data" xKey="t" [series]="series" [highlight]="[3, 7]" axes />` },
      { id: 'warn-and-alert-thresholds', title: 'Warn and alert thresholds', preview: 'bar-chart-thresholds', code: `<eva-bar-chart [data]="data" xKey="t" [series]="series" [warn]="60" [alert]="85" axes />` },
      { id: 'range-toggle-and-tags', title: 'Range toggle and tags', preview: 'bar-chart-ranges', code: `<eva-bar-chart [data]="data" xKey="t" [series]="series" [ranges]="ranges" [tags]="['A1', 'B2', 'C3']" axes />` },
    ],
    api: [
      chartGroup(
        'eva-bar-chart',
        [
          r('highlight', 'number[]', '[]', 'Indices of highlighted columns.'),
          r('warn', 'number | null', 'null', 'Total at which a column turns to the warning colour.'),
          r('alert', 'number | null', 'null', 'Total at which a column turns to the alarm colour.'),
          r('spike', 'boolean | undefined', 'undefined', 'Spike animation; by default on when thresholds are exceeded.'),
          r('spikeScale', 'number', '2.8', 'Strength of the spike.'),
          r('status', 'BarStatus[] | null', 'null', 'Status rows in the header: { label, value, tone? }.'),
          r('tags', 'string[] | null', 'null', 'Tags under the chart.'),
          r('axes', 'boolean', 'false', 'Draw axes and ticks.'),
          r('legend', 'boolean', 'false', 'Show the legend.'),
          r('ranges', 'AreaRange[] | null', 'null', 'Range toggle: { label, points }.'),
        ],
        '240',
      ),
    ],
  },
  {
    slug: 'line-chart',
    description: 'A line chart with a limit line that raises an alarm when a series reaches it.',
    symbols: ['EvaLineChartComponent', 'AreaDatum', 'AreaSeries'],
    preview: 'line-chart',
    keywords: 'chart graph limit alarm dots step',
    code: `<eva-line-chart [data]="data" xKey="t" [series]="series" title="Temperature" legend [height]="260" />`,
    usage: `import { EvaLineChartComponent } from '@isawreirecently/eva-ui';

<eva-line-chart [data]="data" xKey="t" [series]="series" [limit]="80" [max]="100" />`,
    examples: [
      { id: 'limit-and-alarm', title: 'Limit and alarm', preview: 'line-chart-limit', code: `<eva-line-chart [data]="data" xKey="t" [series]="series" [limit]="80" [max]="100" />` },
      { id: 'two-series-with-dots', title: 'Two series with dots', preview: 'line-chart-dots', code: `<eva-line-chart [data]="data" xKey="t" [series]="series" dots legend />` },
      { id: 'step-curve-with-status', title: 'Step curve with status', preview: 'line-chart-step', code: `<eva-line-chart [data]="data" xKey="t" [series]="series" curve="step"\n  [status]="[{ label: 'LIMIT', value: '80', tone: 'amber' }]" />` },
    ],
    api: [
      chartGroup(
        'eva-line-chart',
        [
          r('curve', "'natural' | 'linear' | 'step'", "'natural'", 'Interpolation.'),
          r('limit', 'number | null', 'null', 'Limit line; at and near it the alarm block appears.'),
          r('alarm', 'string[]', "['NEAR LIMIT', 'DANGER']", 'Texts for the near-limit and over-limit states.'),
          r('status', 'BarStatus[] | null', 'null', 'Status rows in the header.'),
          r('ticks', 'number', '6', 'Number of Y ticks.'),
          r('max', 'number | null', 'null', 'Fixed top of the Y axis.'),
          r('dots', 'boolean', 'false', 'Draw point markers.'),
          r('legend', 'boolean', 'false', 'Show the legend.'),
        ],
        '260',
      ),
    ],
  },
  {
    slug: 'hex-field',
    description: 'A hexagonal field with three modes: operation, breach, and a spreading front.',
    symbols: ['EvaHexFieldComponent'],
    preview: 'hex-field-title',
    keywords: 'hexagon field breach spread alarm canvas',
    code: `<eva-hex-field title="FIELD ACTIVE" />
<eva-hex-field mode="breach" title="FIELD BREACHED" [alarm]="{ word: 'BREACH' }" />
<eva-hex-field mode="spread" [spreadLoop]="true" [spreadDuration]="6" />`,
    usage: `import { EvaHexFieldComponent } from '@isawreirecently/eva-ui';

<eva-hex-field title="FIELD ACTIVE" mode="spread" [spreadProgress]="progress()" />`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'hex-field', code: `<eva-hex-field [label]="false" [bands]="false" [frame]="false" />` },
      { id: 'title-only', title: 'Title only', preview: 'hex-field-title', code: `<eva-hex-field title="FIELD ACTIVE" />` },
      { id: 'breach', title: 'Breach', preview: 'hex-field-breach', code: `<eva-hex-field mode="breach" title="FIELD BREACHED" [alarm]="{ word: 'BREACH' }" [tags]="[{ code: 'A1', label: 'CORE' }]" />` },
      { id: 'spread-exponential', title: 'Spread exponential', preview: 'hex-field-spread', code: `<eva-hex-field mode="spread" spreadCurve="exponential" [spreadLoop]="true" [spreadDuration]="6" />` },
      { id: 'spread-from-real-progress', title: 'Spread from real progress', preview: 'hex-field-progress', code: `<eva-hex-field mode="spread" [spreadProgress]="progress() / 100" />` },
    ],
    api: [
      {
        title: 'eva-hex-field',
        rows: [
          r('mode', "'operation' | 'breach' | 'spread'", "'operation'", 'Behaviour of the field.'),
          r('intensity', 'number', '74', 'Strength of the field.'),
          r('label', 'boolean', 'true', 'Show the label block.'),
          r('eyebrow', 'string | null', 'null', 'Small line above the title.'),
          r('title', 'string | null', "'FIELD ACTIVE'", 'Title.'),
          r('subtitle', 'string | null', 'null', 'Line under the title.'),
          r('nameplate', 'string | null', 'null', 'Nameplate text.'),
          r('bands', "boolean | 'top' | 'bottom'", 'true', 'Horizontal bands.'),
          r('frame', 'boolean', 'true', 'Draw the frame.'),
          r('interactive', 'boolean', 'true', 'React to the pointer.'),
          r('tags', 'readonly EvaHexFieldTag[]', '[]', 'Corner tags: { code, label }.'),
          r('alarm', 'EvaHexFieldAlarm | null', 'null', 'Alarm plate: { word, line? }.'),
          r('spreadDuration', 'number', '8', 'Length of a spread, seconds.'),
          r('spreadCurve', "'linear' | 'exponential' | 'logistic' | 'ease-out' | fn", "'linear'", 'Easing of the front.'),
          r('spreadLoop', 'boolean', 'false', 'Repeat the spread.'),
          r('spreadProgress', 'number | null', 'null', 'Drive the front from real progress, 0–1.'),
          r('ariaLabel', 'string | null', 'null', 'Accessible name.'),
        ],
      },
    ],
  },
  {
    slug: 'connectors',
    description: 'A wall of connectors, each seated or severed. Click toggles one; presets and autoplay drive the wall.',
    symbols: ['EvaConnectorsComponent', 'connectorsPreset', 'evaConnectorsAutoplay'],
    preview: 'connectors',
    keywords: 'wall coupling cable nerve plug alert level',
    code: `<eva-connectors [defaultValue]="initial" />`,
    usage: `import { connectorsPreset, evaConnectorsAutoplay, EvaConnectorsComponent } from '@isawreirecently/eva-ui';

readonly manual = signal(connectorsPreset('standby'));   // 'standby' | 'contact' | 'critical' | 'berserk'
readonly played = evaConnectorsAutoplay(signal(connectorsPreset('standby')), inject(DestroyRef));

<eva-connectors [value]="manual()" (valueChange)="manual.set($event)" />`,
    examples: [
      { id: 'default', title: 'Default', preview: 'connectors', code: `<eva-connectors [defaultValue]="connectorsPreset('standby')" />` },
      { id: 'no-border-lines', title: 'No border lines', preview: 'connectors-no-border', code: `<eva-connectors [defaultValue]="initial" [borderLine]="false" />` },
      { id: 'absolute-lines-only', title: 'Absolute lines only', preview: 'connectors-absolute', code: `<eva-connectors [defaultValue]="initial" [traces]="false" [borderLine]="false" />` },
      { id: 'no-text', title: 'No text', preview: 'connectors-no-text', code: `<eva-connectors [defaultValue]="initial" labels="none" />` },
      { id: 'coupling', title: 'Coupling', preview: 'connectors-coupling', code: `<eva-connectors [defaultValue]="initial" variant="coupling" />` },
      { id: 'coupling-on-autoplay', title: 'Coupling on autoplay', preview: 'connectors-coupling-auto', code: `<eva-connectors [value]="played()" variant="coupling" [interactive]="false" />` },
      { id: 'autoplay', title: 'Autoplay', preview: 'connectors-autoplay', code: `<eva-connectors [value]="running() ? played() : manual()" (valueChange)="manual.set($event)" [sweepKey]="sweep()" [sweepOnMount]="true" />` },
    ],
    api: [
      {
        title: 'eva-connectors',
        rows: [
          r('value', 'readonly string[] | null', 'null', 'Controlled: ids of seated connectors.'),
          r('defaultValue', 'readonly string[] | null', 'null', 'Uncontrolled initial value.'),
          r('sweepKey', 'string | number', '0', 'Change it to replay the sweep.'),
          r('sweepOnMount', 'boolean', 'false', 'Play the sweep when the component appears.'),
          r('interactive', 'boolean', 'true', 'Clicking toggles a connector.'),
          r('variant', "'slab' | 'coupling'", "'slab'", 'Look of the wall.'),
          r('traces', 'boolean', 'true', 'Draw traces.'),
          r('borderLine', 'boolean', 'true', 'Draw border lines.'),
          r('absoluteLines', 'boolean', 'true', 'Draw absolute lines.'),
          r('labels', "'all' | 'codes' | 'none'", "'all'", 'Which text to show.'),
          r('valueChange', 'output<string[]>', '—', 'Emitted when the set of seated connectors changes.'),
        ],
      },
      {
        title: 'connectorsPreset / evaConnectorsAutoplay',
        rows: [
          r('connectorsPreset(level)', "(level: ConnectorsLevel) => string[]", '—', 'Seated ids for an alert level.'),
          r('evaConnectorsAutoplay(target, destroyRef, options?)', 'Signal<string[]>', '—', 'Severs and reseats connectors in a loop.'),
          r('options.running', 'boolean', 'true', 'false stops the loop and shows the target as is.'),
          r('options.stepMs', 'number', '60', 'Time between two connectors, ms.'),
          r('options.holdMs', 'number', '2600', 'How long the wall stays fully seated, ms.'),
          r('options.severedHoldMs', 'number', '900', 'How long it stays fully severed, ms.'),
        ],
      },
    ],
  },
  {
    slug: 'countdown',
    description: 'A seven-segment timer, MM:SS.CC, inside a chassis that shows the power source.',
    symbols: ['EvaCountdownComponent'],
    preview: 'countdown',
    keywords: 'timer clock seven segment activity limit',
    code: `<div class="eu-countdown-chassis" data-power="internal">
  <eva-countdown mins="4" secs="54" centis="08" />
</div>`,
    usage: `import { EvaCountdownComponent } from '@isawreirecently/eva-ui';

// the component only draws the digits: tick the three strings yourself
<div class="eu-countdown-chassis" data-power="internal">
  <eva-countdown [mins]="mins()" [secs]="secs()" [centis]="centis()" />
</div>`,
    examples: [
      { id: 'internal-reserve', title: 'Internal reserve', preview: 'countdown', code: `<div class="eu-countdown-chassis" data-power="internal">…</div>` },
      { id: 'external-power', title: 'External power', preview: 'countdown-external', code: `<div class="eu-countdown-chassis" data-power="external">…</div>` },
      { id: 'final-seconds', title: 'Final seconds', preview: 'countdown-final', code: `<eva-countdown mins="0" secs="09" centis="99" />` },
    ],
    api: [
      {
        title: 'eva-countdown',
        rows: [
          r('mins', 'string', 'required', 'Minutes, one digit.'),
          r('secs', 'string', 'required', 'Seconds, two digits with a leading zero.'),
          r('centis', 'string', 'required', 'Hundredths of a second, two digits with a leading zero.'),
        ],
      },
      { title: '.eu-countdown-chassis', rows: [r('data-power', "'internal' | 'external'", "'internal'", 'Attribute on the wrapper: which power source the chassis shows.')] },
    ],
  },
  {
    slug: 'flow',
    description: 'A logic graph of register stacks and listings. Click punches a cell, nodes can be dragged, Ctrl + wheel zooms.',
    symbols: ['EvaFlowComponent', 'evaFlowIntrusion', 'EvaFlowGraph'],
    preview: 'flow',
    keywords: 'graph nodes stack listing intrusion breach drag',
    code: `<eva-flow [graph]="graph" [breached]="intrusion.breached()" [height]="420" />
<button (click)="intrusion.start()">Start intrusion</button>`,
    usage: `import { evaFlowIntrusion, EvaFlowComponent, type EvaFlowGraph } from '@isawreirecently/eva-ui';

readonly graph: EvaFlowGraph = {
  nodes: [
    { id: 'ioq', type: 'stack', position: { x: 0, y: 20 }, name: 'IOQsys',
      cells: [{ id: 'c0', label: 'ldwrd' }, { id: 'c3', label: 'close' }] },
    { id: 'lst', type: 'listing', position: { x: 520, y: 10 }, lines: 28, seed: 7,
      ports: [{ id: 'p0', at: 6 }] },
  ],
  links: [{ id: 'l1', from: 'ioq.c3', to: 'lst.p0', weight: 2 }],   // "node.cell"
};

readonly intrusion = evaFlowIntrusion(signal(this.graph), { origin: 'ioq', seed: 4 }, inject(DestroyRef));`,
    examples: [
      { id: 'two-stacks-one-line-taken', title: 'Two stacks, one line taken', preview: 'flow', code: `<eva-flow [graph]="graph" [breached]="intrusion.breached()" [height]="420" />` },
    ],
    api: [
      {
        title: 'eva-flow',
        rows: [
          r('graph', 'EvaFlowGraph', 'required', 'Nodes (stack, listing) and links ("node.cell" references).'),
          r('breached', 'readonly string[] | null', 'null', 'Controlled: ids of punched cells.'),
          r('defaultBreached', 'readonly string[]', '[]', 'Uncontrolled initial value.'),
          r('breachedChange', 'output<string[]>', '—', 'Punched cells changed.'),
          r('interactive', 'boolean', 'true', 'Clicking punches cells.'),
          r('controls', 'boolean | null', 'null', 'Show zoom controls; by default decided by the component.'),
          r('edgeBreach', "'both' | 'either' | 'source'", "'both'", 'When a link counts as breached.'),
          r('height', 'number | string', '560', 'Height; a number means px.'),
          r('phoneFit', 'boolean', 'true', 'Fit the graph on narrow screens.'),
          r('nodesDraggable', 'boolean', 'true', 'Nodes can be dragged.'),
          r('nodesChange', 'output<EvaFlowNodePosition[]>', '—', 'Node positions after dragging.'),
        ],
      },
      {
        title: 'evaFlowIntrusion(graph, options, destroyRef)',
        rows: [
          r('start() / purge()', 'methods', '—', 'Play the deterministic intrusion / reset.'),
          r('breached()', 'Signal<string[]>', '—', 'Cells punched so far; pass to [breached].'),
          r('step() / total()', 'Signal<number>', '—', 'Progress of the plan.'),
          r('running()', 'Signal<boolean>', '—', 'Whether the plan is playing.'),
          r('options.origin', 'string', '—', 'Node where the intrusion begins.'),
          r('options.seed', 'number', '—', 'Seed that fixes the plan.'),
        ],
      },
    ],
  },
  {
    slug: 'waveform',
    description: 'A dual-phase waveform on a canvas: the signal, the offset tube and an optional reference.',
    symbols: ['EvaWaveformComponent'],
    preview: 'waveform-readout',
    keywords: 'oscilloscope signal phase canvas readout',
    code: `<eva-waveform title="WAVEFORM" subtitle="DUAL PHASE" [phase]="phase()" [readout]="true" [legend]="true" [height]="220" />`,
    usage: `import { EvaWaveformComponent } from '@isawreirecently/eva-ui';

<eva-waveform title="Phase" [phase]="8" [tolerance]="22" [readout]="true" />`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'waveform', code: `<eva-waveform [header]="false" [phase]="12" [height]="200" />` },
      { id: 'header-readout-legend', title: 'Header, readout, legend', preview: 'waveform-readout', code: `<eva-waveform title="WAVEFORM" subtitle="DUAL PHASE" [phase]="phase()" [readout]="true" [legend]="true" />` },
      { id: 'custom-colours-and-axis', title: 'Custom colours and axis', preview: 'waveform-colors', code: `<eva-waveform [ticks]="{ min: -10, max: 10, step: 5 }" [colors]="{ signal: '#6ee7ff', carrier: '#2a6f86' }" [reference]="true" />` },
    ],
    api: [
      {
        title: 'eva-waveform',
        rows: [
          r('phase', 'number', '12', 'Offset between the two waves, in degrees.'),
          r('tolerance', 'number', '22', 'When |phase| exceeds it, the offset tube turns to the alarm colour.'),
          r('reference', 'boolean', 'false', 'Reference mode: the offset tube is not drawn.'),
          r('amplitude', 'number', '0.36', 'Wave amplitude.'),
          r('speed', 'number', '1', 'Scroll speed.'),
          r('cycles', 'number', '1.25', 'Cycles visible in the plot.'),
          r('paused', 'boolean', 'false', 'Freeze the animation.'),
          r('axis', 'boolean', 'true', 'Draw the axis.'),
          r('ticks', 'EvaWaveformTicks | null', 'null', 'Axis ticks: { min, max, step, format }.'),
          r('grid', 'boolean', 'true', 'Draw the grid.'),
          r('rails', 'boolean', 'true', 'Draw the tolerance rails.'),
          r('title', 'string', "''", 'Header title.'),
          r('subtitle', 'string', "''", 'Header subtitle.'),
          r('header', 'boolean', 'true', 'Show the header.'),
          r('readout', 'boolean | EvaWaveformReadout', 'false', 'Readout box; true shows the signed phase.'),
          r('legend', 'boolean | EvaWaveformLegendItem[]', 'false', 'Legend; an array replaces the default items.'),
          r('colors', 'EvaWaveformColors | null', 'null', 'Colour overrides. Each also reads a CSS variable of the root.'),
          r('height', 'number | string | null', 'null', 'Height; a number means px.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
        ],
      },
    ],
  },
  {
    slug: 'progress',
    description: 'A progress bar with a label and an indeterminate state.',
    symbols: ['EvaProgressComponent'],
    preview: 'progress',
    keywords: 'bar loading percent indeterminate',
    code: `<eva-progress label="Upload" [value]="64" />
<eva-progress label="Waiting…" />`,
    usage: `import { EvaProgressComponent } from '@isawreirecently/eva-ui';

<eva-progress label="Upload" [value]="progress()" tone="red" size="sm" />`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'progress', code: `<eva-progress [value]="64" />` },
      { id: 'indeterminate-small', title: 'Indeterminate, small', preview: 'progress-indeterminate', code: `<eva-progress size="sm" label="Waiting…" />` },
      { id: 'custom-readout', title: 'Tones', preview: 'progress-tones', code: `<eva-progress label="amber" [value]="64" tone="amber" size="sm" />` },
      { id: 'fully-dressed', title: 'Fully dressed', preview: 'progress-full', code: `<eva-progress label="Upload" [value]="value()" size="lg" />` },
    ],
    api: [
      {
        title: 'eva-progress',
        rows: [
          r('value', 'number | null', 'null', '0–100. null — indeterminate, a running bar.'),
          r('label', 'string', "''", 'Caption.'),
          r('tone', "'accent' | 'amber' | 'red' | 'grey' | 'mint'", "'accent'", 'Colour.'),
          r('size', "'sm' | 'md' | 'lg'", "'md'", 'Size.'),
        ],
      },
    ],
  },
  {
    slug: 'meter',
    description: 'A value gauge in the manner of the HTML meter: low, high and optimum decide the colour.',
    symbols: ['EvaMeterComponent'],
    preview: 'meter',
    keywords: 'gauge value level segments ticks',
    code: `<eva-meter label="Load" [value]="64" [low]="30" [high]="70" [optimum]="90" showValue />`,
    usage: `import { EvaMeterComponent } from '@isawreirecently/eva-ui';

<eva-meter label="Pressure" [value]="64" [max]="120" [ticks]="12" [formatValue]="fmt" showValue />`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'meter', code: `<eva-meter [value]="64" [low]="30" [high]="70" [optimum]="90" />` },
      { id: 'segmented', title: 'Segmented', preview: 'meter-segmented', code: `<eva-meter [value]="64" [segments]="20" tone="mint" showValue />` },
      { id: 'units-and-ticks', title: 'Units and ticks', preview: 'meter-ticks', code: `<eva-meter [value]="64" [max]="120" [ticks]="12" [formatValue]="fmt" showValue />` },
      { id: 'fully-dressed', title: 'Fully dressed', preview: 'meter-full', code: `<eva-meter [value]="value()" [low]="30" [high]="70" [optimum]="90" [segments]="20" [ticks]="10" size="lg" box showValue />` },
    ],
    api: [
      {
        title: 'eva-meter',
        rows: [
          r('value', 'number', 'required', 'Current value.'),
          r('min', 'number', '0', 'Minimum.'),
          r('max', 'number', '100', 'Maximum.'),
          r('low', 'number | null', 'null', 'Lower bound of the good range.'),
          r('high', 'number | null', 'null', 'Upper bound of the good range.'),
          r('optimum', 'number | null', 'null', 'Optimal value; with low and high it chooses the colour.'),
          r('label', 'string', "''", 'Caption.'),
          r('showValue', 'boolean', 'false', 'Show the numeric value.'),
          r('formatValue', '((value, percent) => string) | null', 'null', 'Custom value text, e.g. with units.'),
          r('ticks', 'number', '0', 'Number of ticks under the scale.'),
          r('segments', 'number', '0', 'Split the bar into this many segments; 0 — solid.'),
          r('tone', "'mint' | 'amber' | 'red' | 'grey' | null", 'null', 'Fixed colour instead of the automatic one.'),
          r('marks', 'boolean | null', 'null', 'Show marks for low, high and optimum.'),
          r('size', "'sm' | 'md' | 'lg'", "'md'", 'Size.'),
          r('box', 'boolean', 'false', 'Put the gauge in a frame.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
        ],
      },
    ],
  },
  {
    slug: 'level-bars',
    description: 'Segmented level columns with an optional threshold line.',
    symbols: ['EvaLevelBarsComponent', 'EvaLevelBarsColumn'],
    preview: 'level-bars-full',
    keywords: 'columns segments equalizer threshold gauge',
    code: `<eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" thresholdLabel="LIMIT" label="Channel levels" box />`,
    usage: `import { EvaLevelBarsComponent, type EvaLevelBarsColumn } from '@isawreirecently/eva-ui';

readonly levels: EvaLevelBarsColumn[] = [
  { key: 'a', label: 'A', value: 82 },
  { key: 'c', label: 'C', value: 91, tone: 'red' },
];`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'level-bars', code: `<eva-level-bars [columns]="levels" [segments]="10" />` },
      { id: 'threshold-without-line', title: 'Threshold without line', preview: 'level-bars-threshold', code: `<eva-level-bars [columns]="levels" [segments]="10" [threshold]="70" [thresholdLine]="false" />` },
      { id: 'fully-dressed', title: 'Fully dressed', preview: 'level-bars-full', code: `<eva-level-bars [columns]="levels" [threshold]="70" thresholdLabel="LIMIT" label="Channel levels" box />` },
    ],
    api: [
      {
        title: 'eva-level-bars',
        rows: [
          r('columns', 'readonly EvaLevelBarsColumn[]', 'required', 'Columns: { key, label?, value, max?, tone?: "mint" | "amber" | "red" | "grey" }.'),
          r('segments', 'number', '8', 'Segments per column.'),
          r('max', 'number', '100', 'Top of the scale.'),
          r('threshold', 'number | null', 'null', 'Threshold value.'),
          r('thresholdLine', 'boolean', 'true', 'Draw the threshold line.'),
          r('thresholdLabel', 'string', "''", 'Label of the threshold line.'),
          r('label', 'string', "''", 'Caption.'),
          r('labels', 'boolean', 'true', 'Show column labels.'),
          r('box', 'boolean', 'false', 'Put the chart in a frame.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
        ],
      },
    ],
  },
];
