/**
 * WGSL-шейдеры пост-обработки EVA-UI (bloom, виньетка, зерно) как строковые константы:
 * библиотечная сборка не импортирует `.wgsl`-файлы.
 *
 * Фрагментные шейдеры (кроме canvas-prefilter, у которого своя вершинная часть) нужно
 * склеивать с {@link EVA_POST_FULLSCREEN_VS_WGSL}.
 * Раскладка bind group 0 у каждого шейдера описана в его JSDoc.
 */

/** Вершинный шейдер полноэкранного треугольника (`vs_main`): UV с v=0 сверху. */
export const EVA_POST_FULLSCREEN_VS_WGSL = `
struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn vs_main(@builtin(vertex_index) vi: u32) -> VsOut {
  var pos = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var uv  = array<vec2f, 3>(vec2f(0.0, 1.0),   vec2f(2.0, 1.0),  vec2f(0.0, -1.0));
  var out: VsOut;
  out.pos = vec4f(pos[vi], 0.0, 1.0);
  out.uv = uv[vi];
  return out;
}
`;

/**
 * Яркостный проход по растру DOM/SVG. Биндинги: 0 uniform `Pre` (knee, chroma, mono), 1 текстура, 2 сэмплер.
 *
 * Яркостный проход по полукратному растру элементов [data-bloom].
 * Modern: в свечение попадают только насыщенные яркие данные (янтарь, киноварь, синий),
 * поэтому серые подписи шкал внутри canvas остаются вне его. Mono: только белые тона
 * по яркости, результат серый.
 */
export const EVA_POST_PREFILTER_WGSL = `
struct Pre {
  knee: vec2f,
  chroma: f32,
  mono: f32,
}
@group(0) @binding(0) var<uniform> pre: Pre;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let c = pow(textureSampleLevel(src, samp, uv, 0.0).rgb, vec3f(2.2));
  let luma = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  if (pre.mono > 0.5) {
    return vec4f(vec3f(luma * smoothstep(pre.knee.x, pre.knee.y, luma)), 1.0);
  }
  let hi = max(c.r, max(c.g, c.b));
  let lo = min(c.r, min(c.g, c.b));
  let w = smoothstep(pre.knee.x, pre.knee.y, hi) * mix(pre.chroma, 1.0, smoothstep(0.04, 0.22, hi - lo));
  return vec4f(c * w, 1.0);
}
`;

/**
 * Яркостный проход для квада `<canvas data-bloom>`; содержит собственную вершинную часть. Биндинги: 0 uniform `CanvasPre` (rect, knee, chroma, mono), 1 текстура, 2 сэмплер.
 *
 * Прямой GPU-to-GPU яркостный проход для `<canvas data-bloom>` (WebGL2 и 2D).
 * Рисует позиционированный текстурированный квад прямо в нулевой уровень bloom,
 * минуя чтение через Canvas2D drawImage(), с теми же порогом и хромой, что в prefilter.
 */
export const EVA_POST_CANVAS_PREFILTER_WGSL = `
struct CanvasPre {
  // нормированные [0..1] x0, y0 (верх-лево) и x1, y1 (низ-право) в пространстве bloom
  rect: vec4f,
  knee: vec2f,
  chroma: f32,
  mono: f32,
}
@group(0) @binding(0) var<uniform> cp: CanvasPre;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
}

@vertex fn vs_main(@builtin(vertex_index) vi: u32) -> VsOut {
  var corners = array<vec2f, 6>(
    vec2f(0.0, 0.0), vec2f(1.0, 0.0), vec2f(0.0, 1.0),
    vec2f(1.0, 0.0), vec2f(1.0, 1.0), vec2f(0.0, 1.0),
  );
  let u = corners[vi];
  let p = mix(cp.rect.xy, cp.rect.zw, u);
  var out: VsOut;
  out.pos = vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  out.uv = u;
  return out;
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let c = pow(textureSampleLevel(src, samp, uv, 0.0).rgb, vec3f(2.2));
  let luma = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  if (cp.mono > 0.5) {
    return vec4f(vec3f(luma * smoothstep(cp.knee.x, cp.knee.y, luma)), 1.0);
  }
  let hi = max(c.r, max(c.g, c.b));
  let lo = min(c.r, min(c.g, c.b));
  let w = smoothstep(cp.knee.x, cp.knee.y, hi) * mix(cp.chroma, 1.0, smoothstep(0.04, 0.22, hi - lo));
  return vec4f(c * w, 1.0);
}
`;

/**
 * 13-тапное понижение. Биндинги: 0 текстура уровня, 1 сэмплер.
 *
 * 13-тапное понижение разрешения (Jimenez, «Next Generation Post Processing in Call of Duty»).
 */
export const EVA_POST_DOWN_WGSL = `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(src));
  let a = textureSampleLevel(src, samp, uv + t * vec2f(-2.0, -2.0), 0.0).rgb;
  let b = textureSampleLevel(src, samp, uv + t * vec2f(0.0, -2.0), 0.0).rgb;
  let c = textureSampleLevel(src, samp, uv + t * vec2f(2.0, -2.0), 0.0).rgb;
  let d = textureSampleLevel(src, samp, uv + t * vec2f(-2.0, 0.0), 0.0).rgb;
  let e = textureSampleLevel(src, samp, uv, 0.0).rgb;
  let f = textureSampleLevel(src, samp, uv + t * vec2f(2.0, 0.0), 0.0).rgb;
  let g = textureSampleLevel(src, samp, uv + t * vec2f(-2.0, 2.0), 0.0).rgb;
  let h = textureSampleLevel(src, samp, uv + t * vec2f(0.0, 2.0), 0.0).rgb;
  let i = textureSampleLevel(src, samp, uv + t * vec2f(2.0, 2.0), 0.0).rgb;
  let j = textureSampleLevel(src, samp, uv + t * vec2f(-1.0, -1.0), 0.0).rgb;
  let k = textureSampleLevel(src, samp, uv + t * vec2f(1.0, -1.0), 0.0).rgb;
  let l = textureSampleLevel(src, samp, uv + t * vec2f(-1.0, 1.0), 0.0).rgb;
  let m = textureSampleLevel(src, samp, uv + t * vec2f(1.0, 1.0), 0.0).rgb;
  var o = e * 0.125;
  o += (a + c + g + i) * 0.03125;
  o += (b + d + f + h) * 0.0625;
  o += (j + k + l + m) * 0.125;
  return vec4f(o, 1.0);
}
`;

/**
 * Сведение пирамиды bloom в одно свечение. Биндинги: 0 uniform `Combine`, 1-5 текстуры уровней 0-4, 6 сэмплер.
 *
 * Складывает пирамиду bloom обратно в одно полукратное свечение: плотное ядро вокруг
 * каждой метки и короткое быстро спадающее гало, как свет панели растекается по тёмному
 * стеклу. Использует аппаратный билинейный 4-тап tent-фильтр (воспроизводит ядро
 * из 9 тапов в 2.25 раза меньшим числом выборок) и одиночные билинейные выборки на уже
 * мягких широких уровнях (всего 14 тапов вместо 45).
 */
export const EVA_POST_COMBINE_WGSL = `
struct Combine {
  weights: vec4f,
  wide: f32,
  pad0: f32,
  pad1: f32,
  pad2: f32,
}
@group(0) @binding(0) var<uniform> comb: Combine;
@group(0) @binding(1) var b0: texture_2d<f32>;
@group(0) @binding(2) var b1: texture_2d<f32>;
@group(0) @binding(3) var b2: texture_2d<f32>;
@group(0) @binding(4) var b3: texture_2d<f32>;
@group(0) @binding(5) var b4: texture_2d<f32>;
@group(0) @binding(6) var samp: sampler;

fn tent4(t: texture_2d<f32>, uv: vec2f) -> vec3f {
  let h = 0.5 / vec2f(textureDimensions(t));
  return (
    textureSampleLevel(t, samp, uv + vec2f(-h.x, -h.y), 0.0).rgb +
    textureSampleLevel(t, samp, uv + vec2f( h.x, -h.y), 0.0).rgb +
    textureSampleLevel(t, samp, uv + vec2f(-h.x,  h.y), 0.0).rgb +
    textureSampleLevel(t, samp, uv + vec2f( h.x,  h.y), 0.0).rgb
  ) * 0.25;
}

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let w = comb.weights;
  let c =
    tent4(b0, uv) * w.x +
    tent4(b1, uv) * w.y +
    tent4(b2, uv) * w.z +
    textureSampleLevel(b3, samp, uv, 0.0).rgb * w.w +
    textureSampleLevel(b4, samp, uv, 0.0).rgb * comb.wide;
  return vec4f(c, 1.0);
}
`;

/**
 * Итоговый световой проход в канвас. Биндинги: 0 uniform `Light`, 1 текстура свечения, 2 сэмплер.
 *
 * Световой слой поверх страницы с mix-blend-mode: screen: чёрный цвет означает
 * «без изменений», поэтому текст он затемнить не может. Работает в половинном разрешении
 * и несёт только bloom и слабую радиальную цветовую кайму (Modern). Плёночное зерно и
 * виньетка живут на фиксированных слоях композитора без нагрузки на GPU, поэтому
 * screen-смешивание обновляется только при реальном изменении bloom.
 */
export const EVA_POST_LIGHT_WGSL = `
struct Light {
  res: vec2f,
  // верх вьюпорта внутри этого канваса (px) и высота вьюпорта (px)
  view: vec2f,
  gain: f32,
  fringe: f32,
  mono: f32,
  pad: f32,
}
@group(0) @binding(0) var<uniform> light: Light;
@group(0) @binding(1) var bloom: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;

@fragment fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  var c: vec3f;
  if (light.fringe > 0.0 && light.mono < 0.5) {
    let centre = vec2f(0.5, (light.view.x + light.view.y * 0.5) / light.res.y);
    let d = (uv - centre) * vec2f(1.0, light.res.y / light.res.x);
    let off = d * length(d) * light.fringe * vec2f(1.0, light.res.x / light.res.y);
    c = vec3f(
      textureSampleLevel(bloom, samp, uv + off, 0.0).r,
      textureSampleLevel(bloom, samp, uv, 0.0).g,
      textureSampleLevel(bloom, samp, uv - off, 0.0).b,
    );
  } else {
    c = textureSampleLevel(bloom, samp, uv, 0.0).rgb;
  }
  c = c * light.gain;
  if (light.mono > 0.5) {
    c = vec3f(dot(c, vec3f(0.2126, 0.7152, 0.0722)));
  }
  // мягкое плечо, затем в sRGB, в котором страница смешивается
  c = pow(vec3f(1.0) - exp(-c), vec3f(1.0 / 2.2));
  return vec4f(c, 1.0);
}
`;
