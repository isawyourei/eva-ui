# @isawreirecently/eva-ui

[![npm](https://img.shields.io/npm/v/@isawreirecently/eva-ui)](https://www.npmjs.com/package/@isawreirecently/eva-ui)
[![license](https://img.shields.io/npm/l/@isawreirecently/eva-ui)](LICENSE)

**English** · [Русский](README.ru.md)

An Angular component library in the style of [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT).
Standalone components, signals, `OnPush`; forms work through `ControlValueAccessor`.

- Three built-in themes (`original`, `modern`, `mono`) and custom themes built from a single colour.
- Canvas components: HexField, Waveform, TopoMap (3D on `three`, 2D fallback).
- Optional WebGPU post-processing layer (bloom, vignette, grain) for `modern` and `mono`.
- Sync panels, System Map, Flow, Connectors, charts, overlays, toasts, optional sound effects.

**Demo and docs:** https://isawyourei.github.io/eva-ui/

## Installation

```
npm i @isawreirecently/eva-ui @angular/cdk
```

Angular 22 or newer is required. For the 3D mode of TopoMap also install `three`
(`npm i three`): it is an optional peer dependency and is loaded lazily.

## Setup

Add the stylesheet to `angular.json` → `styles`:

```json
"node_modules/@isawreirecently/eva-ui/styles/eva-ui.css"
```

Wrap the app (the shell hands out the theme tokens):

```html
<eva-shell contents> <router-outlet /> </eva-shell>
<eva-toast-outlet />
```

```ts
import { EvaButtonDirective, EvaCardComponent, EvaToastService } from '@isawreirecently/eva-ui';
```

## Themes

Built-in themes: `original` (default), `modern`, `mono`. Switch with `EvaThemeService.setTheme()`.
`modern` and `mono` enable the WebGPU post-processing layer automatically (toggle with the `P` key, disable with `?post=0`).
Without WebGPU it turns itself off silently.

A custom theme only needs one colour; the other `--eu-*` tokens are derived from it:

```ts
import { createEvaTheme, provideEvaTheme } from '@isawreirecently/eva-ui';

const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' }); // base: 'original' | 'modern' | 'mono'

// app.config.ts
provideEvaTheme({ default: brand, presets: [brand] });
// or at runtime: inject(EvaThemeService).setPreset(brand)
```

`EVA_PRESET_CRIMSON` is a ready-made preset (black and crimson). Canvas components (HexField, Waveform, TopoMap)
rebuild their skin from the tokens automatically. More in [docs/theming.md](docs/theming.md) ([Русский](docs/theming.ru.md)).

## Development

```
npm ci
npx ng build eva-ui                 # dist/eva-ui
npx ng test eva-ui --watch=false
npx ng serve demo                   # demo site on port 4300
```

See [CONTRIBUTING.md](CONTRIBUTING.md) ([Русский](CONTRIBUTING.ru.md)) for the rules.

## Releases

The package is published to npm as `@isawreirecently/eva-ui` (public). Pushing a tag `vX.Y.Z` runs the `publish` workflow:
it runs the tests, builds the library and publishes `dist/eva-ui` through npm trusted publishing (OIDC, no tokens) with
provenance. The version is taken from the tag. See [CHANGELOG.md](CHANGELOG.md) for the history.
For local work in a consumer project you can use `npm link` or a `file:` dependency.

## License

MIT, see [LICENSE](LICENSE). The port is based on [Evangelion UI](https://www.ff.bio/ui/evangelion), which is also
distributed under MIT. Attribution, font licences (SIL OFL / Apache 2.0) and trademark remarks are in
[projects/eva-ui/NOTICE.md](projects/eva-ui/NOTICE.md) ([Русский](projects/eva-ui/NOTICE.ru.md)).

This project is not affiliated with the author of the original kit or with the rights holders of "Evangelion".
