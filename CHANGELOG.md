# Changelog

Формат — [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии — [SemVer](https://semver.org/lang/ru/).

## [Unreleased]

### Added
- Полный набор компонентов порта Evangelion UI: shell, формы, оверлеи, графики, sync-панели, System Map, Flow, HexField, Waveform, Connectors, Emergency и др.
- TopoMap в 3D на `three` (подгружается лениво, необязательная peer-зависимость) с 2D-режимом как запасным; поверхности `geo`, `tiles`, `heightmap`, процедурный рельеф; полноэкранный режим на `eva-dialog`.
- Слой пост-обработки на WebGPU (bloom, виньетка, зерно) для тем `modern` и `mono`; тихо отключается без WebGPU.
- Симуляция синхронизации (`EvaSyncModel`), перетаскивание узлов во Flow.
- Звуки `EvaSfxService` (по умолчанию выключены).
- `createEvaTheme()` — своя тема из одного цвета; `provideEvaTheme()`, `EvaThemeService.setPreset()`, пресет `EVA_PRESET_CRIMSON`.
- Токен `--eu-marker` и параметр `createEvaTheme({ marker })`: цвет маркера TopoMap. Без него маркер на пресетах получает цвет, контрастный к акценту (у Crimson — белый).
- `eva-sync-block` — готовый блок синхронизации (шапка с плашкой, четыре показателя, фазовая диаграмма, осциллограф, история смещений) на общей `EvaSyncModel`; без `model` создаёт собственную из пресета `alert`.
- Демо-сайт со всеми компонентами, редактором темы и таблицей токенов (`projects/demo`), workflow публикации на GitHub Pages.

### Fixed
- `eva-alert-flash`: слово и плашка «caution» варианта `alert` больше не перекрывают друг друга.
- `eva-flow`: при перетаскивании узлов не выделяется текст.

### Changed
- Тема по умолчанию — `original`. Встроенные темы: `original`, `modern`, `mono`.
- Цвета компонентов и canvas-скинов берутся из токенов `--eu-*`.
- `--eu-warn` явно задан во всех встроенных темах.

### Removed
- Встроенная тема `crimson` (теперь пресет `EVA_PRESET_CRIMSON`).
