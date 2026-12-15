/**
 * Чистая модель 3D-режима `eva-topo-map`: константы, камера, спайки, SDF зон,
 * разрешение поверхности, слои, выбор уровней контуров. Без Angular, DOM и three.js —
 * всё покрывается юнит-тестами в jsdom.
 */
import { topoGenerateCustomElevation } from './topo-map-terrain';
import type {
  EvaTopoLayer,
  EvaTopoMarker,
  EvaTopoSpike,
  EvaTopoZone,
  TopoSurface,
  TopoTone,
  TopoViewPreset,
  TopoZoneShape,
} from './topo-map-model';
import { topoIsAsyncSurface } from './topo-map-model';

/* ---- константы ------------------------------------------------------------ */

/** Сторона плоскости рельефа в мировых единицах. */
export const TOPO_PLANE_SIZE = 10;
/** Половина стороны плоскости. */
export const TOPO_HALF = TOPO_PLANE_SIZE / 2;
/** Высота рельефа (норма 1) в мировых единицах. */
export const TOPO_RELIEF_UNIT = 1.65;
/** Максимум зон на GPU. */
export const TOPO_MAX_ZONES = 8;
/** Размер текстуры SDF зон. */
export const TOPO_ZONE_SDF_SIZE = 192;
/** Максимум спайков. */
export const TOPO_MAX_SPIKES = 6;
/** Градусы в радианы. */
export const TOPO_DEG = Math.PI / 180;
/** Минимальная дистанция камеры. */
export const TOPO_MIN_DIST = 2.6;
/** Минимальный тангаж. */
export const TOPO_MIN_PITCH = 16 * TOPO_DEG;
/** Максимальный тангаж. */
export const TOPO_MAX_PITCH = 88.5 * TOPO_DEG;
/** Вертикальный FOV камеры, градусы. */
export const TOPO_CAM_FOV_DEG = 38;
/** tan(FOV / 2). */
export const TOPO_TAN_HALF_V = Math.tan(TOPO_CAM_FOV_DEG * 0.5 * TOPO_DEG);

/** Параметры камеры пресетов вида (тангаж в градусах). */
export const TOPO_VIEW_ANGLES: Readonly<Record<TopoViewPreset, { pitch: number; dist: number; targetY: number }>> = {
  '3d': { pitch: 38, dist: 6.4, targetY: 0.25 },
  top: { pitch: 88.5, dist: 6.2, targetY: 0.0 },
  low: { pitch: 22, dist: 5.6, targetY: 0.35 },
  stack: { pitch: 24, dist: 11.4, targetY: 1.75 },
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/* ---- поверхность ---------------------------------------------------------- */

/** Поверхность для 3D: нормированная и физическая высота в точке `[-1..1]`. */
export interface TopoSurface3d {
  /** Высота в долях рельефа (0..1 и чуть выше). */
  normAt: (nx: number, nz: number) => number;
  /** Физическая высота в единицах `unit`. */
  valueAt: (nx: number, nz: number) => number;
  range: [number, number];
  isFlat: boolean;
  /** Соотношение сторон плоскости (cols / rows). */
  aspect: number;
}

/** Плоская поверхность без рельефа. */
function flatSurface3d(range: [number, number]): TopoSurface3d {
  return { normAt: () => 0, valueAt: () => 0, range, isFlat: true, aspect: 1 };
}

/** Поверхность из сетки высот с билинейной выборкой. */
export function topoBuildGridSurface(
  grid: readonly (readonly number[])[],
  explicitRange?: [number, number],
  minFlatSpan = 1,
  aspect?: number,
): TopoSurface3d {
  const rows = grid.length;
  const cols = rows > 0 ? (grid[0]?.length ?? 0) : 0;
  if (rows < 2 || cols < 2) return flatSurface3d(explicitRange ?? [0, 500]);

  let dataMin = Infinity;
  let dataMax = -Infinity;
  for (const row of grid) {
    for (const val of row) {
      if (Number.isFinite(val)) {
        if (val < dataMin) dataMin = val;
        if (val > dataMax) dataMax = val;
      }
    }
  }
  if (!Number.isFinite(dataMin)) {
    dataMin = 0;
    dataMax = 0;
  }
  const rawSpan = dataMax - dataMin;
  const range: [number, number] = explicitRange ?? [Math.round(dataMin), Math.round(dataMax)];
  const normMin = explicitRange ? Math.min(explicitRange[0], dataMin) : dataMin;
  const normMax = explicitRange ? Math.max(explicitRange[1], dataMax) : dataMax;
  const normSpan = Math.max(minFlatSpan, normMax - normMin);
  const isFlat = rawSpan < Math.min(minFlatSpan, 0.001);
  const at = (r: number, c: number): number => grid[r]?.[c] ?? 0;

  const sampleRaw = (nx: number, nz: number): number => {
    const u = clamp((nx + 1) * 0.5, 0, 1) * (cols - 1);
    const v = clamp((nz + 1) * 0.5, 0, 1) * (rows - 1);
    const c0 = Math.floor(u);
    const r0 = Math.floor(v);
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);
    const tx = u - c0;
    const tz = v - r0;
    const a = at(r0, c0);
    const b = at(r0, c1);
    const c = at(r1, c0);
    const d = at(r1, c1);
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  };

  return {
    valueAt: sampleRaw,
    normAt: (nx, nz) => Math.max(0, (sampleRaw(nx, nz) - normMin) / normSpan),
    range,
    isFlat,
    aspect: aspect ?? cols / rows,
  };
}

/** Поверхность из функции `(x, z) => высота`: диапазон оценивается по сетке 17×17. */
export function topoBuildFnSurface(
  fn: (x: number, z: number) => number,
  explicitRange?: [number, number],
): TopoSurface3d {
  let minV = Infinity;
  let maxV = -Infinity;
  for (let r = 0; r <= 16; r++) {
    for (let c = 0; c <= 16; c++) {
      const v = fn((c / 16) * 2 - 1, (r / 16) * 2 - 1);
      if (Number.isFinite(v)) {
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
  }
  if (!Number.isFinite(minV)) {
    minV = 0;
    maxV = 0;
  }
  const span = maxV - minV;
  const isFlat = span < 1e-4;
  const looksNormalized = maxV <= 1.25 && minV >= -0.25 && explicitRange !== undefined;
  const range: [number, number] =
    explicitRange ?? (looksNormalized ? [0, 1000] : [Math.round(minV), Math.round(maxV || 500)]);
  return {
    isFlat,
    range,
    aspect: 1,
    normAt: (nx, nz) => {
      const v = fn(nx, nz);
      if (!Number.isFinite(v) || isFlat) return 0;
      if (looksNormalized) return Math.max(0, v);
      return (v - minV) / Math.max(1e-4, span);
    },
    valueAt: (nx, nz) => {
      const v = fn(nx, nz);
      if (!Number.isFinite(v)) return range[0];
      if (looksNormalized) return range[0] + v * (range[1] - range[0]);
      return v;
    },
  };
}

/**
 * Разбор источника рельефа в поверхность для 3D. `'flat'` получает диапазон по высоте
 * маркеров (`altitude`), если он не задан явно.
 */
export function topoResolveSurface3d(
  surface: TopoSurface,
  explicitRange?: [number, number],
  markers: readonly EvaTopoMarker[] = [],
): TopoSurface3d {
  if (surface === 'flat') {
    const maxAlt = markers.reduce((m, c) => Math.max(m, c.altitude ?? 0), 0);
    const flatMax = maxAlt > 0 ? Math.max(100, Math.ceil((maxAlt * 1.4) / 50) * 50) : 500;
    return flatSurface3d(explicitRange ?? [0, flatMax]);
  }
  if (Array.isArray(surface)) return topoBuildGridSurface(surface, explicitRange, 1e-4);
  // асинхронные поверхности компонент подменяет загруженной сеткой; без данных — плоскость
  if (topoIsAsyncSurface(surface)) return flatSurface3d(explicitRange ?? [0, 500]);
  if (surface.type === 'grid') return topoBuildGridSurface(surface.data, explicitRange ?? surface.range, 1e-4);
  const gen = topoGenerateCustomElevation(surface, 128);
  return topoBuildGridSurface(gen.data, explicitRange ?? gen.range, 15, 1);
}

/** Половины сторон плоскости в мире для соотношения `aspect` (cols / rows). */
export function topoPlaneHalfDims(aspect = 1): [number, number] {
  const safe = clamp(Number.isFinite(aspect) && aspect > 0 ? aspect : 1, 0.25, 4);
  return safe >= 1 ? [TOPO_HALF, TOPO_HALF / safe] : [TOPO_HALF * safe, TOPO_HALF];
}

/* ---- контуры, вода, высоты ------------------------------------------------ */

/**
 * Эффективное число изолиний шейдера: при `step > 0` — `span / step`,
 * иначе `contourLevels`; результат зажат в [4, 64].
 */
export function topoEffectiveContourLevels(span: number, contourLevels: number, step?: number): number {
  if (step !== undefined && step > 0) return clamp(span / step, 4, 64);
  return clamp(contourLevels, 4, 64);
}

/** Нормированный порог воды [0.002..0.95] или -1, если вода выключена. */
export function topoNormalizedWaterLevel(
  waterLevel: number | undefined,
  isFlat: boolean,
  min: number,
  span: number,
): number {
  if (waterLevel === undefined || isFlat) return -1;
  return clamp((waterLevel - min) / span, 0.002, 0.95);
}

/** Перевод высоты маркера в мировые единицы. */
export function topoAltToWorld(alt: number, elevSpan: number, relief: number): number {
  return (alt / elevSpan) * TOPO_RELIEF_UNIT * relief * 1.15;
}

/** Подписи вертикальной линейки высот (5 делений сверху вниз). */
export function topoRulerTicks(elevMax: number, elevSpan: number, unit: string): string[] {
  const steps = 5;
  return Array.from({ length: steps }, (_, i) => {
    const val = Math.round(elevMax - (i / (steps - 1)) * elevSpan);
    return `${val > 0 ? '+' : ''}${val.toLocaleString('en-US')}${unit}`;
  });
}

/* ---- спайки --------------------------------------------------------------- */

/** Спайк в мировых координатах. */
export interface TopoSpike3d {
  wx: number;
  wz: number;
  amplitude: number;
  radiusWorld: number;
  sharpness: number;
  /** 1 — с сопутствующими шпилями, 0 — без. */
  harmonics: number;
  gauge: boolean;
  label?: string;
  tone: TopoTone;
}

/** Приведение спайков пользователя к мировым координатам (до 6). */
export function topoNormalizeSpikes(spikes: readonly EvaTopoSpike[], halfW: number, halfD: number): TopoSpike3d[] {
  return spikes.slice(0, TOPO_MAX_SPIKES).map((sp) => ({
    wx: (sp.x ?? 0) * halfW,
    wz: (sp.z ?? 0) * halfD,
    amplitude: sp.amplitude ?? 1.35,
    radiusWorld: (sp.radius ?? 0.24) * Math.min(halfW, halfD),
    sharpness: sp.sharpness ?? 0.78,
    harmonics: sp.harmonics !== false ? 1 : 0,
    gauge: sp.gauge !== false,
    label: sp.label,
    tone: sp.tone ?? 'red',
  }));
}

/** Высота спайков в мировой точке; повторяет формулу вершинного шейдера. */
export function topoEvalSpikesAt(wx: number, wz: number, spikes: readonly TopoSpike3d[], blend = 1): number {
  if (blend <= 0.0001) return 0;
  let total = 0;
  for (const sp of spikes) {
    const amp = sp.amplitude * blend;
    if (amp <= 0.0001) continue;
    const sig = Math.max(0.12, sp.radiusWorld);
    const sharp = clamp(sp.sharpness, 0.45, 1.4);
    const dx = wx - sp.wx;
    const dz = wz - sp.wz;
    const rMain = Math.hypot(dx * 2.25, dz * 1.15);
    let h = Math.exp(-Math.pow(rMain / (sig * 0.22), sharp));
    h += 0.12 * Math.exp(-Math.hypot(dx, dz) / (sig * 0.78));
    if (sp.harmonics > 0.5) {
      const r1 = Math.hypot((dx + sig * 0.34) * 2.25, (dz - sig * 0.24) * 1.35);
      const r2 = Math.hypot((dx - sig * 0.3) * 2.25, (dz - sig * 0.14) * 1.35);
      const r3 = Math.hypot((dx + sig * 0.18) * 2.15, (dz + sig * 0.26) * 1.35);
      const r4 = Math.hypot((dx - sig * 0.46) * 2.1, (dz + sig * 0.12) * 1.35);
      h += 0.54 * Math.exp(-Math.pow(r1 / (sig * 0.15), sharp));
      h += 0.44 * Math.exp(-Math.pow(r2 / (sig * 0.14), sharp));
      h += 0.34 * Math.exp(-Math.pow(r3 / (sig * 0.14), sharp));
      h += 0.22 * Math.exp(-Math.pow(r4 / (sig * 0.13), sharp));
    }
    total += amp * h;
  }
  return total;
}

/** Кривая извержения спайка за `elapsedSec` секунд: 0 → 1 с коротким «подёргиванием». */
export function topoSpikeEruptionCurve(elapsedSec: number): number {
  if (elapsedSec <= 0) return 0;
  if (elapsedSec < 0.045) return 0.14 * (elapsedSec / 0.045);
  if (elapsedSec < 0.135) {
    const t = (elapsedSec - 0.045) / 0.09;
    return 0.14 + 0.8 * (1 - (1 - t) * (1 - t));
  }
  if (elapsedSec < 0.195) {
    const t = (elapsedSec - 0.135) / 0.06;
    return 0.94 + 0.06 * t;
  }
  return 1;
}

/* ---- зоны и SDF ----------------------------------------------------------- */

/** Зона, готовая к запеканию в SDF. */
export interface TopoZone3d {
  key: string;
  label?: string;
  kind: TopoZoneShape;
  px: number;
  pz: number;
  rad: number;
  polyPts: [number, number][] | null;
  cornerRadius: number;
  sectors: number;
  contourAware: boolean;
  opacity: number;
  tone?: TopoTone;
  color?: string;
  seed: number;
}

/**
 * Приведение зон пользователя к единому виду (до 8). `customRadiusKm` нужен,
 * чтобы переводить `radiusKm` в нормированный радиус.
 */
export function topoResolveZones(
  zones: readonly EvaTopoZone[],
  show: boolean,
  customRadiusKm: number | null = null,
): TopoZone3d[] {
  if (!show) return [];
  return zones.slice(0, TOPO_MAX_ZONES).map((z, idx): TopoZone3d => {
    const key = z.id ?? `zone-${idx}`;
    if (z.points && z.points.length >= 3) {
      const polyPts = z.points.map((p): [number, number] => [p[0], p[1]]);
      const cx = polyPts.reduce((s, p) => s + p[0], 0) / polyPts.length;
      const cz = polyPts.reduce((s, p) => s + p[1], 0) / polyPts.length;
      return {
        key,
        label: z.label,
        kind: 'polygon',
        px: cx,
        pz: cz,
        rad: 0,
        polyPts,
        cornerRadius: Math.max(0, z.cornerRadius ?? 0.02),
        sectors: z.sectors ?? 12,
        contourAware: z.contourAware !== false,
        opacity: z.opacity ?? 0.34,
        tone: z.tone,
        color: z.color,
        seed: idx + 1,
      };
    }
    let rad = z.radius ?? 0.34;
    if (customRadiusKm !== null && z.radiusKm !== undefined) rad = z.radiusKm / customRadiusKm;
    return {
      key,
      label: z.label,
      kind: z.shape === 'radial' ? 'radial' : 'circle',
      px: z.x ?? 0,
      pz: z.z ?? 0,
      rad,
      polyPts: null,
      cornerRadius: 0,
      sectors: z.sectors ?? 12,
      contourAware: z.contourAware !== false,
      opacity: z.opacity ?? 0.34,
      tone: z.tone,
      color: z.color,
      seed: idx + 1,
    };
  });
}

/** Знаковое расстояние до простого полигона (отрицательно внутри), плоскость `[-1..1]`. */
export function topoSdPolygon(px: number, pz: number, pts: readonly (readonly [number, number])[]): number {
  const n = pts.length;
  let minDistSq = Infinity;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (!a || !b) continue;
    const [ax, az] = a;
    const [bx, bz] = b;
    if (az > pz !== bz > pz && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside;
    const ex = bx - ax;
    const ez = bz - az;
    const wx = px - ax;
    const wz = pz - az;
    const denom = ex * ex + ez * ez;
    const t = denom > 1e-10 ? clamp((wx * ex + wz * ez) / denom, 0, 1) : 0;
    const dx = wx - ex * t;
    const dz = wz - ez * t;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  const d = Math.sqrt(minDistSq);
  return inside ? -d : d;
}

/** Знаковое расстояние до зубчатого радиального сектора. */
export function topoSdRadial(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  rad: number,
  sectors: number,
  seed: number,
): number {
  const dx = px - cx;
  const dz = pz - cz;
  const dist = Math.hypot(dx, dz);
  const theta = Math.atan2(dz, dx);
  const normA = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
  const secIdx = Math.floor(normA * sectors);
  const hRaw = Math.sin(secIdx * 12.9898 + seed * 78.233) * 43758.5453;
  const hStep = hRaw - Math.floor(hRaw);
  return dist - rad * (0.76 + 0.3 * hStep);
}

/** Знаковое расстояние до зоны в точке плоскости. */
export function topoZoneSd(z: TopoZone3d, px: number, pz: number): number {
  if (z.kind === 'polygon' && z.polyPts && z.polyPts.length >= 3) {
    return topoSdPolygon(px, pz, z.polyPts) - z.cornerRadius;
  }
  if (z.kind === 'radial') return topoSdRadial(px, pz, z.px, z.pz, z.rad, z.sectors, z.seed);
  return Math.hypot(px - z.px, pz - z.pz) - z.rad;
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

/** float32 → битовое представление half float (как `DataUtils.toHalfFloat` в three). */
export function topoToHalfFloat(value: number): number {
  f32[0] = Math.min(65504, Math.max(-65504, value));
  const x = u32[0] ?? 0;
  const sign = (x >>> 16) & 0x8000;
  const e = (x >>> 23) & 0xff;
  const m = x & 0x007fffff;
  if (e < 103) return sign;
  if (e < 113) {
    const mm = m | 0x00800000;
    const shift = 126 - e;
    const half = mm >>> shift;
    return sign | (half + ((mm >>> (shift - 1)) & 1));
  }
  const half = sign | ((e - 112) << 10) | (m >>> 13);
  return half + ((m >>> 12) & 1);
}

/** half float → число (для тестов и отладки). */
export function topoFromHalfFloat(h: number): number {
  const s = (h & 0x8000) >> 15;
  const e = (h & 0x7c00) >> 10;
  const f = h & 0x03ff;
  const sg = s ? -1 : 1;
  if (e === 0) return sg * Math.pow(2, -14) * (f / 1024);
  if (e === 0x1f) return f ? NaN : sg * Infinity;
  return sg * Math.pow(2, e - 15) * (1 + f / 1024);
}

/**
 * Запекает SDF до 8 зон в два RGBA16F-буфера (A: зоны 0..3, B: 4..7). Пустые каналы
 * заполнены «далёким» расстоянием 2.0.
 */
export function topoBakeZoneSdf(
  zones: readonly TopoZone3d[],
  bufA: Uint16Array,
  bufB: Uint16Array,
  size: number = TOPO_ZONE_SDF_SIZE,
): void {
  const far = topoToHalfFloat(2.0);
  bufA.fill(far);
  bufB.fill(far);
  const count = Math.min(TOPO_MAX_ZONES, zones.length);
  for (let zi = 0; zi < count; zi++) {
    const z = zones[zi];
    if (!z) continue;
    const target = zi < 4 ? bufA : bufB;
    const ch = zi < 4 ? zi : zi - 4;
    for (let row = 0; row < size; row++) {
      const pz = ((row + 0.5) / size) * 2 - 1;
      const rowOff = row * size * 4;
      for (let col = 0; col < size; col++) {
        const px = ((col + 0.5) / size) * 2 - 1;
        target[rowOff + col * 4 + ch] = topoToHalfFloat(topoZoneSd(z, px, pz));
      }
    }
  }
}

/* ---- слои ----------------------------------------------------------------- */

/** Высота пиков базовой поверхности и потолок с учётом спайков. */
export function topoTerrainPeaks(
  surface: TopoSurface3d,
  relief: number,
  spikes: readonly TopoSpike3d[],
  halfW: number,
  halfD: number,
): { terrainPeakY: number; basePeakCeiling: number } {
  let maxNorm = 0;
  if (!surface.isFlat) {
    const steps = 28;
    for (let r = 0; r <= steps; r++) {
      for (let c = 0; c <= steps; c++) {
        const h = surface.normAt((c / steps) * 2 - 1, (r / steps) * 2 - 1);
        if (h > maxNorm) maxNorm = h;
      }
    }
  }
  const terrainPeakY = maxNorm * TOPO_RELIEF_UNIT * relief;
  let peak = terrainPeakY;
  for (const sp of spikes) {
    const local = surface.normAt(sp.wx / halfW, sp.wz / halfD) * TOPO_RELIEF_UNIT * relief;
    const spPeak = local + topoEvalSpikesAt(sp.wx, sp.wz, [sp], 1) + (sp.gauge ? 0.14 : 0);
    if (spPeak > peak) peak = spPeak;
  }
  return { terrainPeakY, basePeakCeiling: peak };
}

/** Раскладка плавающих слоёв по высоте. */
export function topoLayerOffsets(
  layers: readonly EvaTopoLayer[],
  opts: { basePeakCeiling: number; terrainPeakY: number; layerGap: number; isFlat: boolean },
): { offsets: number[]; topLayerCeiling: number } {
  const dynamicBaseGap = Math.max(0.9, 0.78 + opts.terrainPeakY * 0.42);
  const dynamicInterGap = Math.max(opts.layerGap, 1.15 + opts.terrainPeakY * 0.36);
  const offsets: number[] = [];
  let prevTop = opts.basePeakCeiling;
  let maxCeil = opts.basePeakCeiling;
  layers.forEach((layer, idx) => {
    const scale = layer.scale ?? (layer.kind === 'grid' ? 0.9 : 1.0);
    const tiltHalfSpan = TOPO_HALF * scale * Math.sin(Math.abs(layer.tilt ?? 0) * TOPO_DEG);
    const layerReliefH =
      (layer.relief ?? 0) > 0 && !opts.isFlat ? Math.max(0.35, opts.terrainPeakY) * (layer.relief ?? 0) : 0;
    const gap = idx === 0 ? dynamicBaseGap : dynamicInterGap;
    const minCenterY = prevTop + gap + tiltHalfSpan;
    const target = layer.offsetY !== undefined ? Math.max(layer.offsetY, minCenterY) : minCenterY;
    offsets.push(target);
    const layerTop = target + Math.max(tiltHalfSpan * 0.65, layerReliefH);
    prevTop = layerTop;
    if (layerTop > maxCeil) maxCeil = layerTop;
  });
  return { offsets, topLayerCeiling: maxCeil };
}

/* ---- камера --------------------------------------------------------------- */

/** Состояние камеры: текущие значения и цели (плавное приближение). */
export interface TopoCameraState {
  yaw: number;
  pitch: number;
  dist: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  goalYaw: number;
  goalPitch: number;
  goalDist: number;
  goalTargetX: number;
  goalTargetY: number;
  goalTargetZ: number;
}

/** Ограничения камеры, зависящие от сцены и вьюпорта. */
export interface TopoCameraLimits {
  aspect: number;
  allowLayerZoom: boolean;
  topLayerCeiling: number;
  halfW: number;
  halfD: number;
}

/** Ограничение дальности отдаления камеры. */
export function topoComputeMaxDist(
  pitchRad: number,
  aspect: number,
  allowLayerZoomOut: boolean,
  topLayerCeiling: number,
  halfW: number = TOPO_HALF,
  halfD: number = TOPO_HALF,
): number {
  const safeAspect = clamp(aspect, 0.65, 3.0);
  const widthCap = halfW / (TOPO_TAN_HALF_V * safeAspect);
  const heightCap = halfD / TOPO_TAN_HALF_V;
  const fullBleedCap = Math.min(widthCap, heightCap);
  const isOverhead = pitchRad > 78 * TOPO_DEG;
  const pitchT = clamp((pitchRad - TOPO_MIN_PITCH) / (54 * TOPO_DEG), 0, 1);
  const tacticalMax = isOverhead
    ? Math.max(4.6, fullBleedCap * 0.96)
    : Math.max(5.6, Math.min(7.8 + 1.4 * pitchT, fullBleedCap * 1.12));
  if (allowLayerZoomOut) return Math.max(tacticalMax, 13.5 + topLayerCeiling * 1.45);
  return tacticalMax;
}

/** Предел панорамирования по X и Z при текущем зуме. */
export function topoComputePanLimit(
  dist: number,
  maxDist: number,
  aspect: number,
  halfW: number = TOPO_HALF,
  halfD: number = TOPO_HALF,
): [number, number] {
  const safeAspect = clamp(aspect, 0.65, 3.0);
  const zoomFrac = clamp((maxDist - dist) / Math.max(0.5, maxDist - TOPO_MIN_DIST), 0, 1);
  const halfVisY = dist * TOPO_TAN_HALF_V;
  const halfVisX = halfVisY * safeAspect;
  const limX = Math.max(
    0,
    Math.min(halfW * 0.72, (0.35 + 0.65 * zoomFrac) * halfW, Math.max(0.3, halfW - halfVisX * 0.55)),
  );
  const limZ = Math.max(
    0,
    Math.min(halfD * 0.72, (0.35 + 0.65 * zoomFrac) * halfD, Math.max(0.3, halfD - halfVisY * 0.55)),
  );
  return [limX, limZ];
}

/** Зажимает тангаж (рад) в допустимый диапазон. */
export function topoClampPitch(pitchRad: number): number {
  return clamp(pitchRad, TOPO_MIN_PITCH, TOPO_MAX_PITCH);
}

/** Начальное состояние камеры для пресета (углы в градусах). */
export function topoCreateCamera(view: TopoViewPreset, yawDeg: number, pitchDeg?: number): TopoCameraState {
  const p = TOPO_VIEW_ANGLES[view];
  const pitch = topoClampPitch((pitchDeg ?? p.pitch) * TOPO_DEG);
  const yaw = yawDeg * TOPO_DEG;
  return {
    yaw,
    pitch,
    dist: p.dist,
    targetX: 0,
    targetY: p.targetY,
    targetZ: 0,
    goalYaw: yaw,
    goalPitch: pitch,
    goalDist: p.dist,
    goalTargetX: 0,
    goalTargetY: p.targetY,
    goalTargetZ: 0,
  };
}

/** Параметры применения пресета вида. */
export interface TopoViewPresetOptions extends TopoCameraLimits {
  yawDeg: number;
  pitchDeg?: number;
  hasLayers: boolean;
}

/** Применяет пресет вида к целям камеры (текущие значения подтянутся плавно). */
export function topoApplyViewPreset(cam: TopoCameraState, view: TopoViewPreset, opts: TopoViewPresetOptions): void {
  const preset = TOPO_VIEW_ANGLES[view];
  const allowLayerZoom = opts.hasLayers && view !== 'top';
  const desiredPitchDeg =
    opts.pitchDeg !== undefined ? opts.pitchDeg : opts.hasLayers && view === '3d' ? 26 : preset.pitch;
  const targetPitch = topoClampPitch(desiredPitchDeg * TOPO_DEG);
  const maxD = topoComputeMaxDist(targetPitch, opts.aspect, allowLayerZoom, opts.topLayerCeiling, opts.halfW, opts.halfD);
  cam.goalPitch = targetPitch;
  cam.goalTargetX = 0;
  cam.goalTargetZ = 0;
  const ceil = opts.topLayerCeiling;
  if (view === 'top') {
    cam.goalYaw = 0;
    cam.goalTargetY = 0;
    cam.goalDist = Math.max(TOPO_MIN_DIST, maxD);
  } else if (opts.hasLayers && (view === 'stack' || view === '3d')) {
    cam.goalYaw = opts.yawDeg * TOPO_DEG;
    cam.goalTargetY = ceil * (view === 'stack' ? 0.48 : 0.44);
    const frameDist = view === 'stack' ? Math.max(preset.dist, 9.2 + ceil * 1.15) : Math.max(9.8, 8.2 + ceil * 1.08);
    cam.goalDist = Math.max(TOPO_MIN_DIST, Math.min(maxD, frameDist));
  } else if (opts.hasLayers && view === 'low') {
    cam.goalYaw = opts.yawDeg * TOPO_DEG;
    cam.goalTargetY = ceil * 0.36;
    cam.goalDist = Math.max(TOPO_MIN_DIST, Math.min(maxD, 8.6 + ceil * 0.96));
  } else {
    cam.goalYaw = opts.yawDeg * TOPO_DEG;
    cam.goalTargetY = preset.targetY;
    cam.goalDist = Math.max(TOPO_MIN_DIST, Math.min(maxD, preset.dist));
  }
}

/** Приводит цели камеры в допустимые границы (дистанция, пан, тангаж). */
export function topoClampCameraGoals(cam: TopoCameraState, lim: TopoCameraLimits): void {
  cam.goalPitch = topoClampPitch(cam.goalPitch);
  const maxD = topoComputeMaxDist(cam.goalPitch, lim.aspect, lim.allowLayerZoom, lim.topLayerCeiling, lim.halfW, lim.halfD);
  cam.goalDist = clamp(cam.goalDist, TOPO_MIN_DIST, Math.max(TOPO_MIN_DIST, maxD));
  const [lx, lz] = topoComputePanLimit(cam.goalDist, maxD, lim.aspect, lim.halfW, lim.halfD);
  cam.goalTargetX = clamp(cam.goalTargetX, -lx, lx);
  cam.goalTargetZ = clamp(cam.goalTargetZ, -lz, lz);
}

/** Шаг плавного приближения камеры к целям; возвращает `true`, если она ещё движется. */
export function topoStepCamera(cam: TopoCameraState, dt: number, dragging: boolean): boolean {
  const delta =
    Math.abs(cam.goalYaw - cam.yaw) +
    Math.abs(cam.goalPitch - cam.pitch) +
    Math.abs(cam.goalDist - cam.dist) +
    Math.abs(cam.goalTargetX - cam.targetX) +
    Math.abs(cam.goalTargetY - cam.targetY) +
    Math.abs(cam.goalTargetZ - cam.targetZ);
  const moving = dragging || delta > 2e-4;
  if (moving) {
    const ease = 1 - Math.exp(-9 * dt);
    cam.yaw += (cam.goalYaw - cam.yaw) * ease;
    cam.pitch += (cam.goalPitch - cam.pitch) * ease;
    cam.dist += (cam.goalDist - cam.dist) * ease;
    cam.targetX += (cam.goalTargetX - cam.targetX) * ease;
    cam.targetY += (cam.goalTargetY - cam.targetY) * ease;
    cam.targetZ += (cam.goalTargetZ - cam.targetZ) * ease;
  } else {
    cam.yaw = cam.goalYaw;
    cam.pitch = cam.goalPitch;
    cam.dist = cam.goalDist;
    cam.targetX = cam.goalTargetX;
    cam.targetY = cam.goalTargetY;
    cam.targetZ = cam.goalTargetZ;
  }
  return moving;
}

/** Орбита: сдвиг указателя `(dx, dy)` px меняет рысканье и тангаж. */
export function topoOrbit(cam: TopoCameraState, dx: number, dy: number, lim: TopoCameraLimits): void {
  cam.goalYaw -= dx * 0.0075;
  cam.goalPitch = topoClampPitch(cam.goalPitch + dy * 0.0065);
  const maxD = topoComputeMaxDist(cam.goalPitch, lim.aspect, lim.allowLayerZoom, lim.topLayerCeiling, lim.halfW, lim.halfD);
  cam.goalDist = clamp(cam.goalDist, TOPO_MIN_DIST, Math.max(TOPO_MIN_DIST, maxD));
}

/** Панорамирование на `(dx, dy)` px при высоте вьюпорта `stageH`. */
export function topoPan(cam: TopoCameraState, dx: number, dy: number, stageH: number, lim: TopoCameraLimits): void {
  const maxD = topoComputeMaxDist(cam.goalPitch, lim.aspect, lim.allowLayerZoom, lim.topLayerCeiling, lim.halfW, lim.halfD);
  const panScale = (cam.goalDist * 2 * TOPO_TAN_HALF_V) / Math.max(1, stageH);
  const panRight = -dx * panScale;
  const panFwd = (dy * panScale) / Math.max(0.45, Math.sin(cam.pitch));
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const [lx, lz] = topoComputePanLimit(cam.goalDist, maxD, lim.aspect, lim.halfW, lim.halfD);
  cam.goalTargetX = clamp(cam.goalTargetX + panRight * cosY - panFwd * sinY, -lx, lx);
  cam.goalTargetZ = clamp(cam.goalTargetZ - panRight * sinY - panFwd * cosY, -lz, lz);
}

/** Множитель дистанции (`factor < 1` приближает). */
export function topoZoom(cam: TopoCameraState, factor: number, lim: TopoCameraLimits): void {
  const maxD = topoComputeMaxDist(cam.goalPitch, lim.aspect, lim.allowLayerZoom, lim.topLayerCeiling, lim.halfW, lim.halfD);
  cam.goalDist = clamp(cam.goalDist * factor, TOPO_MIN_DIST, Math.max(TOPO_MIN_DIST, maxD));
}

/** Зум колесом (Ctrl/Cmd+колесо): шаг растёт с дистанцией. */
export function topoWheelZoom(cam: TopoCameraState, deltaY: number, lim: TopoCameraLimits): void {
  const maxD = topoComputeMaxDist(cam.goalPitch, lim.aspect, lim.allowLayerZoom, lim.topLayerCeiling, lim.halfW, lim.halfD);
  const stepScale = Math.max(0.45, cam.goalDist / 6.0);
  cam.goalDist = clamp(cam.goalDist + deltaY * 0.009 * stepScale, TOPO_MIN_DIST, Math.max(TOPO_MIN_DIST, maxD));
}

/** Позиция камеры в мире; `groundY` (рельеф под камерой) не даёт нырнуть под поверхность. */
export function topoCameraPosition(cam: TopoCameraState, groundY?: number): { x: number; y: number; z: number } {
  const cp = Math.cos(cam.pitch);
  const x = cam.targetX + Math.sin(cam.yaw) * cp * cam.dist;
  const z = cam.targetZ + Math.cos(cam.yaw) * cp * cam.dist;
  let y = cam.targetY + Math.sin(cam.pitch) * cam.dist;
  if (groundY !== undefined && y < groundY + 0.35) y = groundY + 0.35;
  return { x, y, z };
}

/** Азимут (0..359) и возвышение (градусы) для строки телеметрии. */
export function topoTelemetryAngles(cam: TopoCameraState): { azm: number; elv: number } {
  return {
    azm: ((Math.round(cam.yaw / TOPO_DEG) % 360) + 360) % 360,
    elv: Math.round(cam.pitch / TOPO_DEG),
  };
}

/** Строка телеметрии `AZM 022° · ELV 38°`. */
export function topoTelemetryText(azm: number, elv: number): string {
  return `AZM ${String(azm).padStart(3, '0')}° · ELV ${String(elv).padStart(2, '0')}°`;
}

/* ---- маркеры -------------------------------------------------------------- */

/** Маркер с нормированными координатами для 3D. */
export interface TopoMarker3d extends EvaTopoMarker {
  px: number;
  pz: number;
}

/** Координаты маркеров по умолчанию `0, 0`. */
export function topoResolveMarkers(markers: readonly EvaTopoMarker[]): TopoMarker3d[] {
  return markers.map((m) => ({ ...m, px: m.x ?? 0, pz: m.z ?? 0 }));
}
