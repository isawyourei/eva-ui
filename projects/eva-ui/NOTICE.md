# Sources and licences

**English** · [Русский](NOTICE.ru.md)

## Evangelion UI (basis of the port)

The styles (`styles/evangelion*.css`), shaders (GLSL, WGSL), sync model, layout and component logic were ported from
**Evangelion UI** (a React kit, https://www.ff.bio/ui/evangelion; the site names the account https://x.com/spaces_sc; the
name of the copyright holder is not given on the site).

The original is licensed under **MIT**. This is stated explicitly on the documentation page
(https://www.ff.bio/ui/evangelion/docs/installation, section License): "Evangelion UI is released under the MIT License.
You can copy, modify, and use these components freely in personal, open-source, and commercial projects."
The same is stated in the header of the `EvaShell` source (`License: MIT`).

The original licence text with the copyright holder's name is **not published** together with the sources (the registry
has no separate `LICENSE` file). For that reason the `LICENSE` of this package links to the original and keeps the
attribution to its author. This library is an independent Angular port and is **not affiliated with, or endorsed by,
the author of the original**.

## Trademarks

"Evangelion" and related names are trademarks of their respective owners (Khara, Inc. and others). The library is a
stylisation of the interface in the spirit of the visual language of the series; it contains no material from the series
and is not affiliated with the rights holders. This is not legal advice: if you use it commercially, assess the risks
related to the name yourself.

## Fonts

The fonts in `fonts/files/` are Google Fonts families under the **SIL Open Font License 1.1**. The licence texts and
copyright lines are in `fonts/licenses/`.

| Family | Copyright |
| --- | --- |
| Archivo | The Archivo Project Authors (Omnibus-Type) |
| Barlow Condensed | The Barlow Project Authors (Jeremy Tribby) |
| Courier Prime | The Courier Prime Project Authors (Alan Dague-Greene) |
| Geist, Geist Mono | The Geist Project Authors (Vercel) |
| League Gothic | The League Gothic Project Authors |
| Newsreader | The Newsreader Project Authors (Production Type) |
| Share Tech Mono | Carrois Type Design, Ralph du Carrois |
| Shippori Mincho B1 | The Shippori Mincho Project Authors (FONTDASU) |

## Other

- `styles/eva-overlay.css` is a copy of `@angular/cdk/overlay-prebuilt.css` (MIT, Google LLC).
- `three` (MIT) is an optional peer dependency, loaded dynamically only for the 3D mode of TopoMap; it is not part of the package.
- The Angular code of the components, the theme presets, `createEvaTheme` and the DEM loaders (based on the publicly
  documented Terrarium format) are original work.
