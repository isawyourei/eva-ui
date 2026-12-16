# PLAN: eva-ui

Точка фиксации: 2026-12-16, ветка `master`; демо-сайт и `eva-sync-block` — в коммите после `deea047`.
Библиотека: Angular-порт Evangelion UI (https://www.ff.bio/ui/evangelion), пакет `@isawyourei/eva-ui` v0.1.0 (ещё не опубликован).
Репозиторий: https://github.com/isawyourei/eva-ui (пока приватный).

## Сделано

### Шаг 1. Порт библиотеки
- [x] Все компоненты порта: shell, формы, оверлеи, графики, sync-панели, System Map, Flow, HexField, Waveform, Connectors, Emergency и др.
- [x] Симуляция синхронизации `EvaSyncModel`, перетаскивание узлов во Flow.
- [x] Звуки `EvaSfxService` (по умолчанию выключены).
- [x] TopoMap в 3D на `three` (ленивый `import('three')`, необязательная peer-зависимость), 2D как запасной режим.
- [x] Поверхности TopoMap: `geo`, `tiles`, `heightmap` (Terrarium/Mapbox), процедурный рельеф.
- [x] Полноэкранный режим TopoMap через `eva-dialog` (canvas и WebGL-контекст сохраняются), `evaTopoFullscreenFooter`, `defaultView`, зум колесом после клика.
- [x] Слой пост-обработки WebGPU для `modern` и `mono` (bloom, виньетка, зерно), ленивый движок, тихое отключение без WebGPU, клавиша `P`, `?post=0`.
- [x] `eva-dialog`: входы `fullscreen`, `trapFocus`.
- Коммиты: `4d3622d`, `a967e8f`, `1594899`.

### Шаг 2. Темы и токены
- [x] Тема по умолчанию `original`; встроенные темы `original | modern | mono`.
- [x] Цвета компонентов и canvas-скинов (HexField, Waveform, TopoMap) берутся из токенов `--eu-*`.
- [x] `createEvaTheme()`, `provideEvaTheme()`, `EvaThemeService.setPreset()`, пресет `EVA_PRESET_CRIMSON` (бывшая тема `crimson` — breaking change).
- [x] `--eu-warn` задан явно во всех встроенных темах.
- [x] Необязательный токен `--eu-marker` и `createEvaTheme({ marker })`: цвет маркера TopoMap. Без него — комплементарный к акценту (`topoContrastColor`), у Crimson — белый.
- Коммиты: `76d9605`, `deea047`.

### Шаг 3. Лицензия, демо, документация
- [x] `LICENSE` (MIT), `projects/eva-ui/LICENSE`, `NOTICE.md` с атрибуцией Evangelion UI (MIT по их docs), лицензии 9 шрифтов (OFL), `CHANGELOG.md`, `CONTRIBUTING.md`, README (разделы «Лицензия», «Темы»). Коммит `ab806b9`.
- [x] `docs/theming.md` (темы, `createEvaTheme`, таблицы токенов, canvas-скины, пост-обработка, оверлеи).
- [x] Демо-сайт v1 в `projects/demo`: 11 разделов (`intro`, `themes`, `forms`, `overlays`, `content`, `data`, `sync`, `diagrams`, `fields`, `alerts`, `sound`), навигация по `#/раздел`, редактор темы, таблица токенов, сниппеты, production-конфигурация, `.github/workflows/pages.yml` (только `workflow_dispatch`).
- [x] Исправлен 404 от `SafeUrl` в `eva-emergency-hex` (теперь строка с data URI).

### Проверки на момент фиксации
- `npx tsc --noEmit -p projects/eva-ui/tsconfig.lib.json` — чисто.
- `npx ng build eva-ui`, `npx ng build demo`, `MSYS_NO_PATHCONV=1 npx ng build demo --configuration production --base-href /eva-ui/` — без предупреждений (initial ≈ 748 kB).
- `npx ng test eva-ui --watch=false` — 30 файлов, 164 теста, все прошли.
- Headless Chrome: все 11 разделов открываются, пресеты меняют `--eu-accent`, ошибок в консоли нет.
- Скриншоты и визуальные проверки не делались. Не смотрели глазами: маркеры TopoMap по пресетам, geo-рельеф, fullscreen во всех темах, звук.

## Осталось

## Следующие шаги (для агента)


Состояние на 2026-12-16: демо-сайт переписан (каркас, 4 страницы Docs, 42 компонента, `blocks/sync-block`, Overview, Typeset), `eva-sync-block` добавлен в библиотеку. Сборки dev и production проходят, тесты 166/166, headless-проход по 52 страницам без ошибок. Перед началом прочитать `CLAUDE.md` репозитория (если есть), `DEMO_MAP.md` и разделы «Справка» ниже. Выполнять задачи по порядку; после каждого — сборка и проверки из «Справки». Коммитить только по просьбе.

### Задача 1. Card (блок B)
Цель: `eva-card` должен выглядеть как Card оригинала (https://www.ff.bio/ui/evangelion/components/card). Сейчас это одна универсальная панель (`projects/eva-ui/src/lib/card/eva-card.component.ts`, стили `.eva-card*` в `projects/eva-ui/styles/eva-extra.css`), а у оригинала три архетипа: `episode`, `monolith`, `chamber` и атрибут `data-vote`.
- [x] Прочитать страницу оригинала (WebFetch блокирует домен ff.bio; если не откроется — спросить пользователя про скриншот или текст страницы, не выдумывать вид). Результат свести в короткое описание архетипов.
- [x] Спроектировать API: вход `variant: 'episode' | 'monolith' | 'chamber'` (по умолчанию — сегодняшний вид, чтобы не ломать потребителей), `vote`, слоты/входы заголовка, номера, кандзи — по оригиналу. Показать план пользователю до правок.
- [x] Реализовать компонент и стили на токенах `--eu-*` (никаких жёстких цветов; темы Original/Modern/Mono). Добавить спеки в `projects/eva-ui/src/lib/` и запись в `CHANGELOG.md`.
- [x] Обновить страницу `components/card` в демо: превью по архетипам, Examples, таблица API (`projects/demo/src/app/previews/display.previews.ts`, `projects/demo/src/app/catalog/docs/display.docs.ts`).
- Выполнено 2026-12-16: `variant`/`vote`, стили архетипов из `evangelion.css`, спеки (170 тестов), демо. Оригинал ff.bio не открывался — вид взят из уже перенесённого CSS; сверка — задача 4. `web` бота собирается. Осторожно: `eva-card` используется в вебе бота — `rei-discord-bot/web/src/app/pages/overview.page.ts` и `web/src/styles.less`. Старый вид (`<eva-card heading="…">`) должен остаться по умолчанию; после правки собрать `web` бота и убедиться, что страница Overview выглядит как раньше.

### Задача 2. Мелкие доработки библиотеки (блок B)
- [x] `readout` у `EvaWaveformComponent` и `contained` у `EvaAlertFlashComponent`: добавить `{ transform: booleanAttribute }` (сейчас голый атрибут `contained` не работает). Проверить использование в демо и в вебе бота.
- [x] Страницы Docs: показать `EvaOverlayThemeDirective`, `EvaPostLayerComponent`/`EvaPostService`, `EvaTokens` (`parseEvaColor`, `readEvaTokens`). Выполнено 2026-12-16: на `docs/theming` живые примеры (панели оверлея с директивой и без, состояние `EvaPostService`, таблица `readEvaTokens`, поле `parseEvaColor`).
- [x] Остатки жёстких цветов. Выполнено 2026-12-16: `--cd-beam` строится из `--cd-col`/`--eu-alert`/`--eu-mint`; полоса, табличка и подсветка HexField — `color-mix` от `--eu-accent`/`--eu-bg`; `--tm-yellow` = `--eu-warn` (в Modern/Mono наследуется от темы); `FALLBACK` TopoMap берётся из `EVA_TOKEN_DEFAULTS`. В `EvaTokens` добавлено поле `warn` (`--eu-warn`), жёлтый тон `buildTopoSkin` читает его. Не тронуты: статические палитры `ORIGINAL/MODERN/MONO_SKIN` в скинах — это значения React-кита для встроенных тем.

### Задача 3. Производительность демо
- [x] (792 kB вместо ≈600 — см. итог ниже) Initial-бандл production вырос с 570 до ~860 kB: поиск ⌘K (`site/search.service.ts`) импортирует каталог данных всех компонентов (`catalog/index.ts`) прямо в `main`. Вынести индекс поиска в ленивый чанк (динамический `import()` при первом открытии ⌘K или при первом фокусе на кнопке поиска). Цель — вернуться к ≈600 kB initial. Сделано 2026-12-16: каталог грузится динамическим `import('../catalog')` при ⌘K/наведении на кнопку; initial 864 → 792 kB (main 624 kB). До ≈600 не дошло: остаток — каркас сайта, `site-map`, `component-index`, стили 168 kB; дальше резать нужно отдельно. Проверить: ⌘K по-прежнему находит страницы, примеры и свойства.

### Задача 4. Сверка с оригиналом (нужен доступ к ff.bio)
Тексты страниц и раскладка Overview/Typeset/`sync-block` писались по `DEMO_MAP.md` и коду библиотеки, оригинал вживую не открывался (WebFetch блокирует домен). Если у пользователя есть доступ (скриншоты, сохранённый HTML) — сверить и поправить:
- [ ] Overview: состав и порядок панелей дашборда.
- [ ] Typeset: набор элементов панели (Measure, Heading/Body/Mono font, Size, Leading, Flow, Shuffle) и образец статьи.
- [ ] `blocks/sync-block`: тексты показателей (SYNC RATIO, WORST, DRIFT, LIMIT), сценарии LOCKED/DRIFTING/LOST, SPREAD, PLATES.
- [ ] Заголовки и описания у компонентов 01–42.

### Задача 5. Приёмка пользователем (делает человек, не агент)
- [ ] Просмотреть демо в браузере: `npx ng serve demo` (порт 4300; перед запуском проверить, что порт свободен), страницы canvas-компонентов, TopoMap (3D, geo, fullscreen), пост-обработка в Modern/Mono, исправленный Alert Flash, ползунок Waveform мышью.
- [ ] Закрыть пункты «Проверить» (раздел A) и «Визуальная проверка» (блок B).

### Задача 6. Подготовка к публикации (раздел C) — только по команде пользователя
- [ ] Не начинать без явного «публикуем». Порядок и условия — в разделе C ниже.

### A. Переделать демо-сайт 1в1 как https://www.ff.bio/ui/evangelion (сделано, ждёт приёмки)
Демо воспроизводит структуру оригинала (шапка с FX, сайдбар, TOC, pager, хэш-роутер, поиск ⌘K, 4 страницы Docs, 42 компонента, `blocks/sync-block`, Overview, Typeset). Осталось только пункт «Проверить» (просмотр пользователем) и сверка текстов — см. задачи 4–5 выше.
- [x] Разведка оригинала (2026-12-16, результат — `DEMO_MAP.md`): обойти страницы сайта (главная `/ui/evangelion`, `/docs/...`, `installation` и др.), выписать структуру навигации, список страниц, состав превью, формат блоков «пример + код».
  - Правило экономии токенов: читать страницы через WebFetch по одной,
  - картинки не читать целиком, результат сводить в короткий список.
- [x] Составить карту соответствия «страница оригинала → раздел/компонент демо» (`DEMO_MAP.md`). Вопросы согласованы (п. 9 `DEMO_MAP.md`): sync-block в библиотеку — да; Typeset и Overview — да; поиск ⌘K — да; тема в `localStorage` `eva-ui:theme`; тексты своими словами. Осталось подтвердить порядок работ перед правками кода.
- [x] Переписать каркас демо (шапка с FX, сайдбар, TOC, pager, хэш-роутер, поиск ⌘K, шаблон страницы компонента и каталог данных; 2026-12-16); сохранить `data-theme-btn="<id>"` на кнопках тем (на них опираются проверки).
- [x] Страницы документации: Docs (4 страницы) и 42 компонента (Inputs, Display, Overlay, Tabs, Telemetry) и `blocks/sync-block` (`eva-sync-block` в библиотеке) готовы 2026-12-16; Overview и Typeset тоже готовы (2026-12-16).
- [x] Язык демо сайта - английский
- [x] Сохранить то, чего нет в оригинале и что нужно нам: редактор темы и таблица токенов, пресеты (Theming), TopoMap 3D/geo/fullscreen (пример на странице topo-map), пост-обработка (FX в шапке).
- [ ] Проверить: сборка demo (dev + production с `--base-href /eva-ui/`), headless-проход по страницам без ошибок консоли, затем просмотр пользователем в браузере.
- Ограничения: не менять `projects/eva-ui` без необходимости; не запускать лишние `ng serve` (порт 4300; проверять занятость); headless-скрипты — по правилам CLAUDE.md (`try/finally`, `process.exit(0)`, флаги `--disable-gpu --disable-dev-shm-usage --no-sandbox`, снос `chrome.exe` с `cdp-prof`).

### B. Мелкие доработки библиотеки
- [x] `readout` у `EvaWaveformComponent` и `contained` у `EvaAlertFlashComponent` принимают `boolean` без `booleanAttribute` — выровнять с остальными input'ами (иначе нельзя писать голый атрибут).
- [x] Убрать остатки жёстких цветов — см. задачу 2.
- [x] Показаны в демо: `EvaOverlayThemeDirective`, `EvaPostLayerComponent`/`EvaPostService`, утилиты `EvaTokens` — `docs/theming`.
- [ ] Визуальная проверка пользователем: маркеры TopoMap по пресетам (Crimson — белый, Cyan — оранжевый, Violet — жёлто-зелёный), geo-рельеф, fullscreen.
- [x] У аккордеона не открываются 3 и далее элементы — причина была в демо: 3-й элемент стоял с `[disabled]`; в библиотеке аккордеон работает (проверено headless)
- [x] Блок CARD - вообще не похож на CARD оригинала — см. «Следующие шаги», задача 1
- [x] У FLOW при перетаскивание выделяется текст — `user-select: none` на `.react-flow` (проверено: computed style)
- [ ] У WAVEFORM не работает ползунок — в новом демо не воспроизводится: synthetic pointer-события двигают `phase` +12 → +40 и меняют показание; проверить мышью в браузере
- [x] У  AlertFlash текст ALERT при появление перекрывает полоску и слово "TEST", они не синхонизированы — исправлено в `evangelion-alert-flash.css` (два keyframes без перекрытия); визуально не проверено
- [x] Ошибки из консоли («A listener indicated an asynchronous response… message channel closed»): закрыто 2026-12-16 — это сообщение расширения браузера (слушатель `runtime.onMessage`), не код демо. В headless-прогоне 54 страниц без расширений его нет; остаются только `console.warning` про отсутствие WebGPU-адаптера в headless и verbose-подсказка Chrome про поле пароля вне формы.

### C. Шаг 4. Публикация (только по команде пользователя; публичный репозиторий — когда «прям все перенесли»)
- [ ] Решение пользователя: когда публиковать `0.1.0`; наличие npm-аккаунта/организации `isawyourei` и токена.
- [ ] `projects/eva-ui/package.json`: `publishConfig` → `registry https://registry.npmjs.org`, `access public` (сейчас GitHub Packages).
- [ ] README: убрать инструкции по `.npmrc` для GitHub Packages + на демо сайте
- [ ] `.github/workflows/publish.yml`: токен `NPM_TOKEN`, публикация из `dist/eva-ui`.
- [ ] Сделать репозиторий публичным, включить GitHub Pages, перевести `pages.yml` на триггер push в `master`.
- [ ] Тег `v0.1.0`, публикация.

### D. Бот (`rei-discord-bot`)
- [ ] После публикации заменить в `web/package.json` `file:../../eva-ui/dist/eva-ui` на версию из реестра; в CI (`main.yml`, job `build-web`) убрать зависимость от локального пути.
- [ ] Обновить `ROADMAP.md` (фаза 8: пункты про eva-ui и публикацию пакета отметить `[x]` / поправить формулировку про GitHub Packages) — в этой сессии не обновлялся.
- [ ] Незакоммиченные изменения в репозитории бота (Taiga → eva-ui в `web/src/app/**`, `web/angular.json`, `web/package.json`, `web/src/styles.less`, `app.config.ts` с `provideEvaTheme({ default: EVA_PRESET_CRIMSON, ... })`, `ROADMAP.md`): закоммитить только по просьбе пользователя. Правки `sql/002_*.sql` и `sql/005_*.sql` сделаны пользователем — не откатывать.
- [ ] Taiga сознательно остаётся на лендинге, в `public-header` (dev-вход), `app.ts` (`tui-root`), `app.config.ts`.
- [ ] Бюджет initial-бандла веба (~957–973 kB при предупреждении 900 kB, лимит 1.5 MB) — только предупреждение.

## Справка

- Рабочий каталог библиотеки: `C:\Users\vladp\WebstormProjects\eva-ui`; демо-приложение: проект `demo` (`npx ng serve demo`, порт 4300).
- Сборка/тесты: `npx ng build eva-ui` (→ `dist/eva-ui`), `npx ng test eva-ui --watch=false`, `npx tsc --noEmit -p projects/eva-ui/tsconfig.lib.json` (и `tsconfig.spec.json`).
- В Git Bash для `--base-href /eva-ui/` нужен `MSYS_NO_PATHCONV=1`.
- Коммиты: Conventional Commits на английском, в конце `Co-Authored-By: Claude <noreply@anthropic.com>`. Коммитить и пушить — только по просьбе.
- Лицензия оригинала: Evangelion UI — MIT (https://www.ff.bio/ui/evangelion/docs/installation, раздел License). Шрифты — SIL OFL 1.1. Атрибуция — `projects/eva-ui/NOTICE.md`.
- Временные CDP-скрипты проверки лежат вне репозитория: `C:\Users\vladp\AppData\Local\Temp\eva-cdp-check\` (`cdp-check4.mjs` обходит все разделы демо; порт HTTP 4311, CDP 9333; раздаёт `dist/demo/browser`).
- Токены: `--eu-*` на `.eu-shell[data-theme=...]`; localStorage `eva-ui:theme`, `eva-ui:post`.
- Структура демо: `projects/demo/src/app/` — `site/` (роутер, шапка, сайдбар, TOC, pager, поиск, `site-map.ts`), `pages/` (страницы; `component-page.component.ts` — общий шаблон компонента), `catalog/` (данные страниц: `component-index.ts` — 42 записи, `docs/*.docs.ts` — Usage/Examples/API), `previews/` (живые превью, ленивые чанки; ключи в `registry.ts`). Новый компонент или пример = запись в `catalog/docs/*` + превью в `previews/*` + ключ в `registry.ts`.
- Проверочный headless-скрипт: `C:\Users\vladp\AppData\Local\Temp\eva-cdp-check\cdp-pages.mjs` (обходит все страницы, проверяет поиск ⌘K, темы, Overview, Typeset, sync-block; раздаёт `dist/demo/browser` на порту 4311, CDP 9333; перед запуском — `npx ng build demo`). Лежит вне репозитория, при необходимости пересоздать по правилам CLAUDE.md.
- Проверки после правок: `npx ng build eva-ui`, `npx ng build demo`, `MSYS_NO_PATHCONV=1 npx ng build demo --configuration production --base-href /eva-ui/`, `npx ng test eva-ui --watch=false`, `npx tsc --noEmit -p projects/eva-ui/tsconfig.lib.json`.
