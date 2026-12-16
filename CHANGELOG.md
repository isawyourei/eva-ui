# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions: [SemVer](https://semver.org/).

## [Unreleased]

### Changed
- Documentation (`README`, `CONTRIBUTING`, `docs/theming`, `NOTICE`) is now in English, with Russian translations in `*.ru.md`. `NOTICE.ru.md` is shipped in the package too.

### Added
- `ci` workflow: types, tests and builds on every pull request and push to `master`.

## [0.1.2] - 2026-12-16

### Changed
- No changes to the library code. First release published from CI through npm trusted publishing (OIDC) with provenance; `0.1.0` was published by hand. `0.1.1` was never published: its CI run failed on tests.

### Fixed
- Unit tests: the `eva-waveform` spec leaked its global `IntersectionObserver` stub (without `unobserve`) into other specs, which made `eva-sync-block` fail on cleanup depending on how files were split between workers. Stubs are now restored after each test and the stub objects have the full API.

## [0.1.0] - 2026-12-16

### Added
- The full set of Evangelion UI components ported to Angular: shell, forms, overlays, charts, sync panels, System Map, Flow, HexField, Waveform, Connectors, Emergency and more.
- TopoMap in 3D on `three` (loaded lazily, optional peer dependency) with a 2D fallback; `geo`, `tiles` and `heightmap` surfaces, procedural terrain; fullscreen mode built on `eva-dialog`.
- WebGPU post-processing layer (bloom, vignette, grain) for the `modern` and `mono` themes; it switches itself off quietly when WebGPU is unavailable.
- Sync simulation (`EvaSyncModel`) and draggable nodes in Flow.
- Sound effects via `EvaSfxService` (off by default).
- `createEvaTheme()` builds a theme from a single colour; `provideEvaTheme()`, `EvaThemeService.setPreset()` and the `EVA_PRESET_CRIMSON` preset.
- `EvaThemeService.previewPreset()` / `cancelPreview()`: show a preset live (for example from a colour picker) without saving it. `setPreset()` commits it.
- `--eu-marker` token and `createEvaTheme({ marker })`: the TopoMap marker colour. Without it the marker on presets gets a colour that contrasts with the accent (white for Crimson).
- `eva-sync-block`: a ready-made sync block (header with a status plate, four readouts, phase plot, scope, offset history) on top of the shared `EvaSyncModel`. Without `model` it creates its own from the `alert` preset.
- `eva-card`: `variant` input (`panel` by default | `episode` | `monolith` | `chamber`) and `vote`, the three Card archetypes of the original. The old `<eva-card heading="…">` look is unchanged. The episode and monolith colours come from `--eu-alert` and the optional `--eu-card-bg` / `--eu-card-ink`.
- A demo site with every component, a theme editor and a token table (`projects/demo`), plus a GitHub Pages publishing workflow.

### Fixed
- A custom preset that is not registered through `provideEvaTheme` (for example one built with `createEvaTheme` at runtime) is now restored after a page reload. Previously only its id was saved, so the theme fell back to the default.
- `eva-level-bars` with `box`: the framed box no longer overflows its container by the width of its padding (`box-sizing: border-box`).
- Leftover hard-coded colours: `--cd-beam` (countdown), the stripe and plates of `eva-hex-field`, `--tm-yellow` and the fallback colours of `eva-topo-map` now come from the `--eu-*` tokens. The TopoMap yellow tone is `--eu-warn`.
- `eva-waveform` (`readout`) and `eva-alert-flash` (`contained`) now work as a bare attribute (`booleanAttribute`).
- `eva-alert-flash`: the word and the "caution" plate of the `alert` variant no longer overlap.
- `eva-flow`: text is no longer selected while dragging nodes.
- `eva-input` / `eva-textarea` (`evaInput`), `eva-field` and the input group: `box-sizing: border-box`, `max-width: 100%`, `min-width: 0`. Fields no longer overflow their column by the width of the padding and border, and stacked fields no longer overlap.
- `eva-waveform` with a header, readout or legend: the framed card no longer overflows its container by the width of its padding (`box-sizing: border-box`).
- `eva-flow` controls: zoom in, zoom out and fit-view are now same-size SVG icons laid out in one row (the text glyphs sat on different baselines).

### Changed
- The package is published to npm as `@isawreirecently/eva-ui` (public, with provenance).
- `EvaTokens` has a new `warn` field (`--eu-warn`). If you build an `EvaTokens` object by hand, add the field.
- The default theme is `original`. Built-in themes: `original`, `modern`, `mono`.
- Component and canvas-skin colours come from the `--eu-*` tokens.
- `--eu-warn` is set explicitly in every built-in theme.
- `NOTICE.md` (attribution to Evangelion UI and the font licences) is now included in the published package.

### Removed
- The built-in `crimson` theme (it is now the `EVA_PRESET_CRIMSON` preset).
