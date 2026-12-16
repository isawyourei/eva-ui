import type { ApiRow, ComponentDoc } from '../types';

const r = (name: string, type: string, def: string, desc: string): ApiRow => ({ name, type, def, desc });

/** Общие входы трёх sync-панелей: данные приходят из модели или из готового кадра. */
const SYNC_INPUTS: readonly ApiRow[] = [
  r('model', 'EvaSyncModel | null', 'null', 'Shared model; the panel follows its frame. Without it, pass `frame`.'),
  r('channels', 'readonly EvaSyncChannel[]', '[]', 'Channels: { id, label, frequency?, amplitude?… }. Usually model.channels.'),
  r('frame', 'EvaSyncFrame', 'empty frame', 'Ready-made frame when you drive the panel without a model.'),
];

export const TELEMETRY_DOCS_B: readonly ComponentDoc[] = [
  {
    slug: 'phase-plot',
    description: 'Phase convergence: the offset of each channel against the tolerance. Reads the shared EvaSyncModel.',
    symbols: ['EvaPhasePlotComponent', 'createEvaSyncModel', 'evaSyncPreset'],
    preview: 'phase-plot',
    keywords: 'sync phase offset convergence model channels',
    code: `<eva-phase-plot [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />`,
    usage: `import { createEvaSyncModel, evaSyncPreset, EvaPhasePlotComponent } from '@isawreirecently/eva-ui';

// the constructor of a component (an injection context is required)
const preset = evaSyncPreset('standby');
readonly model = createEvaSyncModel(
  preset.channels,
  { scenario: preset.scenario, threshold: preset.threshold },
  inject(DestroyRef),            // the model is disposed with its owner
);

model.setScenario('drifting');   // 'locked' | 'drifting' | 'lost'`,
    examples: [
      {
        id: 'shared-model-with-tile-and-plate',
        title: 'Shared model with tile and plate',
        description: 'One model feeds the plot, a stat tile and a status plate.',
        preview: 'phase-plot-shared',
        code: `<eva-stat-tile label="Sync ratio" [value]="model.reading().ratio.toFixed(0)" unit="%" />
<eva-status-plate [tone]="tone()" [label]="model.reading().state.toUpperCase()" />
<eva-phase-plot [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />`,
      },
    ],
    api: [
      {
        title: 'eva-phase-plot',
        rows: [
          ...SYNC_INPUTS,
          r('threshold', 'number', '30', 'Tolerance, degrees.'),
          r('range', 'number', '90', 'Scale from −range to +range, degrees.'),
          r('caption', 'string | null', "'PHASE CONVERGENCE'", 'Caption; null hides it.'),
          r('captionJp', 'string | null', "'位相収束'", 'Japanese caption.'),
          r('unit', 'string | null', "'OFFSET Δφ °'", 'Unit under the plot.'),
          r('showLabels', 'boolean', 'true', 'Channel labels.'),
          r('showScale', 'boolean', 'true', 'Scale.'),
          r('showLimit', 'boolean', 'true', 'Tolerance limits.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
        ],
      },
      {
        title: 'EvaSyncModel',
        rows: [
          r('createEvaSyncModel(channels, options, destroyRef)', 'EvaSyncModel', '—', 'Options: scenario, duration, offsets, threshold, range, frequency, history, paused, spread.'),
          r('setScenario(s)', "'locked' | 'drifting' | 'lost'", '—', 'Move channels towards a scenario.'),
          r('setOffsets(map)', 'Record<string, number>', '—', 'Exact offsets by channel id, degrees.'),
          r('setPaused(on)', 'boolean', '—', 'Freeze on the current frame.'),
          r('reading()', 'Signal<EvaSyncReading>', '—', 'ratio, worst, drift, fastest, out, state (lock | drift | out).'),
          r('evaSyncPreset(level)', "'standby' | 'contact' | 'critical' | 'berserk'", '—', 'Ready channels and parameters for an alert level.'),
        ],
      },
    ],
  },
  {
    slug: 'scope',
    description: 'A reference scope: the reference signal and the signal of each channel. Raises an alarm when out of tolerance.',
    symbols: ['EvaScopeComponent', 'createEvaSyncModel'],
    preview: 'scope',
    keywords: 'oscilloscope reference signal alarm sync',
    code: `<eva-scope [model]="model" [channels]="model.channels" />`,
    usage: `import { EvaScopeComponent } from '@isawreirecently/eva-ui';

<eva-scope [model]="model" [channels]="model.channels" alarm="OUT OF PHASE" />`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'scope', code: `<eva-scope [model]="model" [channels]="model.channels" />` },
      {
        id: 'lost-with-the-alarm',
        title: 'Lost, with the alarm',
        preview: 'scope-lost',
        code: `<button (click)="model.setScenario('lost')">Lose sync</button>
<eva-scope [model]="model" [channels]="model.channels" alarm="OUT OF PHASE" alarmJp="位相逸脱" />`,
      },
    ],
    api: [
      {
        title: 'eva-scope',
        rows: [
          ...SYNC_INPUTS,
          r('frequency', 'number', '1', 'Reference frequency, Hz.'),
          r('caption', 'string | null', "'REFERENCE SCOPE'", 'Caption.'),
          r('captionJp', 'string | null', "'基準波形'", 'Japanese caption.'),
          r('unit', 'string | null', "'REF PHASE °'", 'Unit label.'),
          r('showReference', 'boolean', 'true', 'Draw the reference trace.'),
          r('showGrid', 'boolean', 'true', 'Draw the grid.'),
          r('showScale', 'boolean', 'true', 'Draw the scale.'),
          r('alarm', 'string | null', "'OUT OF PHASE'", 'Alarm text; null disables it.'),
          r('alarmJp', 'string | null', "'位相逸脱'", 'Japanese alarm text.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
        ],
      },
    ],
  },
  {
    slug: 'offset-strips',
    description: 'Offset history per channel with LOCK / DRIFT / OUT OF PHASE tags.',
    symbols: ['EvaOffsetStripsComponent', 'createEvaSyncModel'],
    preview: 'offset-strips',
    keywords: 'history strips offset lock drift tags sync',
    code: `<eva-offset-strips [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />`,
    usage: `import { EvaOffsetStripsComponent } from '@isawreirecently/eva-ui';

<eva-offset-strips [model]="model" [channels]="model.channels" [history]="12" />`,
    examples: [
      { id: 'bare', title: 'Bare', preview: 'offset-strips', code: `<eva-offset-strips [model]="model" [channels]="model.channels" [threshold]="model.threshold" [range]="model.range" />` },
      {
        id: 'controlled-custom-tags',
        title: 'Controlled, custom tags',
        preview: 'offset-strips-controlled',
        code: `<eva-offset-strips [model]="model" [channels]="model.channels" [history]="8"
  [tags]="{ lock: { label: 'OK' }, drift: { label: 'SLIP' }, out: { label: 'LOST' } }" />`,
      },
    ],
    api: [
      {
        title: 'eva-offset-strips',
        rows: [
          ...SYNC_INPUTS,
          r('threshold', 'number', '30', 'Tolerance, degrees.'),
          r('range', 'number', '90', 'Scale from −range to +range, degrees.'),
          r('history', 'number', '12', 'Seconds of history shown.'),
          r('caption', 'string | null', "'OFFSET HISTORY'", 'Caption.'),
          r('captionJp', 'string | null', "'位相偏差履歴'", 'Japanese caption.'),
          r('unit', 'string | null | undefined', 'undefined', 'Unit label.'),
          r('showLabels', 'boolean', 'true', 'Channel labels.'),
          r('showValues', 'boolean', 'true', 'Current values.'),
          r('showTags', 'boolean', 'true', 'State tags.'),
          r('showTimeAxis', 'boolean', 'true', 'Time axis.'),
          r('tags', 'EvaOffsetStripTags', '{}', 'Override the tag per state: { lock?, drift?, out? } → { label }.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
        ],
      },
    ],
  },
  {
    slug: 'system-map',
    description: 'A map of nodes and links with groups, a centre plate and ready-made data sets.',
    symbols: ['EvaSystemMapComponent', 'systemMapTriad', 'systemMapKubernetes', 'systemMapFleet'],
    preview: 'system-map',
    keywords: 'diagram nodes links cluster kubernetes triad fleet map',
    code: `<eva-system-map
  [nodes]="data.nodes" [links]="data.links ?? []" [groups]="data.groups" [center]="data.center" [plate]="data.plate"
  label="System map" [(selected)]="selected" (nodeSelect)="onPick($event)"
/>`,
    usage: `import { systemMapTriad, EvaSystemMapComponent } from '@isawreirecently/eva-ui';

readonly data = systemMapTriad('contact');   // 'standby' | 'contact' | 'critical' | 'berserk'
readonly selected = signal<string | null>(null);`,
    examples: [
      { id: 'triad-berserk', title: 'Triad berserk', preview: 'system-map-triad', code: `readonly data = systemMapTriad('berserk');` },
      { id: 'kubernetes', title: 'Kubernetes', preview: 'system-map-k8s', code: `readonly data = systemMapKubernetes();` },
      { id: 'fleet', title: 'Fleet', preview: 'system-map-fleet', code: `readonly data = systemMapFleet();` },
    ],
    api: [
      {
        title: 'eva-system-map',
        rows: [
          r('nodes', 'SystemMapNode[]', 'required', 'Nodes: { id, label, code?, kind?, status?, verdict?, group?, hub?, value?, meta? }.'),
          r('links', 'SystemMapLink[]', '[]', 'Links between node ids.'),
          r('groups', 'SystemMapGroup[] | undefined', 'undefined', 'Groups (clusters).'),
          r('center', 'string | undefined', 'undefined', 'Id of the node drawn as the central plate.'),
          r('plate', 'SystemMapPlate | undefined', 'undefined', 'Info plate: { code?, lines?, title?, result? }.'),
          r('layout', "'auto' | 'triad' | 'clusters' | 'ring'", "'auto'", 'Layout.'),
          r('compact', 'boolean', 'false', 'Compact slabs.'),
          r('animate', 'boolean', 'true', 'Animate state changes.'),
          r('minScale', 'number', '0.62', 'Smallest scale on narrow screens.'),
          r('label', 'string', "''", 'Accessible name.'),
          r('selected', 'string | null', 'null', 'Selected node id (two-way: [(selected)]).'),
          r('nodeSelect', 'output<SystemMapNode | null>', '—', 'A node was selected or cleared.'),
        ],
      },
    ],
  },
  {
    slug: 'table',
    description: 'A table wrapper with horizontal scrolling and the EVA look. You supply thead and tbody.',
    symbols: ['EvaTableComponent'],
    preview: 'table',
    keywords: 'rows columns data grid tabular',
    code: `<eva-table>
  <thead><tr><th>Channel</th><th>Offset</th><th>State</th></tr></thead>
  <tbody>
    <tr><td>LINK 01</td><td class="eu-td-mono">+6.2°</td><td><eva-badge variant="mint">LOCK</eva-badge></td></tr>
  </tbody>
</eva-table>`,
    usage: `import { EvaTableComponent } from '@isawreirecently/eva-ui';

// numbers: add class "eu-td-mono" to the cell
<eva-table><thead>…</thead><tbody>…</tbody></eva-table>`,
    api: [
      {
        title: 'eva-table',
        rows: [
          r('<ng-content>', '—', '—', 'A thead and a tbody. The component wraps them in a scrollable table.'),
          r('.eu-td-mono', 'CSS class', '—', 'On a cell: monospace figures.'),
        ],
      },
    ],
  },
  {
    slug: 'topo-map',
    description: 'A topographic map: 3D on three (lazy) with a 2D fallback, procedural or real terrain, layers, markers, spikes and a full-screen mode.',
    symbols: ['EvaTopoMapComponent', 'EvaTopoFullscreenFooterDirective', 'TopoSurface'],
    preview: 'topo-map',
    keywords: 'terrain 3d three webgl geo dem heightmap contours markers fullscreen',
    code: `<eva-topo-map [surface]="surface" renderer="3d" [height]="420" heading="TOPO" [autoRotate]="true" />`,
    usage: `import { EvaTopoMapComponent, type TopoSurface } from '@isawreirecently/eva-ui';

readonly surface: TopoSurface = {
  type: 'custom',
  seed: 7,
  features: [
    { kind: 'peak', x: -0.3, z: -0.2, radius: 0.45, height: 1 },
    { kind: 'caldera', x: 0.4, z: 0.3, radius: 0.35, height: 0.7 },
  ],
};

// 3D needs WebGL2 and the optional "three" package; otherwise the 2D renderer is used`,
    examples: [
      { id: 'stacked-layers', title: 'Stacked layers', preview: 'topo-map-stack', code: `<eva-topo-map [surface]="surface" [layers]="layers" defaultView="stack" [height]="420" />` },
      { id: '2d-matrix-and-spike', title: '2D matrix and spike', preview: 'topo-map-matrix', code: `readonly surface: TopoSurface = matrix;   // number[][]\n<eva-topo-map [surface]="surface" [spikes]="[{ id: 's1', x: 0.2, z: -0.1, amplitude: 1.35 }]" />` },
      { id: 'flat-surface', title: 'Flat surface', preview: 'topo-map-flat', code: `<eva-topo-map surface="flat" [height]="360" />` },
      {
        id: 'real-terrain-and-fullscreen',
        title: 'Real terrain and fullscreen',
        description: 'DEM tiles (Terrarium) around the Matterhorn; needs a network connection. Not part of the original.',
        preview: 'topo-map-geo',
        code: `readonly surface: TopoSurface = { type: 'geo', lat: 45.9763, lng: 7.6586, radiusKm: 8, tiles: 2 };

<eva-topo-map [surface]="surface" [markers]="markers" unit="M" [elevationRuler]="true" [fullscreen]="true" defaultView="low">
  <ng-template evaTopoFullscreenFooter let-close="close">
    <button type="button" (click)="close()">EXIT</button>
  </ng-template>
</eva-topo-map>`,
      },
    ],
    api: [
      {
        title: 'eva-topo-map',
        rows: [
          r('surface', 'TopoSurface', 'required', "Terrain: 'flat', number[][], or { type: 'grid' | 'custom' | 'geo' | 'tiles' | 'heightmap', … }."),
          r('resolution', 'number', '96', 'Sampling resolution.'),
          r('contourLevels', 'number', '22', 'Number of contour levels.'),
          r('step', 'number | undefined', 'undefined', 'Contour step; overrides contourLevels.'),
          r('unit', 'string', "'M'", 'Elevation unit.'),
          r('waterLevel', 'number | undefined', 'undefined', 'Water level.'),
          r('markers', 'EvaTopoMarker[]', '[]', 'Markers: { id, label, detail?, x?, z?… }.'),
          r('showMarkers', 'boolean', 'true', 'Show markers.'),
          r('zones', 'EvaTopoZone[]', '[]', 'Zones: polygons, circles or sectors.'),
          r('showZones', 'boolean', 'true', 'Show zones.'),
          r('spikes', 'EvaTopoSpike[]', '[]', 'Spikes: { id?, x?, z?, amplitude?, radius? }.'),
          r('showLabels', 'boolean', 'true', 'Show labels.'),
          r('tooltip', "'hover' | 'click' | false", "'hover'", 'How marker tooltips open.'),
          r('selectedMarkerId', 'string | null', 'null', 'Selected marker (two-way).'),
          r('selectMarker', 'output<string | null>', '—', 'Marker selection changed.'),
          r('frame', 'boolean', 'false', 'Draw a frame.'),
          r('heading', 'string', "''", 'Heading.'),
          r('subtitle', 'string', "''", 'Subtitle.'),
          r('height', 'number | string', '520', 'Height.'),
          r('ariaLabel', 'string', "''", 'Accessible name.'),
          r('animate', 'boolean', 'true', 'Animate.'),
          r('elevationRange', '[number, number] | undefined', 'undefined', 'Fixed elevation range.'),
          r('relief', 'number', '1', 'Relief exaggeration.'),
          r('layers', 'EvaTopoLayer[]', '[]', 'Layers: { id, kind: "heatmap" | "grid" | "contours", label?, surface?, offsetY?, relief?, tilt? }.'),
          r('layerGap', 'number', '1.45', 'Gap between layers in the stack view.'),
          r('renderer', "'auto' | '2d' | '3d'", "'auto'", 'Renderer. 3d needs WebGL2 and `three`.'),
          r('view', "'3d' | 'top' | 'low' | 'stack'", "'3d'", 'Camera preset (two-way).'),
          r('defaultView', "'3d' | 'top' | 'low' | 'stack'", "'3d'", 'Initial preset.'),
          r('yaw', 'number', '22', 'Initial yaw, degrees.'),
          r('pitch', 'number | undefined', 'undefined', 'Initial pitch, degrees.'),
          r('autoRotate', 'boolean | number', 'false', 'Rotate; a number is the speed.'),
          r('interactive', 'boolean', 'true', 'Drag and zoom.'),
          r('header', 'false | EvaTopoHeader', 'false', 'Rich header above the map.'),
          r('controls', 'boolean', 'true', 'Camera controls.'),
          r('fullscreen', 'boolean', 'false', 'Add a full-screen button (built on eva-dialog).'),
          r('elevationRuler', 'boolean', 'false', 'Elevation ruler.'),
          r('readouts', 'EvaTopoReadout[]', '[]', 'Readout bars: { label, value, progress?, tone? }.'),
          r('telemetry', 'boolean', 'false', 'Telemetry overlay.'),
          r('footer', 'string', "''", 'Footer text.'),
          r('surfaceLoad', 'output<TopoSurfaceMeta>', '—', 'An asynchronous surface has loaded.'),
          r('surfaceError', 'output<Error>', '—', 'An asynchronous surface failed.'),
          r('[evaTopoFullscreenFooter]', 'ng-template', '—', 'Own footer in full-screen mode; context exposes close().'),
        ],
      },
    ],
  },
];
