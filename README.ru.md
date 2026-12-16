# @isawreirecently/eva-ui

[![npm](https://img.shields.io/npm/v/@isawreirecently/eva-ui)](https://www.npmjs.com/package/@isawreirecently/eva-ui)
[![license](https://img.shields.io/npm/l/@isawreirecently/eva-ui)](LICENSE)

[English](README.md) · **Русский**

Angular-библиотека компонентов в стиле [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT).
Standalone-компоненты, signals, `OnPush`; формы — через `ControlValueAccessor`.

- Три встроенные темы (`original`, `modern`, `mono`) и свои темы из одного цвета.
- Canvas-компоненты: HexField, Waveform, TopoMap (3D на `three`, 2D как запасной режим).
- Необязательный слой пост-обработки на WebGPU (bloom, виньетка, зерно) для `modern` и `mono`.
- Sync-панели, System Map, Flow, Connectors, графики, оверлеи, тосты, необязательные звуки.

**Демо и документация:** https://isawyourei.github.io/eva-ui/

## Установка

```
npm i @isawreirecently/eva-ui @angular/cdk
```

Нужен Angular 22+. Для 3D-режима TopoMap дополнительно установите `three` (`npm i three`):
это необязательная peer-зависимость, она грузится лениво.

## Подключение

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

## Темы

Встроенные: `original` (по умолчанию), `modern`, `mono` — переключаются через `EvaThemeService.setTheme()`.
Для `modern` и `mono` автоматически включается слой пост-обработки на WebGPU (клавиша `P`, отключение — `?post=0`).
Без WebGPU он тихо выключается.

Свою тему достаточно собрать из одного цвета — остальные токены (`--eu-*`) выводятся от него:

```ts
import { createEvaTheme, provideEvaTheme } from '@isawreirecently/eva-ui';

const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' }); // base: 'original' | 'modern' | 'mono'

// app.config.ts
provideEvaTheme({ default: brand, presets: [brand] });
// или в рантайме: inject(EvaThemeService).setPreset(brand)
```

`EVA_PRESET_CRIMSON` — готовый пресет (чёрно-малиновая палитра). Canvas-компоненты (HexField, Waveform, TopoMap)
перестраивают скин из токенов автоматически. Подробнее — в [docs/theming.ru.md](docs/theming.ru.md).

## Разработка

```
npm ci
npx ng build eva-ui                 # dist/eva-ui
npx ng test eva-ui --watch=false
npx ng serve demo                   # демо-сайт, порт 4300
```

Правила — в [CONTRIBUTING.ru.md](CONTRIBUTING.ru.md).

## Релизы

Пакет публикуется в npm как `@isawreirecently/eva-ui` (публичный). Тег `vX.Y.Z` запускает workflow `publish`:
он гоняет тесты, собирает библиотеку и публикует `dist/eva-ui` через npm trusted publishing (OIDC, без токенов)
с provenance. Версия берётся из тега. История изменений — в [CHANGELOG.md](CHANGELOG.md).
Для локальной разработки в проекте-потребителе можно использовать `npm link` или зависимость `file:`.

## Лицензия

MIT, см. [LICENSE](LICENSE). Порт основан на [Evangelion UI](https://www.ff.bio/ui/evangelion), также распространяемом
под MIT. Атрибуция, лицензии шрифтов (SIL OFL / Apache 2.0) и оговорки про торговые марки — в
[projects/eva-ui/NOTICE.ru.md](projects/eva-ui/NOTICE.ru.md).

Проект не связан с автором оригинального кита и правообладателями «Evangelion».
