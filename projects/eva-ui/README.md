# @isawreirecently/eva-ui

**English** · [Русский](#русский)

An Angular component library in the style of [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT).
Standalone components, signals, `OnPush`; forms work through `ControlValueAccessor`.

- Three built-in themes (`original`, `modern`, `mono`) and custom themes built from a single colour.
- Canvas components: HexField, Waveform, TopoMap (3D on `three`, 2D fallback).
- Optional WebGPU post-processing layer (bloom, vignette, grain) for `modern` and `mono`.
- Sync panels, System Map, Flow, Connectors, charts, overlays, toasts, optional sound effects.

Demo and docs: https://isawyourei.github.io/eva-ui/

## Installation

```
npm i @isawreirecently/eva-ui @angular/cdk
```

Angular 22 or newer is required. For the 3D mode of TopoMap also install `three` (`npm i three`):
it is an optional peer dependency and is loaded lazily.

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
A custom theme only needs one colour; the other `--eu-*` tokens are derived from it:

```ts
import { createEvaTheme, provideEvaTheme } from '@isawreirecently/eva-ui';

const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' }); // base: 'original' | 'modern' | 'mono'

// app.config.ts
provideEvaTheme({ default: brand, presets: [brand] });
```

`EVA_PRESET_CRIMSON` is a ready-made preset. Canvas components rebuild their skin from the tokens automatically.

## Links

- Repository, demo and docs: https://github.com/isawyourei/eva-ui
- Changelog: https://github.com/isawyourei/eva-ui/blob/master/CHANGELOG.md

## License

MIT (see `LICENSE`). The port is based on [Evangelion UI](https://www.ff.bio/ui/evangelion), which is also distributed
under MIT. Attribution, font licences (SIL OFL) and trademark remarks are in `NOTICE.md`.
This project is not affiliated with the author of the original kit or with the rights holders of "Evangelion".

---

## Русский

[English](#isawreirecentlyeva-ui) · **Русский**

Angular-библиотека компонентов в стиле [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT).
Standalone-компоненты, signals, `OnPush`; формы — через `ControlValueAccessor`.

- Три встроенные темы (`original`, `modern`, `mono`) и свои темы из одного цвета.
- Canvas-компоненты: HexField, Waveform, TopoMap (3D на `three`, 2D как запасной режим).
- Необязательный слой пост-обработки на WebGPU (bloom, виньетка, зерно) для `modern` и `mono`.
- Sync-панели, System Map, Flow, Connectors, графики, оверлеи, тосты, необязательные звуки.

Демо и документация: https://isawyourei.github.io/eva-ui/

### Установка

```
npm i @isawreirecently/eva-ui @angular/cdk
```

Нужен Angular 22+. Для 3D-режима TopoMap дополнительно установите `three` (`npm i three`):
это необязательная peer-зависимость, она грузится лениво.

### Подключение

Добавьте стили в `angular.json` → `styles`:

```json
"node_modules/@isawreirecently/eva-ui/styles/eva-ui.css"
```

Оберните приложение (shell раздаёт токены темы):

```html
<eva-shell contents> <router-outlet /> </eva-shell>
<eva-toast-outlet />
```

```ts
import { EvaButtonDirective, EvaCardComponent, EvaToastService } from '@isawreirecently/eva-ui';
```

### Темы

Встроенные: `original` (по умолчанию), `modern`, `mono` — переключаются через `EvaThemeService.setTheme()`.
Свою тему достаточно собрать из одного цвета — остальные токены (`--eu-*`) выводятся от него:

```ts
import { createEvaTheme, provideEvaTheme } from '@isawreirecently/eva-ui';

const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' }); // base: 'original' | 'modern' | 'mono'

// app.config.ts
provideEvaTheme({ default: brand, presets: [brand] });
```

`EVA_PRESET_CRIMSON` — готовый пресет. Canvas-компоненты перестраивают скин из токенов автоматически.

### Ссылки

- Репозиторий, демо и документация: https://github.com/isawyourei/eva-ui
- Список изменений: https://github.com/isawyourei/eva-ui/blob/master/CHANGELOG.md

### Лицензия

MIT (см. `LICENSE`). Порт основан на [Evangelion UI](https://www.ff.bio/ui/evangelion), также распространяемом под MIT.
Атрибуция, лицензии шрифтов (SIL OFL) и оговорки про торговые марки — в `NOTICE.md`.
Проект не связан с автором оригинального кита и правообладателями «Evangelion».
