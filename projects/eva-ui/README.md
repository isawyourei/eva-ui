# @isawreirecently/eva-ui

Angular-библиотека компонентов в стиле [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT).
Standalone-компоненты, signals, OnPush; формы — через `ControlValueAccessor`. Три встроенные темы, свои темы из одного цвета, canvas-компоненты (HexField, Waveform, TopoMap в 3D), слой пост-обработки на WebGPU.

## Установка

```
npm i @isawreirecently/eva-ui @angular/cdk
```

Нужен Angular 22+. Для 3D-режима TopoMap дополнительно `npm i three` (необязательная peer-зависимость, грузится лениво).

## Подключение

`angular.json` → `styles`:

```json
"node_modules/@isawreirecently/eva-ui/styles/eva-ui.css"
```

Обёртка приложения (раздаёт токены темы):

```html
<eva-shell contents> <router-outlet /> </eva-shell>
<eva-toast-outlet />
```

```ts
import { EvaButtonDirective, EvaCardComponent, EvaToastService } from '@isawreirecently/eva-ui';
```

## Темы

Встроенные: `original` (по умолчанию), `modern`, `mono` — переключаются через `EvaThemeService.setTheme()`.
Свою тему достаточно собрать из одного цвета — остальные токены (`--eu-*`) выводятся от него:

```ts
import { createEvaTheme, provideEvaTheme } from '@isawreirecently/eva-ui';

const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' }); // base: 'original' | 'modern' | 'mono'

// app.config.ts
provideEvaTheme({ default: brand, presets: [brand] });
```

Готовый пример пресета — `EVA_PRESET_CRIMSON`.

## Ссылки

- Репозиторий, демо и документация: https://github.com/isawyourei/eva-ui
- Список изменений: [CHANGELOG](https://github.com/isawyourei/eva-ui/blob/master/CHANGELOG.md)

## Лицензия

MIT (см. `LICENSE`). Порт основан на [Evangelion UI](https://www.ff.bio/ui/evangelion), также распространяемом под MIT.
Шрифты (SIL OFL), атрибуция и оговорки про торговые марки — в `NOTICE.md`.
Проект не связан с автором оригинала и правообладателями «Evangelion».
