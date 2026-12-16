# DEMO_MAP: карта соответствия оригинала (ff.bio/ui/evangelion) и демо eva-ui

Дата разведки: 2026-12-16. Источник: https://www.ff.bio/ui/evangelion (Next.js, рендер на клиенте; страницы сняты headless Chrome `--dump-dom`).
Покрытие: 50 URL — обзор, 5 страниц docs/typeset, индекс компонентов, 42 компонента, индекс блоков, 1 блок.
Код не менялся. Документ — вход для пункта «согласовать карту» (раздел A PLAN.md).

## 1. Структура сайта оригинала

| URL | Что это |
|---|---|
| `/ui/evangelion` | **Overview**: hero («EVANGELION UI», подзаголовок, кнопки `COMPONENTS →` и `INSTALL`) и одна большая панель-дашборд из живых компонентов |
| `/ui/evangelion/docs/introduction` | Введение: What it is, What it is built on, How the docs are organized, Principles |
| `/ui/evangelion/docs/installation` | Установка: Quick start (shadcn CLI), алиас `@eva`, from scratch, EvaShell, Vite и др., Post-processing, Manual installation (8 базовых файлов с исходниками) |
| `/ui/evangelion/docs/theming` | Три темы, токены `--eu-*` / `--fx-*`, canvas-скины, выбор темы, post-processing |
| `/ui/evangelion/docs/motion-and-sound` | Такт 500 мс, easing, press/hover, reduced motion, звук (`playSfx`, `setSfxEnabled`) |
| `/ui/evangelion/typeset` | Типографика по темам: панель управления (Measure, Heading/Body/Mono font, Size, Leading, Flow, Shuffle) и образец статьи |
| `/ui/evangelion/components` | Индекс: 42 компонента по 5 категориям, карточки `NN · Категория · Название · кандзи` |
| `/ui/evangelion/components/<slug>` | 42 страницы компонентов (формат в п. 3) |
| `/ui/evangelion/blocks` | Индекс блоков (один блок, номер 43) |
| `/ui/evangelion/blocks/sync-block` | Страница блока в формате страницы компонента |

## 2. Каркас оригинала (то, что нужно воспроизвести)

- **Шапка**: логотип `弐拾六 EVA-UI`; навигация `Docs · Components · Blocks · Typeset · Overview`; поиск `Search… ⌘K`; **FX** — селектор темы (`Original / Modern / Mono`) и переключатель `Post-processing`.
- **Левый сайдбар** (разделы сворачиваются, активный отмечен `▶`):
  - SECTIONS: Docs, Components, Blocks, Typeset, Overview.
  - GETTING STARTED: Introduction, Installation, Theming, Motion and Sound, Typeset.
  - COMPONENTS (42): сквозной список `NN · Название · кандзи` в порядке нумерации (не по алфавиту и не по категориям).
- **Правая колонка** «On this page» (TOC по заголовкам, подпункты для примеров, подсветка активного).
- **Pager** внизу: предыдущая/следующая страница по порядку сайдбара; такие же стрелки возле заголовка.
- **Заголовок страницы компонента**: номер (`01`), название, кандзи (`折畳隔壁`), строка описания.
- Тема сохраняется в cookie `eva-theme`, поддерживается `?theme=modern|mono`.

## 3. Формат страницы компонента

1. Заголовок + описание.
2. Вкладки **Preview / Code** + кнопка `COPY CODE`.
3. **Installation**: вкладки `CLI / Manual`; `pnpm / npm / bun`; команда `shadcn add .../r/eva-<slug>.json` с `COPY`; примечание «Copies only this component…».
4. **Usage**: блок кода `tsx` с `COPY`.
5. **Examples** (есть не у всех): подзаголовки-примеры, у каждого превью и код.
6. **API Reference**: таблица `PROP / TYPE / DEFAULT / DESCRIPTION`.
7. Pager (пред./след.) и TOC справа.

Простые компоненты (Inputs, Display, Overlay, Navigation) — без Examples: Installation, Usage, API Reference. Телеметрия — с Examples.

## 4. Сводка компонентов (номер → slug → наш селектор)

Категория · № · slug · название · кандзи · Examples у оригинала → наш компонент в `projects/eva-ui`.

**Inputs (9)**
- 10 `button` Button 操作釦 · примеры: Button variants → `button[evaButton]`
- 12 `checkbox` Checkbox 検査項目 → `eva-checkbox`
- 21 `input` Input & Textarea 入力欄 → `input[evaInput]`, `textarea[evaInput]`
- 26 `radio` Radio Group 選択器 → `eva-radio-group`, `eva-radio`
- 27 `segmented-control` Segmented Control 切替盤 → `eva-segmented`
- 28 `select` Select 割当選択 → `eva-select`
- 29 `slider` Slider 調整器 → `eva-slider`
- 30 `switch` Switch 開閉器 → `eva-switch`
- 40 `toggle-group` Toggle Group 回路群 → `eva-toggle-group`

**Display (7)**
- 01 `accordion` Accordion 折畳隔壁 → `eva-accordion`, `eva-accordion-item`
- 02 `alert` Alert 警戒通達 · Nominal, Emergency → `eva-alert`
- 09 `badge` Badge 識別標章 · Status variants → `eva-badge`
- 11 `card` Card 表示盤 (3 архетипа: episode / monolith / chamber, `data-vote`) → `eva-card`
- 13 `collapsible` Collapsible 機密開示 → `eva-collapsible`
- 31 `stat-tile` Stat Tile 数値 · Bare / Key and value / Alert → `eva-stat-tile`
- 32 `status-plate` Status Plate 状態 · Bare / With secondary text → `eva-status-plate`

**Overlay (8)**
- 03 `alert-dialog` Alert Dialog 緊急確認 → `eva-alert-dialog`
- 04 `alert-flash` Alert Flash 警報閃光 · Danger with a tag / Alert slow and centred / Emergency marquee → `eva-alert-flash`
- 16 `dialog` Dialog 設定窓 → `eva-dialog`
- 17 `emergency-hex` Emergency Hex 警告板 · Default / Custom word, size, tone / Lit, without grain → `eva-emergency-hex`
- 18 `emergency` Emergency 非常事態 · Trigger button / Custom label, message, code → `eva-emergency`
- 25 `popover` Popover 詳細照会 → `[evaPopover]`, `eva-popover-panel`
- 39 `toast` Toast 速報通知 → `eva-toast-outlet`
- 41 `tooltip` Tooltip 注釈標 → `[evaTooltip]`, `eva-tooltip-panel`

**Navigation (1)**
- 37 `tabs` Tabs 画面切替 → `eva-tabs`, `eva-tab`

**Telemetry (17)**
- 05 `area-chart` 面積図 · Stacked / Expanded / Single series, step curve → `eva-area-chart`
- 06 `bar-chart` 棒図 · Highlighted columns / Warn and alert thresholds / Range toggle and tags → `eva-bar-chart`
- 07 `line-chart` 線図 · Limit and alarm / Two series with dots / Step curve with status → `eva-line-chart`
- 08 `hex-field` 六角場 · Bare / Title only / Breach / Spread exponential / Spread from real progress → `eva-hex-field`
- 14 `connectors` 神経接続 · Default / No border lines / Absolute lines only / No text / Coupling / Coupling on autoplay / Autoplay → `eva-connectors`
- 15 `countdown` 活動限界 · Internal reserve / External power / Final seconds → `eva-countdown`
- 19 `flow` Logic Flow 論理回路 · Two stacks, one line taken → `eva-flow`
- 20 `waveform` 波形 · Bare / Header, readout, legend / Custom colours and axis → `eva-waveform`
- 22 `progress` 進捗棒 · Bare / Indeterminate, small / Custom readout / Fully dressed → `eva-progress`
- 23 `meter` 計器 · Bare / Segmented / Units and ticks / Fully dressed → `eva-meter`
- 24 `level-bars` 水位柱 · Bare / Threshold without line / Fully dressed → `eva-level-bars`
- 33 `phase-plot` 位相収束 · Bare / Shared model with tile and plate → `eva-phase-plot`
- 34 `scope` 基準波形 · Bare / Lost, with the alarm → `eva-scope`
- 35 `offset-strips` 偏差履歴 · Bare / Controlled, custom tags → `eva-offset-strips`
- 36 `system-map` 系統図 · Triad berserk / Kubernetes / Fleet → `eva-system-map`
- 38 `table` Table 戦術一覧 → `eva-table`
- 42 `topo-map` Topographic Map 地形図 · Stacked layers / 2D matrix and spike / Flat surface → `eva-topo-map`

**Blocks (1)**
- 43 `sync-block` Sync Block 同期 (сценарии LOCKED/DRIFTING/LOST, SPREAD, PLATES; `EvaSyncBlock` + `useSyncModel`) → отдельного компонента в библиотеке нет: есть `EvaSyncModel` (`lib/sync`) и сборка в разделе demo `sync`. Нужно решить, делать ли `eva-sync-block` в библиотеке.

## 5. Соответствие «старые разделы демо → страницы оригинала»

| Раздел демо (сейчас) | Куда уходит |
|---|---|
| `intro` | `docs/introduction` + `docs/installation` (команды Angular вместо shadcn) |
| `themes` | `docs/theming` (+ наш редактор темы и таблица токенов, см. п. 6) |
| `forms` | Inputs + Display (по страницам) |
| `overlays` | Overlay + Navigation |
| `content` | Display / Navigation / Table |
| `data` | Telemetry: графики, meter, progress, level-bars, table |
| `sync` | Telemetry: phase-plot, scope, offset-strips, stat-tile, status-plate + Blocks/sync-block |
| `diagrams` | Telemetry: system-map, flow, connectors, topo-map |
| `fields` | Telemetry: hex-field, waveform, countdown |
| `alerts` | Overlay: alert-flash, emergency, emergency-hex, alert |
| `sound` | `docs/motion-and-sound` |

## 6. Что есть у нас, но нет в оригинале (сохраняем)

- Редактор темы, таблица токенов, пресеты (`createEvaTheme`, `EVA_PRESET_CRIMSON`) → расширение страницы Theming либо отдельная страница в «Getting started».
- TopoMap 3D/geo/heightmap и fullscreen — в оригинале 3D есть, но geo/tiles/heightmap и fullscreen это наше → отдельные Examples на странице `topo-map`.
- Пост-обработка (`EvaPostLayer`, `EvaPostService`, клавиша `P`, `?post=0`) → переключатель в шапке (как FX) + раздел в Installation/Theming.
- `eva-field`, `eva-multi-select`, `[evaOverlayTheme]`, `EvaTokens` (`parseEvaColor`, `readEvaTokens`) — в оригинале нет; в демо показать как «Extras» внутри Theming/Installation, в основной нумерации 1–42 не участвуют.

## 7. Отличия, которые надо учесть при переносе

- **Установка**: у оригинала shadcn registry (копирование исходников), у нас npm-пакет `@isawyourei/eva-ui` (Angular). Вместо вкладки `CLI / Manual` — `npm / pnpm / bun` и `Manual` (подключение стилей/шрифтов); вместо `tsx` — Angular-шаблоны (`html`) и `ts`.
- **API Reference**: у оригинала это свойства React, у нас `input()/output()` Angular; таблицы писать заново по нашим компонентам (источник — исходники библиотеки, не оригинал).
- **Темы**: у оригинала `data-theme="amber|modern|mono"`, у нас `original | modern | mono` + пресеты; в шапке FX оставить Original/Modern/Mono, пресеты вынести на Theming. Сохранить `data-theme-btn="<id>"` на кнопках тем.
- **Текст**: язык демо английский (пункт плана); кандзи и номера `01–43` берутся из оригинала как есть.
- **Известные баги из блока B PLAN.md** проявятся на новых страницах: аккордеон (3+ элемент), Card (не похож на оригинал — у оригинала 3 архетипа), Flow (выделение текста при drag), Waveform (ползунок), Alert Flash (рассинхрон текста и полосы), ошибки консоли «message channel closed» (скорее всего, расширение браузера, а не код).

## 8. Предлагаемая маршрутизация демо

Хэш-роутинг сохраняем (хостинг на GitHub Pages), структура как у оригинала:

```
#/                      Overview (hero + дашборд)
#/docs/introduction
#/docs/installation
#/docs/theming          (+ редактор темы, токены, пресеты)
#/docs/motion-and-sound (+ звук)
#/typeset
#/components            индекс
#/components/<slug>     42 страницы
#/blocks
#/blocks/sync-block
```

Один универсальный шаблон страницы компонента (заголовок, Preview/Code, Installation, Usage, Examples, API, pager, TOC) + данные по каждому компоненту в одном файле каталога; превью — отдельные компоненты с ленивой загрузкой.

## 9. Решения пользователя (2026-12-16)

1. `eva-sync-block` — **делаем в библиотеке** (`projects/eva-ui`, на базе `EvaSyncModel`; это осознанное исключение из «не менять библиотеку без необходимости»).
2. Страницы **Typeset** и **Overview** — **делаем** (в общем объёме работ, порядок — в плане ниже).
3. Поиск **⌘K** — **нужен** (по заголовкам страниц и компонентам; источник — каталог страниц демо).
4. Тема — **оставляем наш** `localStorage` `eva-ui:theme` (cookie `eva-theme` и `?theme=` не повторяем).
5. Тексты docs — **переписываем своими словами** под Angular, оригинал — только референс структуры.
