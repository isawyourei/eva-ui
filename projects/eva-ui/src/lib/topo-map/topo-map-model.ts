/**
 * Модель карты рельефа (`eva-topo-map`): типы данных и чистые функции
 * (ресэмплинг сетки высот, выборка, индексы изолиний, геометрия маркеров,
 * пиков и зон, цвета). Без Angular и без WebGL.
 *
 * Нормированная плоскость: `x` и `z` в [-1..1]; +X — восток, −Z — север.
 * Строка сетки 0 — север (z = −1), столбец 0 — запад (x = −1).
 */

import { topoGenerateCustomElevation } from './topo-map-terrain';

/* ---- типы ----------------------------------------------------------------- */

/** Тон акцента: маркер, зона, пик. */
export type TopoTone = 'red' | 'blue' | 'yellow' | 'amber' | 'mint';
/** Пресет камеры 3D: общий вид, сверху, низкий, стопка слоёв. */
export type TopoViewPreset = '3d' | 'top' | 'low' | 'stack';
/** Вид плавающего слоя. */
export type TopoLayerKind = 'heatmap' | 'grid' | 'contours';
/** Тип процедурной формы рельефа. */
export type TopoTerrainFeatureKind = 'peak' | 'ridge' | 'caldera' | 'basin' | 'plateau';
/** Форма маркера (в 2D рисуется ромбом, кольцом или точкой). */
export type TopoMarkerShape = 'octahedron' | 'diamond' | 'pin' | 'ring';
/** Форма зоны, если не заданы `points`. */
export type TopoZoneShape = 'polygon' | 'circle' | 'radial';

/** Двумерная сетка высот `[row][col]`, север сверху, запад слева. */
export interface TopoGridSurface {
  type: 'grid';
  data: number[][];
  /** Физический диапазон [min, max]; по данным, если не задан. */
  range?: [number, number];
}

/** Процедурная поверхность: матрица или функция `(x, z) => высота`. */
/** Процедурная форма рельефа (кальдера, хребет, пик, впадина, плато). */
export interface TopoTerrainFeature {
  kind: TopoTerrainFeatureKind;
  /** Нормированный X в [-1..1]. */
  x: number;
  /** Нормированный Z в [-1..1]. */
  z: number;
  /** Высота (глубина для basin) в единицах поверхности или 0..1, если <= 1.5. */
  height: number;
  /** Радиус основания в нормированной плоскости (по умолчанию 0.35). */
  radius?: number;
  /** Угол хребта в градусах. */
  angle?: number;
  /** Вытянутость хребта (по умолчанию 2.8). */
  aspect?: number;
  /** Ширина кромки кальдеры 0.1..0.8 (по умолчанию 0.32). */
  rim?: number;
}

export interface TopoCustomSurface {
  type: 'custom';
  /** Зерно детерминированного шума (по умолчанию 1). */
  seed?: number;
  /** Полуширина участка в км; для перевода `radiusKm` зон (по умолчанию 12). */
  radiusKm?: number;
  /** Шероховатость 0..1 (по умолчанию 0.48). */
  roughness?: number;
  /** Октавы шума 1..6 (по умолчанию 5). */
  octaves?: number;
  /** Декларативные формы рельефа. */
  features?: TopoTerrainFeature[];
  data?: number[][];
  sample?: (x: number, z: number) => number;
  range?: [number, number];
}

/** Кодировка RGB-пикселей DEM-тайла. */
export type TopoDemEncoding = 'terrarium' | 'mapbox';

/**
 * Реальный рельеф Земли: DEM-тайлы (Terrarium / Mapbox) вокруг точки, склеиваются
 * и ресэмплятся в сетку. Грузится асинхронно по сети через `Image` (нужен CORS на тайлах).
 */
export interface TopoGeoSurface {
  type: 'geo';
  lat: number;
  lng: number;
  /** Полуширина квадрата в км (по умолчанию 12). */
  radiusKm?: number;
  /** Желаемое число тайлов на сторону для склейки (1..6). */
  tiles?: number;
  /** Явный зум Web Mercator (2..14); иначе подбирается по `radiusKm` и `tiles`. */
  zoom?: number;
  /** Шаблон URL тайла с `{z}`, `{x}`, `{y}`; по умолчанию AWS Terrarium. */
  tileUrl?: string;
  /** Кодировка пикселей (по умолчанию `terrarium`). */
  encoding?: TopoDemEncoding;
}

/** Явный слиппи-тайл Web Mercator для `TopoTilesSurface`. */
export interface TopoSlippyTile {
  z: number;
  x: number;
  y: number;
  tileUrl?: string;
  encoding?: TopoDemEncoding;
}

/** Источник одного тайла в `TopoTilesSurface`. */
export type TopoTileSource =
  | TopoSlippyTile
  | TopoGeoSurface
  | TopoCustomSurface
  | TopoHeightmapSurface
  | TopoGridSurface
  | number[][]
  | ((x: number, z: number) => number);

/** Бесшовная склейка N тайлов (матрица `[row][col]` или плоский массив) в одну поверхность. */
export interface TopoTilesSurface {
  type: 'tiles';
  /** Матрица `[row][col]` (с севера на юг, с запада на восток) или плоский массив. */
  tiles: TopoTileSource[][] | TopoTileSource[];
  /** Число столбцов для плоского массива (для слиппи-тайлов выводится по x/y). */
  cols?: number;
  /** Физический диапазон [min, max]; по данным, если не задан. */
  range?: [number, number];
  /** Разрешение одного тайла до склейки (24..128). */
  tileResolution?: number;
  /** Ширина косинусной растушёвки швов в отсчётах (по умолчанию 0). */
  seamBlend?: number;
}

/** Карта высот из изображения: оттенки серого либо RGB-кодировка DEM. */
export interface TopoHeightmapSurface {
  type: 'heightmap';
  src: string;
  /** Физический диапазон для серых карт (по умолчанию [0, 1000]). */
  range?: [number, number];
  /** Кодировка пикселей (по умолчанию `grayscale`). */
  encoding?: 'grayscale' | TopoDemEncoding;
}

/** Источник рельефа: сетка, матрица, процедурная форма, плоскость или асинхронная загрузка (geo / tiles / heightmap). */
export type TopoSurface =
  | TopoGridSurface
  | TopoCustomSurface
  | TopoGeoSurface
  | TopoTilesSurface
  | TopoHeightmapSurface
  | number[][]
  | 'flat';

/** Поверхность, которая грузится асинхронно: `geo`, `tiles` или `heightmap`. */
export type TopoAsyncSurface = TopoGeoSurface | TopoTilesSurface | TopoHeightmapSurface;

/** Мета загруженной асинхронной поверхности (output `surfaceLoad`). */
export interface TopoSurfaceMeta {
  /** Минимальная высота, единицы поверхности. */
  min: number;
  /** Максимальная высота. */
  max: number;
  /** Число столбцов сетки. */
  width: number;
  /** Число строк сетки. */
  height: number;
  /** Откуда загружено. */
  source: 'geo' | 'tiles' | 'heightmap';
  /** Зум Web Mercator, если источник — `geo`. */
  zoom?: number;
  /** Число скачанных тайлов, если источник — `geo`. */
  tileCount?: number;
}

/** Тип-страж: поверхность грузится асинхронно и до загрузки не имеет данных. */
export function topoIsAsyncSurface(surface: TopoSurface): surface is TopoAsyncSurface {
  return (
    typeof surface === 'object' &&
    !Array.isArray(surface) &&
    (surface.type === 'geo' || surface.type === 'tiles' || surface.type === 'heightmap')
  );
}

/** Точка на карте. Координаты в нормированной плоскости. */
export interface EvaTopoMarker {
  id: string;
  label: string;
  /** Вторая строка подсказки. */
  detail?: string;
  /** Нормированный X в [-1..1] (+X — восток). */
  x?: number;
  /** Нормированный Z в [-1..1] (−Z — север). */
  z?: number;
  tone?: TopoTone;
  shape?: TopoMarkerShape;
  /** Смещение над рельефом в единицах поверхности (3D). */
  altitude?: number;
  /** Закрепляет маркер, если не задано управляемое выделение. */
  locked?: boolean;
}

/** Пик сигнала: пятно с радиусом, рисуется в 2D кругом. */
export interface EvaTopoSpike {
  id?: string;
  x?: number;
  z?: number;
  /** Амплитуда в относительных единицах (по умолчанию 1.35). */
  amplitude?: number;
  /** Радиус пятна в нормированной плоскости (по умолчанию 0.24). */
  radius?: number;
  /** Резкость шпиля: меньше — острее (по умолчанию 0.78, 3D). */
  sharpness?: number;
  /** Сопутствующие шпили вокруг основного (по умолчанию true, 3D). */
  harmonics?: boolean;
  /** Вертикальная мерная шкала рядом со спайком (по умолчанию true, 3D). */
  gauge?: boolean;
  tone?: TopoTone;
  label?: string;
}

/** Точка контура зоны: `[x, z]` в нормированной плоскости. */
export type EvaTopoZoneVertex = [number, number];

/** Зона: полигон, круг или радиальный сектор. */
export interface EvaTopoZone {
  id?: string;
  label?: string;
  /** Вершины полигона в нормированной плоскости. */
  points?: EvaTopoZoneVertex[];
  shape?: TopoZoneShape;
  /** Центр круга или сектора. */
  x?: number;
  z?: number;
  /** Радиус в нормированной плоскости. */
  radius?: number;
  /** Радиус в км: переводится через `radiusKm` custom-поверхности (3D). */
  radiusKm?: number;
  /** Скругление углов полигона `points` в нормированных единицах (по умолчанию 0.02, 3D). */
  cornerRadius?: number;
  /** Подсветка по высоте рельефа у границы (по умолчанию true, 3D). */
  contourAware?: boolean;
  /** Число секторов для `radial` (по умолчанию 12). */
  sectors?: number;
  /** Прозрачность заливки 0..1 (по умолчанию 0.34). */
  opacity?: number;
  tone?: TopoTone;
  /** Цвет CSS-hex, перекрывает тон. */
  color?: string;
}

/** Цвет в RGB 0..255. */
export type TopoRgb = readonly [number, number, number];

/** Результат выборки поверхности на сетке `n × n`. */
export interface TopoResolvedSurface {
  cells: number[][];
  min: number;
  max: number;
}

/* ---- сетка и выборка ------------------------------------------------------ */

/** Билинейный ресэмплинг сетки в `rows × cols`. Пустой вход — нулевая сетка. */
export function topoResampleGrid(grid: readonly (readonly number[])[], rows: number, cols: number): number[][] {
  const srcRows = grid.length;
  const srcCols = grid[0]?.length ?? 0;
  const out: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols; c++) {
      if (!srcRows || !srcCols) {
        row.push(0);
        continue;
      }
      const fr = rows > 1 ? (r / (rows - 1)) * (srcRows - 1) : 0;
      const fc = cols > 1 ? (c / (cols - 1)) * (srcCols - 1) : 0;
      const r0 = Math.floor(fr);
      const c0 = Math.floor(fc);
      const r1 = Math.min(srcRows - 1, r0 + 1);
      const c1 = Math.min(srcCols - 1, c0 + 1);
      const tr = fr - r0;
      const tc = fc - c0;
      const at = (rr: number, cc: number): number => grid[rr]?.[cc] ?? 0;
      const top = at(r0, c0) * (1 - tc) + at(r0, c1) * tc;
      const bot = at(r1, c0) * (1 - tc) + at(r1, c1) * tc;
      row.push(top * (1 - tr) + bot * tr);
    }
    out.push(row);
  }
  return out;
}

/**
 * Выборка поверхности в сетку `n × n`. Функция `sample` вызывается в
 * нормированных координатах узлов; матрица ресэмплится билинейно.
 * Диапазон берётся из `range`, иначе из данных; значения зажимаются в него.
 */
export function topoResolveSurface(surface: TopoSurface, n: number): TopoResolvedSurface {
  const size = Math.max(2, Math.round(n));
  let cells: number[][];
  let range: [number, number] | undefined;
  if (surface === 'flat' || topoIsAsyncSurface(surface)) {
    cells = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  } else if (Array.isArray(surface)) {
    cells = topoResampleGrid(surface, size, size);
  } else if (surface.type === 'grid') {
    cells = topoResampleGrid(surface.data, size, size);
    range = surface.range;
  } else if (surface.sample) {
    const fn = surface.sample;
    range = surface.range;
    cells = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => {
        const x = -1 + (2 * c) / (size - 1);
        const z = -1 + (2 * r) / (size - 1);
        const v = fn(x, z);
        return Number.isFinite(v) ? v : 0;
      }),
    );
  } else if (surface.data) {
    range = surface.range;
    cells = topoResampleGrid(surface.data, size, size);
  } else {
    const gen = topoGenerateCustomElevation(surface, size);
    range = gen.range;
    cells = gen.data;
  }

  let min = range?.[0] ?? Infinity;
  let max = range?.[1] ?? -Infinity;
  if (!range) {
    for (const row of cells) for (const v of row) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = 0;
    max = 0;
  }
  if (range) {
    cells = cells.map((row) => row.map((v) => Math.min(max, Math.max(min, v))));
  }
  return { cells, min, max };
}

/** Билинейная выборка высоты в нормированной точке (x, z). */
export function topoSampleAt(cells: readonly (readonly number[])[], x: number, z: number): number {
  const rows = cells.length;
  const cols = cells[0]?.length ?? 0;
  if (!rows || !cols) return 0;
  const fc = ((Math.min(1, Math.max(-1, x)) + 1) / 2) * (cols - 1);
  const fr = ((Math.min(1, Math.max(-1, z)) + 1) / 2) * (rows - 1);
  const c0 = Math.floor(fc);
  const r0 = Math.floor(fr);
  const c1 = Math.min(cols - 1, c0 + 1);
  const r1 = Math.min(rows - 1, r0 + 1);
  const tc = fc - c0;
  const tr = fr - r0;
  const at = (r: number, c: number): number => cells[r]?.[c] ?? 0;
  const top = at(r0, c0) * (1 - tc) + at(r0, c1) * tc;
  const bot = at(r1, c0) * (1 - tc) + at(r1, c1) * tc;
  return top * (1 - tr) + bot * tr;
}

/* ---- изолинии ------------------------------------------------------------- */

/**
 * Индекс полосы изолиний для высоты `h`. С `step` — шаг в физических единицах;
 * иначе делит диапазон на `levels` полос. Результат в [0, полосы − 1].
 */
export function topoBandIndex(
  h: number,
  min: number,
  max: number,
  levels: number,
  step?: number,
): number {
  const span = max - min;
  if (!(span > 0)) return 0;
  if (step && step > 0) return Math.max(0, Math.floor((h - min) / step));
  const bands = Math.max(1, Math.round(levels));
  return Math.min(bands - 1, Math.max(0, Math.floor(((h - min) / span) * bands)));
}

/* ---- геометрия маркеров, пиков и зон -------------------------------------- */

/** Нормированные координаты маркера или null, если не заданы. */
export function topoMarkerPoint(m: EvaTopoMarker): { x: number; z: number } | null {
  if (m.x === undefined || m.z === undefined) return null;
  return { x: m.x, z: m.z };
}

/** Радиус пика в нормированной плоскости (по умолчанию 0.24). */
export function topoSpikeRadius(s: EvaTopoSpike): number {
  return s.radius ?? 0.24;
}

/**
 * Точки контура зоны в нормированной плоскости. Полигон — как есть, круг —
 * 48 точек, радиальный сектор — зубчатый контур с `sectors` выступами.
 * Без `points` и без `x`/`z` возвращает null.
 */
export function topoZonePolygon(zone: EvaTopoZone): EvaTopoZoneVertex[] | null {
  if (zone.points && zone.points.length >= 3) return zone.points;
  if (zone.x === undefined || zone.z === undefined) return null;
  const cx = zone.x;
  const cz = zone.z;
  const r = zone.radius ?? 0.3;
  if (zone.shape === 'radial') {
    const sectors = Math.max(3, Math.round(zone.sectors ?? 12));
    const out: EvaTopoZoneVertex[] = [];
    for (let i = 0; i < sectors * 2; i++) {
      const a = (i / (sectors * 2)) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.82;
      out.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
    }
    return out;
  }
  const seg = 48;
  return Array.from({ length: seg }, (_, i): EvaTopoZoneVertex => {
    const a = (i / seg) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
}

/* ---- цвет ----------------------------------------------------------------- */

/** Разбор `#rrggbb`, `#rgb` или `rgb(r, g, b)`; иначе возвращает `fallback`. */
export function topoParseColor(value: string, fallback: TopoRgb): TopoRgb {
  const v = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const h = hex[1] ?? '';
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }
  const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(v);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return fallback;
}

/** Линейная интерполяция цвета; `t` зажимается в [0, 1]. */
export function topoMixColor(a: TopoRgb, b: TopoRgb, t: number): TopoRgb {
  const k = Math.min(1, Math.max(0, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** CSS-строка `rgba(...)` из цвета и прозрачности. */
export const topoRgba = (c: TopoRgb, alpha = 1): string => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;

/** Плавающий слой над рельефом (только 3D). */
export interface EvaTopoLayer {
  id: string;
  kind: TopoLayerKind;
  /** Подпись в легенде слоёв. */
  label?: string;
  /** Собственная поверхность слоя; по умолчанию базовая. */
  surface?: TopoSurface;
  /** Явная высота слоя; иначе раскладывается автоматически. */
  offsetY?: number;
  /** Рельеф слоя (0 — плоский лист). */
  relief?: number;
  /** Наклон вокруг оси X в градусах. */
  tilt?: number;
  /** Масштаб слоя (1.0, у grid — 0.9). */
  scale?: number;
  /** Число делений: сетка (grid) или полос (heatmap / contours). */
  density?: number;
  /** Прозрачность 0..1. */
  opacity?: number;
  tone?: TopoTone;
  /** Цвет CSS-hex, перекрывает тон. */
  color?: string;
  /** Видимость без удаления из массива (по умолчанию true). */
  visible?: boolean;
}

/** Строка телеметрии в левом нижнем углу. */
export interface EvaTopoReadout {
  label: string;
  value: string;
  /** Доля 0..1 для полосы. */
  progress?: number;
  tone?: TopoTone;
}

/** Заголовок над картой. */
export interface EvaTopoHeader {
  title?: string;
  /** Японская строка заголовка. */
  jp?: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: TopoTone;
}

/** Режим рендера карты. */
export type TopoRendererMode = 'auto' | '2d' | '3d';
