/**
 * Процедурная генерация рельефа для поверхности `{ type: 'custom' }` без данных:
 * детерминированный ridged-multifractal шум + декларативные формы (кальдеры, хребты,
 * пики, впадины, плато). Чистые функции, без Angular и WebGL.
 */
import type { TopoCustomSurface } from './topo-map-model';

const DEG = Math.PI / 180;

function hash2D(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, z * freq, seed + i * 31);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}

function ridgedFbm2D(x: number, z: number, seed: number, octaves: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.15;
  let weight = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq, seed + i * 53) * 2 - 1;
    let signal = 1 - Math.abs(n);
    signal *= signal * weight;
    weight = Math.max(0.15, Math.min(1, signal * 1.85));
    sum += signal * amp;
    norm += amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * Детерминированная сетка высот `{ data, range }` для custom-поверхности:
 * готовая матрица, функция `sample` или процедурный рельеф.
 */
export function topoGenerateCustomElevation(
  spec: TopoCustomSurface,
  sampleSize = 128,
): { data: number[][]; range: [number, number] } {
  if (spec.data && spec.data.length > 0) {
    let minV = Infinity;
    let maxV = -Infinity;
    for (const row of spec.data) {
      for (const v of row) {
        if (Number.isFinite(v)) {
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
      }
    }
    const range: [number, number] =
      spec.range ?? [Math.round(Number.isFinite(minV) ? minV : 0), Math.round(Number.isFinite(maxV) ? maxV : 1000)];
    return { data: spec.data, range };
  }

  const [rMin, rMax] = spec.range ?? [0, 1600];
  const rSpan = Math.max(1, rMax - rMin);

  if (spec.sample) {
    const data: number[][] = [];
    let minV = Infinity;
    let maxV = -Infinity;
    for (let row = 0; row < sampleSize; row++) {
      const nz = (row / (sampleSize - 1)) * 2 - 1;
      const line: number[] = [];
      for (let col = 0; col < sampleSize; col++) {
        const nx = (col / (sampleSize - 1)) * 2 - 1;
        const v = spec.sample(nx, nz);
        const safe = Number.isFinite(v) ? v : rMin;
        if (safe < minV) minV = safe;
        if (safe > maxV) maxV = safe;
        line.push(safe);
      }
      data.push(line);
    }
    const range: [number, number] = spec.range ?? [Math.round(minV), Math.round(maxV || rMax)];
    return { data, range };
  }

  const seed = Math.round(spec.seed ?? 1);
  const roughness = Math.max(0, Math.min(1, spec.roughness ?? 0.48));
  const octaves = Math.max(1, Math.min(6, Math.round(spec.octaves ?? 5)));
  const features = spec.features ?? [];
  const hasFeatures = features.length > 0;

  const data: number[][] = [];
  let minV = Infinity;
  let maxV = -Infinity;

  for (let row = 0; row < sampleSize; row++) {
    const nz = (row / (sampleSize - 1)) * 2 - 1;
    const line: number[] = [];
    for (let col = 0; col < sampleSize; col++) {
      const nx = (col / (sampleSize - 1)) * 2 - 1;

      // Domain-warped coordinates so ridges & gullies snake like tectonic mountain ranges
      const wx = (fbm2D(nx * 1.9 + 3.1, nz * 1.9 - 1.7, seed + 17, 3) - 0.5) * 0.42;
      const wz = (fbm2D(nx * 1.9 - 2.4, nz * 1.9 + 4.3, seed + 41, 3) - 0.5) * 0.42;
      const ridgeNoise = ridgedFbm2D((nx + wx) * 2.15, (nz + wz) * 2.15, seed, octaves);
      const broadNoise = fbm2D((nx + wx * 0.5) * 1.3, (nz + wz * 0.5) * 1.3, seed + 97, 3);

      // Base tectonic relief (stronger when no explicit landforms are listed, subtle tectonic detail when landforms drive the silhouette)
      let normH = hasFeatures
        ? (0.14 + ridgeNoise * 0.46 + broadNoise * 0.16) * (0.35 + roughness * 0.9)
        : ridgeNoise * (0.55 + roughness * 0.45) + broadNoise * 0.25;

      // Compose declarative landforms (calderas, mountain spines, peaks, basins, plateaus)
      for (let i = 0; i < features.length; i++) {
        const f = features[i];
        const dx = nx - f.x;
        const dz = nz - f.z;
        const rad = Math.max(0.05, f.radius ?? 0.35);
        const hNorm = Math.abs(f.height) <= 1.5 ? f.height : f.height / rSpan;
        // Gentle organic contour wobble around feature footprints
        const edgeJitter = 1 + (broadNoise - 0.5) * 0.24 * roughness;

        if (f.kind === "caldera") {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          const rimW = Math.max(0.12, Math.min(0.75, f.rim ?? 0.32));
          const rimRing = Math.exp(-Math.pow((r - 1.0) / rimW, 2));
          const innerBowl = Math.exp(-Math.pow(r / 0.62, 2.4));
          const outerApron = Math.exp(-Math.pow(Math.max(0, r - 1.0) / 0.95, 1.5)) * 0.42;
          normH += hNorm * (rimRing * 0.95 + outerApron - innerBowl * 0.52);
        } else if (f.kind === "ridge") {
          const radAng = (f.angle ?? 0) * DEG;
          const ca = Math.cos(radAng);
          const sa = Math.sin(radAng);
          const lx = dx * ca + dz * sa;
          const lz = -dx * sa + dz * ca;
          const aspect = Math.max(1.2, f.aspect ?? 2.8);
          const along = lx / (rad * aspect);
          const perp = lz / (rad * 0.48 * edgeJitter);
          const spine = Math.exp(-Math.pow(Math.abs(perp), 1.25)) * Math.exp(-along * along * 1.15);
          normH += hNorm * spine * (0.78 + 0.36 * ridgeNoise);
        } else if (f.kind === "peak") {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          const cone = Math.exp(-Math.pow(r, 1.35));
          normH += hNorm * cone * (0.82 + 0.3 * ridgeNoise);
        } else if (f.kind === "basin") {
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          normH -= Math.abs(hNorm) * Math.exp(-Math.pow(r, 2.1));
        } else {
          // plateau
          const r = Math.hypot(dx, dz) / (rad * edgeJitter);
          const t = Math.max(0, Math.min(1, (r - 0.62) / 0.38));
          const mesa = 1 - t * t * (3 - 2 * t);
          normH += hNorm * mesa;
        }
      }

      const rawVal = normH;
      if (rawVal < minV) minV = rawVal;
      if (rawVal > maxV) maxV = rawVal;
      line.push(rawVal);
    }
    data.push(line);
  }

  // Smoothly map generated raw range [minV..maxV] into [rMin..rMax] so peaks never flat-clip!
  const rawSpan = Math.max(1e-4, maxV - minV);
  for (let row = 0; row < sampleSize; row++) {
    const line = data[row];
    for (let col = 0; col < sampleSize; col++) {
      line[col] = rMin + ((line[col] - minV) / rawSpan) * rSpan;
    }
  }

  return { data, range: [rMin, rMax] };
}
