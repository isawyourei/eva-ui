/**
 * Загрузчики DEM для `eva-topo-map`: декодирование Terrarium / Mapbox, математика
 * Web Mercator, склейка тайлов и ресэмплинг в сетку высот. Чистые функции без Angular
 * и без внешних библиотек; сеть и декодирование изображений — через `Image` + canvas,
 * загрузчик пикселей подменяется параметром `loader` (для тестов и SSR).
 */
import { topoGenerateCustomElevation } from './topo-map-terrain';
import type {
  TopoAsyncSurface,
  TopoCustomSurface,
  TopoDemEncoding,
  TopoGeoSurface,
  TopoGridSurface,
  TopoHeightmapSurface,
  TopoSlippyTile,
  TopoSurfaceMeta,
  TopoTileSource,
  TopoTilesSurface,
} from './topo-map-model';

/* ---- константы ------------------------------------------------------------ */

/** Шаблон URL тайлов Terrarium (AWS Open Data) по умолчанию. */
export const TOPO_DEFAULT_TERRARIUM_URL = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
/** Максимум тайлов на сторону при склейке geo-поверхности. */
export const TOPO_MAX_GEO_TILES_PER_AXIS = 8;
/** Длина экватора Земли, м. */
const EARTH_CIRCUMFERENCE_M = 40075016.686;
const DEG = Math.PI / 180;
/** Размер кэша декодированных тайлов (по числу URL). */
const PIXEL_CACHE_LIMIT = 64;

/* ---- типы ----------------------------------------------------------------- */

/** RGBA-пиксели декодированного изображения. */
export interface TopoTilePixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Загрузчик пикселей по URL; должен отклоняться `AbortError` при отмене. */
export type TopoPixelLoader = (url: string, signal?: AbortSignal) => Promise<TopoTilePixels>;

/** Сетка высот с физическим диапазоном и соотношением сторон. */
export interface TopoElevationGrid {
  data: number[][];
  range: [number, number];
  /** cols / rows */
  aspect: number;
}

/** Результат загрузки асинхронной поверхности. */
export interface TopoLoadedSurface extends TopoElevationGrid {
  meta: TopoSurfaceMeta;
}

/** Общие параметры загрузки. */
export interface TopoDemLoadOptions {
  /** Отмена запроса. */
  signal?: AbortSignal;
  /** Подменяемый загрузчик пикселей (по умолчанию `topoLoadImagePixels`). */
  loader?: TopoPixelLoader;
}

/** Метрики geo-поверхности в координатах тайлов. */
export interface TopoGeoMetrics {
  radiusKm: number;
  zoom: number;
  /** Число тайлов на сторону карты мира (2^zoom). */
  n: number;
  /** Полуширина участка в тайлах. */
  halfTiles: number;
  /** Дробные координаты центра в тайлах. */
  cx: number;
  cy: number;
}

/* ---- отмена --------------------------------------------------------------- */

/** Ошибка отмены в формате `AbortError`. */
function abortError(): Error {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

/** Бросает `AbortError`, если сигнал уже сработал. */
function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError();
}

/** Признак ошибки отмены (чтобы не показывать её пользователю). */
export function topoIsAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

/* ---- загрузка изображений ------------------------------------------------- */

const pixelCache = new Map<string, Promise<TopoTilePixels>>();

/** Сбрасывает кэш декодированных тайлов (для тестов). */
export function topoClearPixelCache(): void {
  pixelCache.clear();
}

/** Декодирует изображение по URL в RGBA через `Image` + 2D canvas. */
function decodeImage(url: string): Promise<TopoTilePixels> {
  return new Promise<TopoTilePixels>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = (): void => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('2D canvas context unavailable for DEM decode');
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(0, 0, w, h);
        resolve({ data: px.data, width: w, height: h });
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    };
    img.onerror = (): void => reject(new Error(`Failed to load elevation image: ${url}`));
    img.src = url;
  });
}

/**
 * Загружает и декодирует изображение в пиксели. Результат кэшируется по URL (ошибки —
 * нет); отмена прерывает ожидание вызывающего, но не общий запрос в кэше.
 */
export function topoLoadImagePixels(url: string, signal?: AbortSignal): Promise<TopoTilePixels> {
  throwIfAborted(signal);
  let shared = pixelCache.get(url);
  if (!shared) {
    shared = decodeImage(url).catch((err: unknown) => {
      pixelCache.delete(url);
      throw err;
    });
    pixelCache.set(url, shared);
    if (pixelCache.size > PIXEL_CACHE_LIMIT) {
      const oldest = pixelCache.keys().next().value;
      if (oldest !== undefined) pixelCache.delete(oldest);
    }
  }
  if (!signal) return shared;
  const pending = shared;
  return new Promise<TopoTilePixels>((resolve, reject) => {
    const onAbort = (): void => reject(abortError());
    signal.addEventListener('abort', onAbort, { once: true });
    pending.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (e: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

/* ---- декодирование и Web Mercator ----------------------------------------- */

/**
 * Высота из пикселя: Terrarium `r*256 + g + b/256 − 32768`, Mapbox
 * `−10000 + (r*65536 + g*256 + b)*0.1`, иначе яркость, растянутая на `grayRange`.
 */
export function topoDecodeDemPixel(
  r: number,
  g: number,
  b: number,
  encoding: 'grayscale' | TopoDemEncoding,
  grayRange: readonly [number, number],
): number {
  if (encoding === 'terrarium') return r * 256 + g + b / 256 - 32768;
  if (encoding === 'mapbox') return -10000 + (r * 65536 + g * 256 + b) * 0.1;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return grayRange[0] + lum * (grayRange[1] - grayRange[0]);
}

/** Дробные координаты тайла `[x, y]` Web Mercator для точки на зуме `z`. */
export function topoLatLngToTileXY(lat: number, lng: number, z: number): [number, number] {
  const n = 2 ** z;
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const fx = ((lng + 180) / 360) * n;
  const latRad = clampedLat * DEG;
  const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return [fx, fy];
}

/** Подбор зума (2..14) так, чтобы участок `±radiusKm` занимал ~`tilesPerAxis` тайлов. */
export function topoPickGeoZoom(lat: number, radiusKm: number, tilesPerAxis = 1.15): number {
  const cosLat = Math.max(0.15, Math.cos(Math.max(-85, Math.min(85, lat)) * DEG));
  const circ = EARTH_CIRCUMFERENCE_M * cosLat;
  const desiredTiles = Math.max(0.85, Math.min(6, tilesPerAxis));
  const targetTileMeters = (Math.max(0.25, radiusKm) * 2000) / desiredTiles;
  const z = Math.round(Math.log2(Math.max(1, circ / targetTileMeters)));
  return Math.max(2, Math.min(14, z));
}

/** Метрики geo-поверхности: зум, центр и полуширина в тайлах (с защитой от разгона числа тайлов). */
export function topoGeoMetrics(geo: TopoGeoSurface): TopoGeoMetrics {
  const radiusKm = Math.max(0.25, geo.radiusKm ?? 12);
  let zoom =
    geo.zoom !== undefined
      ? Math.max(2, Math.min(14, Math.round(geo.zoom)))
      : topoPickGeoZoom(geo.lat, radiusKm, geo.tiles ?? 1.2);
  const cosLat = Math.max(0.15, Math.cos(Math.max(-85, Math.min(85, geo.lat)) * DEG));
  while (zoom > 2) {
    const tileMeters = (EARTH_CIRCUMFERENCE_M * cosLat) / 2 ** zoom;
    if ((radiusKm * 2000) / tileMeters <= TOPO_MAX_GEO_TILES_PER_AXIS - 1) break;
    zoom--;
  }
  const n = 2 ** zoom;
  const tileMeters = (EARTH_CIRCUMFERENCE_M * cosLat) / n;
  const halfTiles = (radiusKm * 1000) / tileMeters;
  const [cx, cy] = topoLatLngToTileXY(geo.lat, geo.lng, zoom);
  return { radiusKm, zoom, n, halfTiles, cx, cy };
}

/** Подставляет `{z}`, `{x}`, `{y}` в шаблон URL. */
export function topoFillTileUrl(template: string, z: number, x: number, y: number): string {
  return template.replace(/\{z\}/g, String(z)).replace(/\{x\}/g, String(x)).replace(/\{y\}/g, String(y));
}

/* ---- билинейная выборка --------------------------------------------------- */

/** Билинейная интерполяция по четырём углам. */
function bilerp(a: number, b: number, c: number, d: number, dx: number, dy: number): number {
  return a + (b - a) * dx + (c - a) * dy + (a - b - c + d) * dx * dy;
}

/** Билинейный ресэмплинг сетки в `outRows × outCols`; вырожденная (<2×2) сетка даёт нули. */
export function topoResampleElevation(grid: readonly (readonly number[])[], outRows: number, outCols: number): number[][] {
  const srcR = grid.length;
  const srcC = grid[0]?.length ?? 0;
  if (srcR < 2 || srcC < 2) return Array.from({ length: outRows }, () => Array.from({ length: outCols }, () => 0));
  const at = (r: number, c: number): number => grid[r]?.[c] ?? 0;
  const out: number[][] = [];
  for (let r = 0; r < outRows; r++) {
    const v = outRows > 1 ? (r / (outRows - 1)) * (srcR - 1) : 0;
    const r0 = Math.floor(v);
    const r1 = Math.min(srcR - 1, r0 + 1);
    const tz = v - r0;
    const row: number[] = [];
    for (let c = 0; c < outCols; c++) {
      const u = outCols > 1 ? (c / (outCols - 1)) * (srcC - 1) : 0;
      const c0 = Math.floor(u);
      const c1 = Math.min(srcC - 1, c0 + 1);
      row.push(bilerp(at(r0, c0), at(r0, c1), at(r1, c0), at(r1, c1), u - c0, tz));
    }
    out.push(row);
  }
  return out;
}

/* ---- geo ------------------------------------------------------------------ */

/**
 * Скачивает и бесшовно склеивает DEM-тайлы вокруг `(lat, lng)`, затем билинейно
 * сэмплирует квадратную сетку `sampleSize × sampleSize` (по умолчанию 128..256 по числу тайлов).
 */
export async function topoSampleGeoElevation(
  surface: TopoGeoSurface,
  sampleSize?: number,
  options: TopoDemLoadOptions = {},
): Promise<TopoElevationGrid & { zoom: number; tileCount: number }> {
  const { signal } = options;
  const loader = options.loader ?? topoLoadImagePixels;
  const { zoom, n, halfTiles, cx, cy } = topoGeoMetrics(surface);
  const template = surface.tileUrl ?? TOPO_DEFAULT_TERRARIUM_URL;
  const encoding = surface.encoding ?? 'terrarium';

  const txMin = Math.floor(cx - halfTiles);
  const txMax = Math.floor(cx + halfTiles);
  const tyMin = Math.max(0, Math.floor(cy - halfTiles));
  const tyMax = Math.min(n - 1, Math.floor(cy + halfTiles));

  const tileMap = new Map<string, TopoTilePixels>();
  const jobs: Promise<void>[] = [];
  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let tx = txMin; tx <= txMax; tx++) {
      const wx = ((tx % n) + n) % n;
      const url = topoFillTileUrl(template, zoom, wx, ty);
      jobs.push(
        loader(url, signal).then((px) => {
          tileMap.set(`${tx},${ty}`, px);
        }),
      );
    }
  }
  await Promise.all(jobs);
  throwIfAborted(signal);

  const first = tileMap.values().next().value as TopoTilePixels | undefined;
  const tileW = first?.width ?? 256;
  const tileH = first?.height ?? 256;
  const outSize =
    sampleSize ?? Math.min(256, Math.max(128, Math.round(Math.max(txMax - txMin + 1, tyMax - tyMin + 1) * 96)));

  const gray: readonly [number, number] = [0, 1000];
  const globalPixel = (ix: number, iy: number): number => {
    const rawTx = Math.floor(ix / tileW);
    const rawTy = Math.floor(iy / tileH);
    const tx = Math.max(txMin, Math.min(txMax, rawTx));
    const ty = Math.max(tyMin, Math.min(tyMax, rawTy));
    const tile = tileMap.get(`${tx},${ty}`);
    if (!tile) return 0;
    const lx = rawTx < txMin ? 0 : rawTx > txMax ? tileW - 1 : ((ix % tileW) + tileW) % tileW;
    const ly = rawTy < tyMin ? 0 : rawTy > tyMax ? tileH - 1 : ((iy % tileH) + tileH) % tileH;
    const idx = (ly * tile.width + lx) * 4;
    return topoDecodeDemPixel(tile.data[idx] ?? 0, tile.data[idx + 1] ?? 0, tile.data[idx + 2] ?? 0, encoding, gray);
  };

  const rows: number[][] = [];
  let minM = Infinity;
  let maxM = -Infinity;
  const xStart = cx - halfTiles;
  const yStart = cy - halfTiles;
  const span = halfTiles * 2;
  const div = Math.max(1, outSize - 1);
  for (let r = 0; r < outSize; r++) {
    const row: number[] = [];
    const gy = (yStart + (r / div) * span) * tileH - 0.5;
    const iy0 = Math.floor(gy);
    const dy = gy - iy0;
    for (let c = 0; c < outSize; c++) {
      const gx = (xStart + (c / div) * span) * tileW - 0.5;
      const ix0 = Math.floor(gx);
      const dx = gx - ix0;
      const val = bilerp(
        globalPixel(ix0, iy0),
        globalPixel(ix0 + 1, iy0),
        globalPixel(ix0, iy0 + 1),
        globalPixel(ix0 + 1, iy0 + 1),
        dx,
        dy,
      );
      row.push(val);
      if (val < minM) minM = val;
      if (val > maxM) maxM = val;
    }
    rows.push(row);
  }
  return { data: rows, range: [Math.round(minM), Math.round(maxM)], aspect: 1, zoom, tileCount: tileMap.size };
}

/* ---- heightmap ------------------------------------------------------------ */

/** Декодирует картинку-карту высот (серую или RGB-DEM) в сетку `sampleSize × sampleSize`. */
export async function topoSampleHeightmapImage(
  surface: TopoHeightmapSurface,
  sampleSize = 128,
  options: TopoDemLoadOptions = {},
): Promise<TopoElevationGrid> {
  const loader = options.loader ?? topoLoadImagePixels;
  const px = await loader(surface.src, options.signal);
  throwIfAborted(options.signal);
  const encoding = surface.encoding ?? 'grayscale';
  const grayRange: [number, number] = surface.range ?? [0, 1000];
  const at = (ix: number, iy: number): number => {
    const idx = (iy * px.width + ix) * 4;
    return topoDecodeDemPixel(px.data[idx] ?? 0, px.data[idx + 1] ?? 0, px.data[idx + 2] ?? 0, encoding, grayRange);
  };
  const div = Math.max(1, sampleSize - 1);
  const rows: number[][] = [];
  let minV = Infinity;
  let maxV = -Infinity;
  for (let r = 0; r < sampleSize; r++) {
    const v = (r / div) * (px.height - 1);
    const y0 = Math.floor(v);
    const y1 = Math.min(px.height - 1, y0 + 1);
    const dy = v - y0;
    const row: number[] = [];
    for (let c = 0; c < sampleSize; c++) {
      const u = (c / div) * (px.width - 1);
      const x0 = Math.floor(u);
      const x1 = Math.min(px.width - 1, x0 + 1);
      const val = bilerp(at(x0, y0), at(x1, y0), at(x0, y1), at(x1, y1), u - x0, dy);
      row.push(val);
      if (val < minV) minV = val;
      if (val > maxV) maxV = val;
    }
    rows.push(row);
  }
  return {
    data: rows,
    range: encoding === 'grayscale' ? grayRange : [Math.round(minV), Math.round(maxV)],
    aspect: 1,
  };
}

/* ---- склейка тайлов ------------------------------------------------------- */

/** Опции склейки готовых сеток. */
export interface TopoCombineOptions {
  range?: [number, number];
  tileResolution?: number;
  seamBlend?: number;
}

/**
 * Бесшовно склеивает матрицу сеток `rows × cols` в одну: каждый тайл приводится к
 * общему разрешению, общие границы усредняются, швы по желанию растушёвываются косинусом.
 * Пустые тайлы (`null`) дают нули. Пустой вход — нулевая сетка 2×2.
 */
export function topoCombineElevationTiles(
  tileGrids: readonly (readonly (readonly (readonly number[])[] | null | undefined)[])[],
  options: TopoCombineOptions = {},
): TopoElevationGrid & { cols: number; rows: number } {
  const rows = tileGrids.length;
  const cols = rows > 0 ? Math.max(...tileGrids.map((r) => r.length), 0) : 0;
  if (rows === 0 || cols === 0) {
    return { data: [[0, 0], [0, 0]], range: options.range ?? [0, 500], cols: 1, rows: 1, aspect: 1 };
  }

  let baseH = 0;
  let baseW = 0;
  outer: for (const row of tileGrids) {
    for (const g of row) {
      if (g && g.length >= 2 && (g[0]?.length ?? 0) >= 2) {
        baseH = g.length;
        baseW = g[0]?.length ?? 0;
        break outer;
      }
    }
  }
  const maxDim = Math.max(rows, cols);
  const autoRes = Math.max(24, Math.min(128, Math.floor(384 / maxDim)));
  const fixed = options.tileResolution ? Math.max(8, Math.min(128, Math.round(options.tileResolution))) : null;
  const tileH = fixed ?? Math.max(8, Math.min(autoRes, baseH || autoRes));
  const tileW = fixed ?? Math.max(8, Math.min(autoRes, baseW || autoRes));

  const strideR = tileH - 1;
  const strideC = tileW - 1;
  const outH = rows * strideR + 1;
  const outW = cols * strideC + 1;
  const sumBuf = new Float64Array(outH * outW);
  const cntBuf = new Uint8Array(outH * outW);

  const normalized: (number[][] | null)[][] = [];
  for (let tr = 0; tr < rows; tr++) {
    const rowNorm: (number[][] | null)[] = [];
    for (let tc = 0; tc < cols; tc++) {
      const raw = tileGrids[tr]?.[tc];
      const g = raw && raw.length >= 2 ? topoResampleElevation(raw, tileH, tileW) : null;
      rowNorm.push(g);
      if (!g) continue;
      const rOff = tr * strideR;
      const cOff = tc * strideC;
      for (let r = 0; r < tileH; r++) {
        const srcRow = g[r] ?? [];
        for (let c = 0; c < tileW; c++) {
          const v = srcRow[c] ?? NaN;
          if (Number.isFinite(v)) {
            const idx = (rOff + r) * outW + cOff + c;
            sumBuf[idx] = (sumBuf[idx] ?? 0) + v;
            cntBuf[idx] = (cntBuf[idx] ?? 0) + 1;
          }
        }
      }
    }
    normalized.push(rowNorm);
  }

  const data: number[][] = [];
  for (let r = 0; r < outH; r++) {
    const row: number[] = [];
    for (let c = 0; c < outW; c++) {
      const cnt = cntBuf[r * outW + c] ?? 0;
      row.push(cnt > 0 ? (sumBuf[r * outW + c] ?? 0) / cnt : 0);
    }
    data.push(row);
  }

  const blendW = Math.max(0, Math.min(Math.floor(Math.min(strideR, strideC) / 2), Math.round(options.seamBlend ?? 0)));
  if (blendW > 0) {
    const bump = (r: number, c: number, delta: number): void => {
      const line = data[r];
      if (line && c >= 0 && c < outW) line[c] = (line[c] ?? 0) + delta;
    };
    for (let tc = 1; tc < cols; tc++) {
      const seamC = tc * strideC;
      for (let r = 0; r < outH; r++) {
        const tr = Math.min(rows - 1, Math.floor(r / strideR));
        const left = normalized[tr]?.[tc - 1];
        const right = normalized[tr]?.[tc];
        if (!left || !right) continue;
        const lr = r - tr * strideR;
        const half = ((right[lr]?.[0] ?? 0) - (left[lr]?.[tileW - 1] ?? 0)) * 0.5;
        for (let k = 1; k <= blendW; k++) {
          const w = 0.5 * (1 + Math.cos((Math.PI * k) / (blendW + 1)));
          bump(r, seamC - k, half * w);
          bump(r, seamC + k, -half * w);
        }
      }
    }
    for (let tr = 1; tr < rows; tr++) {
      const seamR = tr * strideR;
      for (let c = 0; c < outW; c++) {
        const tc = Math.min(cols - 1, Math.floor(c / strideC));
        const top = normalized[tr - 1]?.[tc];
        const bot = normalized[tr]?.[tc];
        if (!top || !bot) continue;
        const lc = c - tc * strideC;
        const half = ((bot[0]?.[lc] ?? 0) - (top[tileH - 1]?.[lc] ?? 0)) * 0.5;
        for (let k = 1; k <= blendW; k++) {
          const w = 0.5 * (1 + Math.cos((Math.PI * k) / (blendW + 1)));
          if (seamR - k >= 0) bump(seamR - k, c, half * w);
          if (seamR + k < outH) bump(seamR + k, c, -half * w);
        }
      }
    }
  }

  let minV = Infinity;
  let maxV = -Infinity;
  for (const row of data) {
    for (const v of row) {
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }
  const range: [number, number] = options.range ?? [
    Math.round(Number.isFinite(minV) ? minV : 0),
    Math.round(Number.isFinite(maxV) ? maxV : 500),
  ];
  return { data, range, cols, rows, aspect: cols / rows };
}

/* ---- tiles ---------------------------------------------------------------- */

/** Признак слиппи-тайла `{ z, x, y }`. */
export function topoIsSlippyTile(t: TopoTileSource): t is TopoSlippyTile {
  return (
    typeof t === 'object' &&
    t !== null &&
    !Array.isArray(t) &&
    !('type' in t) &&
    typeof (t as Partial<TopoSlippyTile>).z === 'number' &&
    typeof (t as Partial<TopoSlippyTile>).x === 'number' &&
    typeof (t as Partial<TopoSlippyTile>).y === 'number'
  );
}

/** Признак тайла из объекта с дискриминатором `type`. */
function hasType<T extends string>(t: TopoTileSource, type: T): boolean {
  return typeof t === 'object' && t !== null && !Array.isArray(t) && 'type' in t && t.type === type;
}

/** Приводит `tiles` к матрице `[row][col]`; слиппи-тайлы раскладываются по реальным x/y. */
export function topoNormalizeTileLayout(spec: TopoTilesSurface): (TopoTileSource | null)[][] {
  const tiles = spec.tiles;
  if (!Array.isArray(tiles) || tiles.length === 0) return [];
  const head = tiles[0];
  if (Array.isArray(head) && typeof head[0] !== 'number') return tiles as TopoTileSource[][];
  const flat = tiles as TopoTileSource[];
  if (spec.cols === undefined && flat.every((t) => topoIsSlippyTile(t))) {
    const slippy = flat as TopoSlippyTile[];
    const minX = Math.min(...slippy.map((s) => s.x));
    const maxX = Math.max(...slippy.map((s) => s.x));
    const minY = Math.min(...slippy.map((s) => s.y));
    const maxY = Math.max(...slippy.map((s) => s.y));
    const cols = Math.min(TOPO_MAX_GEO_TILES_PER_AXIS, maxX - minX + 1);
    const rows = Math.min(TOPO_MAX_GEO_TILES_PER_AXIS, maxY - minY + 1);
    const grid: (TopoTileSource | null)[][] = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => null),
    );
    for (const s of slippy) {
      const r = s.y - minY;
      const c = s.x - minX;
      const line = grid[r];
      if (line && c >= 0 && c < cols) line[c] = s;
    }
    return grid;
  }
  const cols = Math.max(1, Math.round(spec.cols ?? Math.ceil(Math.sqrt(flat.length))));
  const rows = Math.ceil(flat.length / cols);
  const grid: (TopoTileSource | null)[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: (TopoTileSource | null)[] = [];
    for (let c = 0; c < cols; c++) row.push(flat[r * cols + c] ?? null);
    grid.push(row);
  }
  return grid;
}

/** Нужна ли тайлу сеть (`geo`, `heightmap`, слиппи-тайл). */
export function topoTileSourceIsAsync(t: TopoTileSource | null): boolean {
  return t !== null && (topoIsSlippyTile(t) || hasType(t, 'geo') || hasType(t, 'heightmap'));
}

/** Загружает и склеивает тайлы `TopoTilesSurface` в одну непрерывную сетку. */
export async function topoSampleTilesElevation(
  spec: TopoTilesSurface,
  options: TopoDemLoadOptions = {},
): Promise<TopoElevationGrid & { cols: number; rows: number }> {
  const layout = topoNormalizeTileLayout(spec);
  const rows = layout.length;
  const cols = rows > 0 ? Math.max(...layout.map((r) => r.length), 0) : 0;
  const maxDim = Math.max(1, rows, cols);
  const perTileRes = Math.max(24, Math.min(128, Math.round(spec.tileResolution ?? Math.floor(320 / maxDim))));

  const resolve = async (tile: TopoTileSource | null): Promise<number[][] | null> => {
    if (!tile) return null;
    if (topoIsSlippyTile(tile)) {
      const url = topoFillTileUrl(tile.tileUrl ?? TOPO_DEFAULT_TERRARIUM_URL, tile.z, tile.x, tile.y);
      const res = await topoSampleHeightmapImage(
        { type: 'heightmap', src: url, encoding: tile.encoding ?? 'terrarium' },
        perTileRes,
        options,
      );
      return res.data;
    }
    if (typeof tile === 'function') return topoGenerateCustomElevation({ type: 'custom', sample: tile }, perTileRes).data;
    if (Array.isArray(tile)) return tile;
    switch (tile.type) {
      case 'geo':
        return (await topoSampleGeoElevation(tile, perTileRes, options)).data;
      case 'heightmap':
        return (await topoSampleHeightmapImage(tile, perTileRes, options)).data;
      case 'custom':
        return topoGenerateCustomElevation(tile as TopoCustomSurface, perTileRes).data;
      case 'grid':
        return (tile as TopoGridSurface).data;
      default:
        return null;
    }
  };

  const grids = await Promise.all(layout.map((row) => Promise.all(row.map(resolve))));
  throwIfAborted(options.signal);
  return topoCombineElevationTiles(grids, {
    range: spec.range,
    tileResolution: spec.tileResolution,
    seamBlend: spec.seamBlend,
  });
}

/* ---- единая точка входа --------------------------------------------------- */

/** Стабильный ключ асинхронной поверхности: одинаковый вход — одинаковый ключ, смена — перезапуск загрузки. */
export function topoAsyncSurfaceKey(surface: TopoAsyncSurface): string {
  switch (surface.type) {
    case 'geo':
      return `geo:${surface.lat}:${surface.lng}:${surface.radiusKm ?? 12}:${surface.tiles ?? 'auto'}:${surface.zoom ?? 'auto'}:${surface.tileUrl ?? ''}:${surface.encoding ?? 'terrarium'}`;
    case 'heightmap':
      return `hm:${surface.src}:${surface.encoding ?? 'grayscale'}:${surface.range?.join(',') ?? ''}`;
    case 'tiles': {
      try {
        return `tiles:${JSON.stringify(surface)}`;
      } catch {
        return `tiles:${surface.cols ?? 'auto'}:${surface.tileResolution ?? 'auto'}:${surface.seamBlend ?? 0}`;
      }
    }
  }
}

/**
 * Загружает асинхронную поверхность (`geo`, `tiles`, `heightmap`) и возвращает сетку,
 * диапазон, соотношение сторон и мету. `AbortError` — при отмене через `options.signal`.
 */
export async function topoLoadSurface(surface: TopoAsyncSurface, options: TopoDemLoadOptions = {}): Promise<TopoLoadedSurface> {
  throwIfAborted(options.signal);
  if (surface.type === 'geo') {
    const res = await topoSampleGeoElevation(surface, undefined, options);
    return {
      data: res.data,
      range: res.range,
      aspect: res.aspect,
      meta: {
        min: res.range[0],
        max: res.range[1],
        width: res.data[0]?.length ?? 0,
        height: res.data.length,
        source: 'geo',
        zoom: res.zoom,
        tileCount: res.tileCount,
      },
    };
  }
  const res =
    surface.type === 'heightmap'
      ? await topoSampleHeightmapImage(surface, 128, options)
      : await topoSampleTilesElevation(surface, options);
  return {
    data: res.data,
    range: res.range,
    aspect: res.aspect,
    meta: {
      min: res.range[0],
      max: res.range[1],
      width: res.data[0]?.length ?? 0,
      height: res.data.length,
      source: surface.type,
    },
  };
}
