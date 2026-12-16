# Themes and tokens

**English** · [Русский](theming.ru.md)

The look of every component is set by CSS variables `--eu-*` on the root `eva-shell` (`.eu-shell`).
Changing the theme means changing the values of these variables; components and canvas skins recolour themselves.

## Built-in themes

| Theme | Identifier | `data-theme` | Description |
| --- | --- | --- | --- |
| Original | `original` (default) | `amber` | Amber on black, hard frames, as in the series |
| Modern | `modern` | `modern` | Flat "shadcn" style, yellow accent, enables post-processing |
| Mono | `mono` | `mono` | Pure greys, no tint and no glow, enables post-processing |

```ts
inject(EvaThemeService).setTheme('modern');
```

The choice is remembered in `localStorage` (`eva-ui:theme`); disable it with `provideEvaTheme({ persist: false })`.

## A custom theme from one colour

`createEvaTheme()` derives every token from the accent: surfaces, borders, muted text, glow and the text colour on the
accent (dark on a light accent and vice versa).

```ts
import { createEvaTheme, provideEvaTheme } from '@isawreirecently/eva-ui';

const brand = createEvaTheme({
  id: 'brand',
  label: 'Brand',
  accent: '#00c8ff',      // required, any CSS colour string
  bg: '#02080a',          // optional: defaults to a near-black tinted by the accent
  base: 'original',       // structure: 'original' | 'modern' | 'mono'
  marker: '#ffffff',      // optional: TopoMap marker colour (defaults to a colour contrasting with the accent)
  vars: { glow: 'none' }, // targeted token overrides (without the --eu- prefix)
});

// app.config.ts: default theme
provideEvaTheme({ default: brand, presets: [brand] });

// or at runtime
inject(EvaThemeService).setPreset(brand);
```

`base` decides what the preset inherits besides colours: shapes and fonts (`original`) or the flat style and the
post-processing layer (`modern`, `mono`). If `accent` is not recognised as a colour, `createEvaTheme` throws.

A ready-made example is `EVA_PRESET_CRIMSON` (black and crimson on top of `original`, white map marker).

### `provideEvaTheme` options

| Field | Default | Purpose |
| --- | --- | --- |
| `default` | `'original'` | Theme or preset used until the user picks one |
| `presets` | `[]` | Presets that can be restored from the saved choice by `id` |
| `persist` | `true` | Remember the choice in `localStorage` |

## Tokens

Colours:

| Token | Purpose |
| --- | --- |
| `--eu-bg` | Page background |
| `--eu-surface` | Background of panels and cards |
| `--eu-surface-2` | Second level (panel headers, stripes, hovers) |
| `--eu-accent` | Main colour: frames, active elements, live values |
| `--eu-accent-ink` | Text on the accent background |
| `--eu-accent-hover` | Accent on hover (set by presets; components do not use it yet) |
| `--eu-border` | Main border |
| `--eu-border-soft` | Thin border, dividers |
| `--eu-ink` | Main text |
| `--eu-muted` | Muted text |
| `--eu-mint` | "Normal / success" |
| `--eu-alert` | Alarm, error |
| `--eu-alert-lift` | Dark background under an alarm |
| `--eu-blue` | Second data series on charts |
| `--eu-warn` | Warning (Original and Modern: gold `#d5b465`, Mono: light grey) |
| `--eu-marker` | Optional. Colour of the marker (diamond, callout, frame) on TopoMap for presets. If unset, a colour contrasting with the accent is used (hue rotated by 180°). Built-in themes do not use it |

Glow (a value for `box-shadow` / `filter`):

| Token | Purpose |
| --- | --- |
| `--eu-glow` | Accent glow |
| `--eu-alert-glow` | Alarm glow |

The remaining `--eu-*` variables (for example `--eu-flow-*`, `--eu-beat`, `--eu-ease-out`) are internal parameters of
individual components and should not be changed.

## Canvas components

HexField, Waveform and TopoMap draw on a canvas and do not understand CSS variables. Built-in themes use the static
palettes of the original; presets and any theme with `skinTheme() === 'custom'` build the skin from the tokens
(`readEvaTokens`) and recompute it when the theme changes (`observeEvaTokens`). For your own canvas components you can use
`readEvaTokens`, `mixRgba`, `lighten`, `darken` and `rgbaCss` from the public API.

## Post-processing (Modern and Mono)

The `eva-post-layer` layer is part of `eva-shell` and draws bloom, vignette and grain on WebGPU. It turns on
automatically for themes with `base: 'modern' | 'mono'` when WebGPU is available. The `P` key toggles the layer,
`?post=0` starts without it, and `<eva-shell [post]="false">` removes it entirely. Without WebGPU the layer switches
itself off quietly (one `console.warn`). The engine is loaded lazily and is not part of the `original` theme's bundle.

## Overlays

CDK dialogs, popovers and tooltips are rendered into `body`, outside `eva-shell`. The `evaOverlayTheme` directive carries
the theme, together with the preset variables, over to them: use it on the root element of your own overlays.
