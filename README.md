# @isawyourei/eva-ui

Angular-библиотека компонентов в стиле [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT).
Standalone-компоненты, signals, OnPush; формы — через `ControlValueAccessor`.

## Установка

Пакет лежит в GitHub Packages (приватный). В проекте-потребителе:

1. `.npmrc` рядом с `package.json`:
   ```
   @isawyourei:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```
2. Токен (classic PAT со scope `read:packages`) в переменной окружения `NODE_AUTH_TOKEN`
   (в GitHub Actions для репозиториев той же учётной записи подойдёт `secrets.GITHUB_TOKEN` при доступе пакета к репозиторию).
3. `npm i @isawyourei/eva-ui @angular/cdk`

## Подключение

`angular.json` → `styles`:
```json
"node_modules/@isawyourei/eva-ui/styles/eva-ui.css"
```
Обёртка приложения (раздаёт токены темы):
```html
<eva-shell contents> <router-outlet /> </eva-shell>
<eva-toast-outlet />
```
```ts
import { EvaButtonDirective, EvaCardComponent, EvaToastService } from '@isawyourei/eva-ui';
```
## Темы

Встроенные: `original` (по умолчанию), `modern`, `mono` — переключаются через `EvaThemeService.setTheme()`.
Для `modern` и `mono` автоматически включается слой пост-обработки на WebGPU (клавиша `P`, `?post=0`).

Свою тему достаточно собрать из одного цвета — остальные токены (`--eu-*`) выводятся от него:

```ts
import { createEvaTheme, provideEvaTheme } from '@isawyourei/eva-ui';

const brand = createEvaTheme({ id: 'brand', accent: '#00c8ff' }); // base: 'original' | 'modern' | 'mono'

// app.config.ts
provideEvaTheme({ default: brand, presets: [brand] });
// или в рантайме: inject(EvaThemeService).setPreset(brand)
```

Готовый пример пресета — `EVA_PRESET_CRIMSON` (чёрно-малиновая палитра). Canvas-компоненты (HexField, Waveform, TopoMap)
перестраивают скин из токенов автоматически.

## Лицензия

MIT (см. `LICENSE`). Порт основан на [Evangelion UI](https://www.ff.bio/ui/evangelion), также распространяемом под MIT.
Подробности, шрифты (SIL OFL) и оговорки про торговые марки — в `projects/eva-ui/NOTICE.md`.
Проект не связан с автором оригинала и правообладателями «Evangelion».

## Разработка

```
npm ci
npx ng build eva-ui          # dist/eva-ui
npx ng test eva-ui --watch=false
```

## Релиз

Тег `vX.Y.Z` → workflow `publish` собирает, гоняет тесты и публикует пакет в GitHub Packages
(версия берётся из тега). Для локальной разработки в потребителе можно использовать `npm link` / `file:`.

## Лицензии

См. `projects/eva-ui/NOTICE.md`: порт EVA-UI (MIT), шрифты Google Fonts (OFL/Apache 2.0).
