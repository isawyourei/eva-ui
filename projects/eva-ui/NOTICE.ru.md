# Источники и лицензии

[English](NOTICE.md) · **Русский**

## Evangelion UI (основа порта)

Стили (`styles/evangelion*.css`), шейдеры (GLSL, WGSL), модель синхронизации, раскладка и логика компонентов портированы
из **Evangelion UI** (React-кит, https://www.ff.bio/ui/evangelion; на сайте указан аккаунт https://x.com/spaces_sc; имя правообладателя на сайте не названо).

Лицензия оригинала — **MIT**. Это прямо сказано на странице документации
(https://www.ff.bio/ui/evangelion/docs/installation, раздел License): «Evangelion UI is released under the MIT License.
You can copy, modify, and use these components freely in personal, open-source, and commercial projects.»
Это же указано в заголовке исходника `EvaShell` (`License: MIT`).

Оригинальный текст лицензии с именем правообладателя вместе с исходниками **не опубликован** (отдельного файла `LICENSE`
в реестре нет). Поэтому в `LICENSE` этого пакета указана ссылка на оригинал и сохранена атрибуция автору.
Эта библиотека — независимый порт на Angular и **не связана с автором оригинала и не одобрена им**.

## Торговые марки

«Evangelion» и связанные названия — товарные знаки их правообладателей (Khara, Inc. и др.). Библиотека — стилизация
интерфейса в духе визуального языка сериала; она не содержит материалов из сериала и не аффилирована с правообладателями.
Это не юридическая консультация: при коммерческом использовании самостоятельно оцените риски, связанные с названием.

## Шрифты

Шрифты в `fonts/files/` — семейства Google Fonts под **SIL Open Font License 1.1**. Тексты лицензий и строки
авторских прав — в `fonts/licenses/`.

| Семейство | Авторские права |
| --- | --- |
| Archivo | The Archivo Project Authors (Omnibus-Type) |
| Barlow Condensed | The Barlow Project Authors (Jeremy Tribby) |
| Courier Prime | The Courier Prime Project Authors (Alan Dague-Greene) |
| Geist, Geist Mono | The Geist Project Authors (Vercel) |
| League Gothic | The League Gothic Project Authors |
| Newsreader | The Newsreader Project Authors (Production Type) |
| Share Tech Mono | Carrois Type Design, Ralph du Carrois |
| Shippori Mincho B1 | The Shippori Mincho Project Authors (FONTDASU) |

## Прочее

- `styles/eva-overlay.css` — копия `@angular/cdk/overlay-prebuilt.css` (MIT, Google LLC).
- `three` (MIT) — необязательная peer-зависимость, подгружается динамически только для 3D-режима TopoMap и в пакет не входит.
- Angular-код компонентов, темы-пресеты, `createEvaTheme`, загрузчики DEM (по общедоступному формату Terrarium) — собственные.
