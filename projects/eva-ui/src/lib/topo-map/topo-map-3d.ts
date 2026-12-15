/**
 * 3D-рендерер `eva-topo-map` на Three.js (WebGL2).
 *
 * `three` подключается только динамически (`loadTopoThree`): библиотека не тянет его
 * в бандл и не ломает сборку у пользователей, у которых three не установлен.
 * Здесь есть только `import type` (стирается при компиляции).
 *
 * Рендерер не знает про Angular: компонент создаёт его через `createTopoMap3d`,
 * передаёт сцену методом `update()`, а в ответ получает экранные проекции маркеров
 * и подписей зон (`onFrame`), по которым двигает DOM-хотспоты и подсказку.
 */
import type * as THREE from 'three';
import { markBloomCanvasDirty, registerBloomCanvas } from '../post/eva-post-sync';
import type { EvaTopoLayer, TopoViewPreset } from './topo-map-model';
import {
  TOPO_CAM_FOV_DEG,
  TOPO_DEG,
  TOPO_HALF,
  TOPO_MAX_SPIKES,
  TOPO_MAX_ZONES,
  TOPO_RELIEF_UNIT,
  TOPO_ZONE_SDF_SIZE,
  topoApplyViewPreset,
  topoBakeZoneSdf,
  topoCameraPosition,
  topoClampCameraGoals,
  topoCreateCamera,
  topoEvalSpikesAt,
  topoOrbit,
  topoPan,
  topoSpikeEruptionCurve,
  topoStepCamera,
  topoTelemetryAngles,
  topoWheelZoom,
  topoZoom,
  type TopoCameraLimits,
  type TopoMarker3d,
  type TopoSpike3d,
  type TopoSurface3d,
  type TopoZone3d,
} from './topo-map-3d-model';
import { TOPO_LAYER_FRAG, TOPO_LAYER_VERT, TOPO_SURFACE_FRAG, TOPO_SURFACE_VERT } from './topo-map-shaders';
import type { TopoSkin } from './topo-map-skin';

/** Модуль three, загруженный динамически. */
export type TopoThreeModule = typeof THREE;

/** Экранная точка проекции. */
export interface TopoScreenPoint {
  x: number;
  y: number;
  /** Точка перед камерой и внутри вьюпорта. */
  visible: boolean;
}

/** Данные кадра для HUD компонента. */
export interface Topo3dFrame {
  width: number;
  height: number;
  /** Азимут и возвышение камеры в градусах. */
  azm: number;
  elv: number;
  /** Проекции маркеров по id. */
  markers: ReadonlyMap<string, TopoScreenPoint>;
  /** Проекции подписей зон по ключу. */
  zoneLabels: ReadonlyMap<string, TopoScreenPoint>;
}

/** Всё, что нужно рендереру для отрисовки (иммутабельный снимок). */
export interface Topo3dScene {
  surface: TopoSurface3d;
  halfW: number;
  halfD: number;
  relief: number;
  /** Подразделение сетки рельефа (48..256). */
  resolution: number;
  /** Эффективное число изолиний (4..64). */
  contourLevels: number;
  /** Нормированный порог воды или -1. */
  waterLevel: number;
  frame: boolean;
  skin: TopoSkin;
  spikes: TopoSpike3d[];
  zones: TopoZone3d[];
  markers: TopoMarker3d[];
  showMarkers: boolean;
  layers: EvaTopoLayer[];
  /** Поверхность каждого слоя (параллельно `layers`); без неё берётся базовая. */
  layerSurfaces: TopoSurface3d[];
  layerOffsets: number[];
  topLayerCeiling: number;
  altToWorld: (alt: number) => number;
  pinnedMarkerId: string | null;
  /** Маркер с открытой подсказкой: смена перерисовывает кадр (HUD двигает выноску). */
  displayedMarkerId: string | null;
  view: TopoViewPreset;
  yawDeg: number;
  pitchDeg?: number;
  /** Скорость автовращения, град/с; 0 — выключено. */
  autoRotate: number;
  interactive: boolean;
}

/** Обратные вызовы рендерера. */
export interface Topo3dHandlers {
  /** Кадр отрисован: обновить HUD. */
  onFrame: (frame: Topo3dFrame) => void;
  /** Клик по пустому месту (без перетаскивания). */
  onBackgroundClick: () => void;
  /** Контекст WebGL потерян: компонент должен вернуться к 2D. */
  onContextLost: () => void;
}

/** Параметры создания рендерера. */
export interface Topo3dOptions {
  canvas: HTMLCanvasElement;
  /** Контейнер вьюпорта: размер и события указателя. */
  stage: HTMLElement;
  handlers: Topo3dHandlers;
}

/** Публичный интерфейс 3D-рендерера. */
export interface TopoMap3d {
  /** Применяет новую сцену: пересобирает только то, что изменилось. */
  update(scene: Topo3dScene): void;
  /** Подгоняет размер буфера под контейнер (вызывается и сам по ResizeObserver). */
  resize(): void;
  /** Множитель дистанции камеры (меньше 1 — приблизить). */
  zoomBy(factor: number): void;
  /** Освобождает GPU-ресурсы, наблюдатели и слушатели. */
  dispose(): void;
}

/** Проверка наличия WebGL2 (кэшируется). В jsdom всегда `false`. */
let webgl2Cache: boolean | undefined;
export function topoHasWebgl2(): boolean {
  if (webgl2Cache !== undefined) return webgl2Cache;
  try {
    if (typeof document === 'undefined') return (webgl2Cache = false);
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    webgl2Cache = gl !== null && gl !== undefined;
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl2Cache = false;
  }
  return webgl2Cache;
}

let threePromise: Promise<TopoThreeModule | null> | undefined;

/**
 * Лениво загружает `three`. Возвращает `null`, если пакет не установлен
 * (ошибка динамического импорта не пробрасывается).
 */
export function loadTopoThree(): Promise<TopoThreeModule | null> {
  threePromise ??= import('three').then(
    (m): TopoThreeModule | null => m,
    (): null => null,
  );
  return threePromise;
}

/** Ресурс с `dispose()`. */
interface Disposable {
  dispose(): void;
}

/** Запись о маркере в overlay. */
interface MarkerAnchor {
  wx: number;
  wz: number;
  terrainY: number;
  altOff: number;
}

/** Вращающийся маркер. */
interface RotatingMarker {
  mesh: THREE.Object3D;
  terrainY: number;
  altOff: number;
  wx: number;
  wz: number;
  angle: number;
}

/** Состояние анимации спайков. */
interface SpikeAnim {
  active: TopoSpike3d[];
  phase: 'idle' | 'erupting' | 'active' | 'retracting';
  timer: number;
  blend: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Создаёт 3D-рендерер. Бросает исключение, если WebGL-контекст создать не удалось —
 * компонент ловит его и остаётся на 2D.
 */
export function createTopoMap3d(T: TopoThreeModule, opts: Topo3dOptions): TopoMap3d {
  const { canvas, stage, handlers } = opts;

  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  let w = Math.max(1, stage.clientWidth);
  let h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);

  const scene3 = new T.Scene();
  const camera = new T.PerspectiveCamera(TOPO_CAM_FOV_DEG, w / h, 0.1, 120);

  /** sRGB hex → вектор 0..1 без преобразования в линейное пространство. */
  const setSrgbVec3 = (target: THREE.Vector3, hex: string): THREE.Vector3 => {
    const n = Number.parseInt(hex.slice(1), 16);
    return target.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };

  /* ---- текстуры SDF зон ---- */
  const sdfSize = TOPO_ZONE_SDF_SIZE;
  const sdfBufA = new Uint16Array(sdfSize * sdfSize * 4);
  const sdfBufB = new Uint16Array(sdfSize * sdfSize * 4);
  const makeSdfTexture = (buf: Uint16Array): THREE.DataTexture => {
    const tex = new T.DataTexture(buf, sdfSize, sdfSize, T.RGBAFormat, T.HalfFloatType);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearFilter;
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    return tex;
  };
  const sdfTexA = makeSdfTexture(sdfBufA);
  const sdfTexB = makeSdfTexture(sdfBufB);

  const zoneStyleArr = Array.from({ length: TOPO_MAX_ZONES }, () => new T.Vector4(1, 0, 0, 0.34));
  const zoneContourArr: number[] = Array.from({ length: TOPO_MAX_ZONES }, () => 1.0);
  const spikePosArr = Array.from({ length: TOPO_MAX_SPIKES }, () => new T.Vector4());
  const spikeParamArr = Array.from({ length: TOPO_MAX_SPIKES }, () => new T.Vector4(0.78, 1, 0, 0));

  const uniforms = {
    uBg: { value: new T.Vector3() },
    uFloorTint: { value: new T.Vector3() },
    uLineLow: { value: new T.Color() },
    uGridMajor: { value: new T.Color() },
    uGridTick: { value: new T.Color() },
    uFrame: { value: new T.Color() },
    uBedDark: { value: new T.Vector3() },
    uBedMid: { value: new T.Vector3() },
    uBedBright: { value: new T.Vector3() },
    uLineMicro: { value: new T.Vector3() },
    uLinePrimary: { value: new T.Vector3() },
    uLineIndex: { value: new T.Vector3() },
    uLineVein: { value: new T.Vector3() },
    uGlow: { value: new T.Vector3() },
    uRegTick: { value: new T.Vector3() },
    uGrainTint: { value: new T.Vector3(1, 1, 1) },
    uCartoParams: { value: new T.Vector4(1, 1, 0.05, 0) },
    uContourLevels: { value: 22 },
    uWaterLevel: { value: -1 },
    uIsFlat: { value: 0 },
    uShowFrame: { value: 0 },
    uAlpha: { value: 1 },
    uPlaneHalf: { value: new T.Vector2(TOPO_HALF, TOPO_HALF) },
    uReliefScale: { value: TOPO_RELIEF_UNIT },
    uSpikeCount: { value: 0 },
    uSpikePos: { value: spikePosArr },
    uSpikeParams: { value: spikeParamArr },
    uSpikeBlend: { value: 0 },
    uZoneCount: { value: 0 },
    uZoneSdfA: { value: sdfTexA },
    uZoneSdfB: { value: sdfTexB },
    uZoneStyle: { value: zoneStyleArr },
    uZoneContour: { value: zoneContourArr },
  };

  const terrainMat = new T.ShaderMaterial({
    vertexShader: TOPO_SURFACE_VERT,
    fragmentShader: TOPO_SURFACE_FRAG,
    uniforms,
    side: T.DoubleSide,
  });

  /* ---- группы сцены ---- */
  const terrainGroup = new T.Group();
  const layersGroup = new T.Group();
  const overlayGroup = new T.Group();
  const gaugeGroup = new T.Group();
  scene3.add(terrainGroup, layersGroup, overlayGroup, gaugeGroup);

  let terrainDisposables: Disposable[] = [];
  let layerDisposables: Disposable[] = [];
  let overlayDisposables: Disposable[] = [];
  let baseFrameMat: THREE.LineBasicMaterial | null = null;
  const rotatingMarkers: RotatingMarker[] = [];
  const markerAnchors = new Map<string, MarkerAnchor>();
  const zoneLabelAnchors = new Map<string, THREE.Vector3>();

  const clearGroup = (g: THREE.Group): void => {
    while (g.children.length > 0) {
      const child = g.children[0];
      if (child) g.remove(child);
    }
  };
  const disposeAll = (list: Disposable[]): void => {
    for (const d of list) d.dispose();
  };

  let sc: Topo3dScene | null = null;
  const cam = topoCreateCamera('3d', 22);
  const spikeAnim: SpikeAnim = { active: [], phase: 'idle', timer: 0, blend: 0 };
  let spikeSig = '';

  const limits = (): TopoCameraLimits => ({
    aspect: w / Math.max(1, h),
    allowLayerZoom: !!sc && sc.layers.length > 0 && sc.view !== 'top',
    topLayerCeiling: sc?.topLayerCeiling ?? 0,
    halfW: sc?.halfW ?? TOPO_HALF,
    halfD: sc?.halfD ?? TOPO_HALF,
  });

  /* ---- геометрия-помощники ---- */
  const buildMarkerGeometry = (shape: string): { edges: THREE.BufferGeometry; core: THREE.BufferGeometry } => {
    let g: THREE.BufferGeometry;
    if (shape === 'diamond') {
      const o = new T.OctahedronGeometry(0.22, 0);
      o.scale(0.82, 1.4, 0.82);
      g = o;
    } else if (shape === 'ring') {
      g = new T.TorusGeometry(0.22, 0.024, 6, 20);
    } else if (shape === 'pin') {
      g = new T.OctahedronGeometry(0.11, 0);
    } else {
      g = new T.OctahedronGeometry(0.28, 0);
    }
    return { edges: new T.EdgesGeometry(g), core: g };
  };

  const buildFootprintReticle = (radius: number, locked: boolean): THREE.BufferGeometry => {
    const segs: number[] = [];
    const steps = 24;
    const addCircle = (r: number): void => {
      for (let i = 0; i < steps; i++) {
        const a0 = (i / steps) * Math.PI * 2;
        const a1 = ((i + 1) / steps) * Math.PI * 2;
        segs.push(Math.cos(a0) * r, 0, Math.sin(a0) * r, Math.cos(a1) * r, 0, Math.sin(a1) * r);
      }
    };
    addCircle(radius);
    if (locked) addCircle(radius * 0.5);
    const arm = radius * 1.4;
    segs.push(-arm, 0, 0, arm, 0, 0, 0, 0, -arm, 0, 0, arm);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(segs, 3));
    return geo;
  };

  const buildSpikeGauge = (x: number, z: number, yBot: number, yTop: number): THREE.BufferGeometry => {
    const segs: number[] = [];
    const span = Math.max(0.5, yTop - yBot);
    segs.push(x, yBot, z, x, yTop, z);
    const tickSteps = 20;
    for (let i = 0; i <= tickSteps; i++) {
      const y = yBot + (i / tickSteps) * span;
      const isMajor = i % 4 === 0;
      const rightLen = isMajor ? 0.24 : 0.095;
      const leftLen = isMajor ? 0.07 : 0;
      segs.push(x - leftLen, y, z, x + rightLen, y, z);
      if (isMajor) segs.push(x, y + 0.018, z, x + rightLen, y + 0.018, z);
    }
    segs.push(x - 0.09, yBot - 0.04, z, x + 0.14, yBot - 0.04, z);
    segs.push(x, yBot - 0.04, z, x + 0.14, yBot + 0.07, z);
    segs.push(x + 0.14, yBot - 0.04, z, x + 0.14, yBot + 0.07, z);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(segs, 3));
    return geo;
  };

  /* ---- пересборка частей сцены ---- */
  const rebuildTerrain = (s: Topo3dScene): void => {
    clearGroup(terrainGroup);
    disposeAll(terrainDisposables);
    terrainDisposables = [];
    baseFrameMat = null;

    const { surface, halfW: hw, halfD: hd, relief, frame } = s;
    const res = clamp(Math.round(s.resolution), 48, 256);
    const flatNoSpikes = surface.isFlat && s.spikes.length === 0;
    const resX = flatNoSpikes ? 1 : Math.max(24, Math.round(res * (hw / TOPO_HALF)));
    const resZ = flatNoSpikes ? 1 : Math.max(24, Math.round(res * (hd / TOPO_HALF)));
    const geo = new T.PlaneGeometry(hw * 2, hd * 2, resX, resZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position');
    const normHeights = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) normHeights[i] = surface.normAt(pos.getX(i) / hw, pos.getZ(i) / hd);
    geo.setAttribute('aNormH', new T.BufferAttribute(normHeights, 1));
    terrainGroup.add(new T.Mesh(geo, terrainMat));
    terrainDisposables.push(geo);

    uniforms.uIsFlat.value = surface.isFlat ? 1 : 0;
    uniforms.uReliefScale.value = TOPO_RELIEF_UNIT * relief;
    uniforms.uShowFrame.value = frame ? 1 : 0;
    uniforms.uPlaneHalf.value.set(hw, hd);

    if (frame) {
      const y0 = -0.04;
      const corners: [number, number][] = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd],
      ];
      const segs: number[] = [];
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = corners[i] ?? [0, 0];
        const [x1, z1] = corners[(i + 1) % 4] ?? [0, 0];
        segs.push(x0, y0, z0, x1, y0, z1);
        const ty = surface.normAt(x0 / hw, z0 / hd) * TOPO_RELIEF_UNIT * relief;
        if (ty > 0.05) segs.push(x0, y0, z0, x0, ty, z0);
      }
      const fGeo = new T.BufferGeometry();
      fGeo.setAttribute('position', new T.Float32BufferAttribute(segs, 3));
      baseFrameMat = new T.LineBasicMaterial({ color: new T.Color(s.skin.frame), transparent: true, opacity: 0.52 });
      terrainGroup.add(new T.LineSegments(fGeo, baseFrameMat));
      terrainDisposables.push(fGeo, baseFrameMat);
    }
  };

  const layerColors = (
    layer: EvaTopoLayer,
    skin: TopoSkin,
  ): { low: THREE.Color; mid: THREE.Color; high: THREE.Color } => {
    let low = new T.Color(skin.heatLow);
    let mid = new T.Color(skin.heatMid);
    let high = new T.Color(skin.heatHigh);
    if (layer.color) {
      const custom = new T.Color(layer.color);
      low = custom.clone().multiplyScalar(0.24);
      mid = custom.clone();
      high = custom.clone().offsetHSL(0, 0, 0.18);
    } else if (layer.kind === 'grid') {
      const base = layer.tone ? skin.tones[layer.tone] : skin.stackGrid;
      low = new T.Color(base);
      mid = new T.Color(base);
      high = new T.Color(base).offsetHSL(0, 0, 0.14);
    } else if (layer.kind !== 'heatmap') {
      const base = layer.tone ? skin.tones[layer.tone] : skin.lineMajor;
      low = new T.Color(base).multiplyScalar(0.45);
      mid = new T.Color(base);
      high = new T.Color(base).offsetHSL(0, 0, 0.15);
    } else if (layer.tone && layer.tone !== 'amber') {
      const base = new T.Color(skin.tones[layer.tone]);
      low = base.clone().multiplyScalar(0.18);
      mid = base.clone().multiplyScalar(0.75);
      high = base.clone().offsetHSL(0, 0, 0.22);
    }
    return { low, mid, high };
  };

  const rebuildLayers = (s: Topo3dScene): void => {
    clearGroup(layersGroup);
    disposeAll(layerDisposables);
    layerDisposables = [];
    if (s.layers.length === 0) return;
    const { halfW: hw, halfD: hd, skin } = s;
    let topOffsetY = 0;

    s.layers.forEach((layer, idx) => {
      const yOff = s.layerOffsets[idx] ?? 1.85 + idx * 1.45;
      if (yOff > topOffsetY) topOffsetY = yOff;
      const kindIdx = layer.kind === 'heatmap' ? 0 : layer.kind === 'grid' ? 1 : 2;
      const layerSurf = s.layerSurfaces[idx] ?? s.surface;
      const layerScale = layer.scale ?? (layer.kind === 'grid' ? 0.9 : 1.0);
      const layerRelief = layer.relief ?? 0;
      const subDiv = layer.kind === 'grid' && layerRelief === 0 ? 2 : 84;
      const planeW = hw * 2 * layerScale;
      const planeD = hd * 2 * layerScale;
      const geo = new T.PlaneGeometry(planeW, planeD, subDiv, subDiv);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.getAttribute('position');
      const normH = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        const hN = layerSurf.normAt(pos.getX(i) / (planeW / 2), pos.getZ(i) / (planeD / 2));
        normH[i] = hN;
        if (layerRelief > 0) pos.setY(i, hN * layerRelief);
      }
      geo.setAttribute('aNormH', new T.BufferAttribute(normH, 1));

      const { low, mid, high } = layerColors(layer, skin);
      const defaultDensity = layer.kind === 'grid' ? 8 : layer.kind === 'heatmap' ? 18 : 16;
      const mat = new T.ShaderMaterial({
        vertexShader: TOPO_LAYER_VERT,
        fragmentShader: TOPO_LAYER_FRAG,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: {
          uLayerKind: { value: kindIdx },
          uColLow: { value: low },
          uColMid: { value: mid },
          uColHigh: { value: high },
          uDensity: { value: layer.density ?? defaultDensity },
          uOpacity: { value: layer.opacity ?? (layer.kind === 'heatmap' ? 0.76 : layer.kind === 'grid' ? 0.68 : 0.7) },
        },
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.position.y = yOff;
      if (layer.tilt) mesh.rotation.x = layer.tilt * TOPO_DEG;
      mesh.renderOrder = 2 + idx;
      layersGroup.add(mesh);
      layerDisposables.push(geo, mat);
    });

    const railCorners: [number, number][] = [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ];
    const railSegs: number[] = [];
    for (const [rx, rz] of railCorners) railSegs.push(rx, 0, rz, rx, topOffsetY, rz);
    const railGeo = new T.BufferGeometry();
    railGeo.setAttribute('position', new T.Float32BufferAttribute(railSegs, 3));
    const railMat = new T.LineDashedMaterial({
      color: new T.Color(skin.frame),
      dashSize: 0.14,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.34,
    });
    const rail = new T.LineSegments(railGeo, railMat);
    rail.computeLineDistances();
    layersGroup.add(rail);
    layerDisposables.push(railGeo, railMat);
  };

  const rebuildOverlay = (s: Topo3dScene): void => {
    clearGroup(overlayGroup);
    clearGroup(gaugeGroup);
    disposeAll(overlayDisposables);
    overlayDisposables = [];
    rotatingMarkers.length = 0;
    markerAnchors.clear();
    zoneLabelAnchors.clear();
    const { skin, surface, halfW: hw, halfD: hd, relief } = s;

    if (s.showMarkers) {
      for (const m of s.markers) {
        const wx = m.px * hw;
        const wz = m.pz * hd;
        const terrainY = surface.normAt(m.px, m.pz) * TOPO_RELIEF_UNIT * relief;
        const altOff = Math.max(0.08, s.altToWorld(m.altitude ?? 0));
        const groundY = terrainY + topoEvalSpikesAt(wx, wz, s.spikes, spikeAnim.blend);
        const topY = groundY + altOff;
        const color = new T.Color(skin.tones[m.tone ?? 'amber']);
        const isLocked = m.id === s.pinnedMarkerId;
        markerAnchors.set(m.id, { wx, wz, terrainY, altOff });

        const { edges, core } = buildMarkerGeometry(m.shape ?? (isLocked ? 'octahedron' : 'pin'));
        const edgeMat = new T.LineBasicMaterial({ color, transparent: true, opacity: 0.96 });
        const coreMat = new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: isLocked ? 0.24 : 0.16,
          depthWrite: false,
        });
        const holder = new T.Group();
        holder.position.set(wx, topY, wz);
        holder.add(new T.Mesh(core, coreMat));
        holder.add(new T.LineSegments(edges, edgeMat));
        overlayGroup.add(holder);
        rotatingMarkers.push({ mesh: holder, terrainY, altOff, wx, wz, angle: Math.atan2(wx, -wz) });
        overlayDisposables.push(edges, core, edgeMat, coreMat);

        if (topY - groundY > 0.1) {
          const dropGeo = new T.BufferGeometry().setFromPoints([
            new T.Vector3(wx, topY - 0.1, wz),
            new T.Vector3(wx, groundY + 0.03, wz),
          ]);
          const dropMat = new T.LineDashedMaterial({
            color,
            dashSize: 0.12,
            gapSize: 0.09,
            transparent: true,
            opacity: isLocked ? 0.9 : 0.62,
          });
          const dropLine = new T.Line(dropGeo, dropMat);
          dropLine.computeLineDistances();
          overlayGroup.add(dropLine);
          overlayDisposables.push(dropGeo, dropMat);
        }

        const retGeo = buildFootprintReticle(isLocked ? 0.34 : 0.16, isLocked);
        const retMat = new T.LineBasicMaterial({
          color: isLocked ? new T.Color(skin.tones.red) : color,
          transparent: true,
          opacity: isLocked ? 0.92 : 0.72,
        });
        const ret = new T.LineSegments(retGeo, retMat);
        ret.position.set(wx, groundY + 0.035, wz);
        overlayGroup.add(ret);
        overlayDisposables.push(retGeo, retMat);
      }
    }

    for (const z of s.zones) {
      if (!z.label) continue;
      const cy = surface.normAt(z.px, z.pz) * TOPO_RELIEF_UNIT * relief + topoEvalSpikesAt(z.px * hw, z.pz * hd, s.spikes, 1) + 0.18;
      zoneLabelAnchors.set(z.key, new T.Vector3(z.px * hw, cy, z.pz * hd));
    }

    for (const sp of s.spikes) {
      if (!sp.gauge) continue;
      const baseY = surface.normAt(sp.wx / hw, sp.wz / hd) * TOPO_RELIEF_UNIT * relief;
      const peakY = baseY + topoEvalSpikesAt(sp.wx, sp.wz, [sp], 1);
      const geo = buildSpikeGauge(sp.wx + 0.44, sp.wz + 0.08, Math.max(0.02, baseY - 0.12), peakY + 0.02);
      const mat = new T.LineBasicMaterial({ color: new T.Color(skin.tones[sp.tone]), transparent: true, opacity: 0.95 });
      gaugeGroup.add(new T.LineSegments(geo, mat));
      overlayDisposables.push(geo, mat);
    }
  };

  const syncZoneSdf = (zones: readonly TopoZone3d[]): void => {
    topoBakeZoneSdf(zones, sdfBufA, sdfBufB, sdfSize);
    sdfTexA.needsUpdate = true;
    sdfTexB.needsUpdate = true;
  };

  const applyTheme = (s: Topo3dScene): void => {
    const k = s.skin;
    renderer.setClearColor(k.bg, 1);
    setSrgbVec3(uniforms.uBg.value, k.bg);
    setSrgbVec3(uniforms.uFloorTint.value, k.floorTint);
    uniforms.uLineLow.value.set(k.lineLow);
    uniforms.uGridMajor.value.set(k.gridMajor);
    uniforms.uGridTick.value.set(k.gridTick);
    uniforms.uFrame.value.set(k.frame);
    setSrgbVec3(uniforms.uBedDark.value, k.carto.bedDark);
    setSrgbVec3(uniforms.uBedMid.value, k.carto.bedMid);
    setSrgbVec3(uniforms.uBedBright.value, k.carto.bedBright);
    setSrgbVec3(uniforms.uLineMicro.value, k.carto.lineMicro);
    setSrgbVec3(uniforms.uLinePrimary.value, k.carto.linePrimary);
    setSrgbVec3(uniforms.uLineIndex.value, k.carto.lineIndex);
    setSrgbVec3(uniforms.uLineVein.value, k.carto.lineVein);
    setSrgbVec3(uniforms.uGlow.value, k.carto.glow);
    setSrgbVec3(uniforms.uRegTick.value, k.carto.regTick);
    uniforms.uGrainTint.value.set(k.carto.grainTint[0], k.carto.grainTint[1], k.carto.grainTint[2]);
    uniforms.uCartoParams.value.set(k.carto.params[0], k.carto.params[1], k.carto.params[2], k.carto.params[3]);
    uniforms.uContourLevels.value = s.contourLevels;
    uniforms.uWaterLevel.value = s.waterLevel;
    uniforms.uShowFrame.value = s.frame ? 1 : 0;

    const count = Math.min(TOPO_MAX_ZONES, s.zones.length);
    uniforms.uZoneCount.value = count;
    for (let i = 0; i < count; i++) {
      const z = s.zones[i];
      const style = zoneStyleArr[i];
      if (!z || !style) continue;
      const c = new T.Color(z.color ?? k.tones[z.tone ?? 'red']);
      style.set(c.r, c.g, c.b, z.opacity);
      zoneContourArr[i] = z.contourAware ? 1.0 : 0.0;
    }
    baseFrameMat?.color.set(k.frame);
  };

  /* ---- цикл кадров ---- */
  let visible = true;
  let raf = 0;
  let prevTime: number | null = null;
  let elapsed = 0;
  let dirty = true;
  let prevGaugeVisible = false;
  let disposed = false;
  const dragState = { dragging: false, mode: 'orbit' as 'orbit' | 'pan', moved: false, downX: 0, downY: 0, lastX: 0, lastY: 0 };

  const reducedMq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const tmp = new T.Vector3();
  const projVec = new T.Vector3();
  const markerPts = new Map<string, TopoScreenPoint>();
  const zonePts = new Map<string, TopoScreenPoint>();
  const frameInfo: Topo3dFrame = { width: 1, height: 1, azm: 0, elv: 0, markers: markerPts, zoneLabels: zonePts };

  const project = (world: THREE.Vector3): TopoScreenPoint => {
    tmp.copy(world).project(camera);
    const x = (tmp.x * 0.5 + 0.5) * w;
    const y = (-tmp.y * 0.5 + 0.5) * h;
    return { x, y, visible: tmp.z >= -1 && tmp.z <= 1 && x > -40 && x < w + 40 && y > -40 && y < h + 40 };
  };

  const startLoop = (): void => {
    if (disposed || !visible || document.hidden || raf) return;
    prevTime = null;
    raf = requestAnimationFrame(tick);
  };
  const stopLoop = (): void => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  const markDirty = (): void => {
    dirty = true;
    startLoop();
  };

  const renderNow = (): void => {
    renderer.render(scene3, camera);
  };

  function tick(now: number): void {
    raf = 0;
    if (disposed || !visible || document.hidden || !sc) return;
    const s = sc;
    const dt = prevTime === null ? 0 : Math.max(0, Math.min(0.05, (now - prevTime) / 1000));
    prevTime = now;
    const still = reducedMq?.matches ?? false;
    if (!still) elapsed += dt;

    const autoSpin = !still && !dragState.dragging && s.autoRotate > 0;
    if (autoSpin) cam.goalYaw += s.autoRotate * TOPO_DEG * dt;

    topoClampCameraGoals(cam, limits());
    const camMoving = topoStepCamera(cam, dt, dragState.dragging);

    // анимация спайков
    let spikeAnimating = false;
    if (spikeAnim.phase === 'erupting') {
      spikeAnimating = true;
      spikeAnim.timer += dt;
      spikeAnim.blend = still ? 1 : topoSpikeEruptionCurve(spikeAnim.timer);
      if (spikeAnim.blend >= 1) {
        spikeAnim.blend = 1;
        spikeAnim.phase = 'active';
      }
    } else if (spikeAnim.phase === 'active') {
      spikeAnim.timer += dt;
      spikeAnim.blend = 1;
    } else if (spikeAnim.phase === 'retracting') {
      spikeAnimating = true;
      spikeAnim.timer += dt;
      const p = Math.min(1, spikeAnim.timer / 0.12);
      spikeAnim.blend = still ? 0 : 1 - p * p;
      if (spikeAnim.blend <= 0.001) {
        spikeAnim.blend = 0;
        spikeAnim.phase = 'idle';
        spikeAnim.active = [];
      }
    }
    const curSpikes = spikeAnim.blend > 0.001 ? spikeAnim.active : [];
    let gaugeVisible = false;
    if (spikeAnim.phase === 'active' && curSpikes.length > 0) {
      if (still) gaugeVisible = true;
      else {
        const ge = spikeAnim.timer - 0.34;
        gaugeVisible = ge >= 0 && ge % 0.52 < 0.24;
      }
    }
    const gaugeChanged = gaugeVisible !== prevGaugeVisible;
    prevGaugeVisible = gaugeVisible;
    const markersAnimating = !still && rotatingMarkers.length > 0;

    if (dirty || camMoving || autoSpin || spikeAnimating || gaugeChanged || markersAnimating) {
      dirty = false;
      let groundY: number | undefined;
      if (!s.surface.isFlat) {
        const px = cam.targetX + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
        const pz = cam.targetZ + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
        groundY = s.surface.normAt(clamp(px / s.halfW, -1, 1), clamp(pz / s.halfD, -1, 1)) * TOPO_RELIEF_UNIT * s.relief;
      }
      const cp = topoCameraPosition(cam, groundY);
      camera.position.set(cp.x, cp.y, cp.z);
      camera.lookAt(cam.targetX, cam.targetY, cam.targetZ);

      uniforms.uSpikeCount.value = curSpikes.length;
      uniforms.uSpikeBlend.value = spikeAnim.blend;
      curSpikes.forEach((sp, i) => {
        spikePosArr[i]?.set(sp.wx, sp.wz, sp.amplitude, sp.radiusWorld);
        spikeParamArr[i]?.set(sp.sharpness, sp.harmonics, 0, 0);
      });
      gaugeGroup.visible = gaugeVisible;

      for (const m of rotatingMarkers) {
        const spY = topoEvalSpikesAt(m.wx, m.wz, curSpikes, spikeAnim.blend);
        if (!still) {
          m.mesh.rotation.y = elapsed * 0.72 + m.angle;
          m.mesh.position.y = m.terrainY + spY + m.altOff + Math.sin(elapsed * 2.1 + m.angle) * 0.03;
        } else {
          m.mesh.position.y = m.terrainY + spY + m.altOff;
        }
      }

      renderNow();
      markBloomCanvasDirty(canvas);

      // проекции для HUD
      markerPts.clear();
      markerAnchors.forEach((a, id) => {
        const spY = topoEvalSpikesAt(a.wx, a.wz, curSpikes, spikeAnim.blend);
        markerPts.set(id, project(projVec.set(a.wx, a.terrainY + spY + a.altOff, a.wz)));
      });
      zonePts.clear();
      zoneLabelAnchors.forEach((v, key) => {
        const p = project(v);
        zonePts.set(key, { ...p, visible: p.visible && p.x > 16 && p.x < w - 16 && p.y > 14 && p.y < h - 14 });
      });
      const ang = topoTelemetryAngles(cam);
      frameInfo.width = w;
      frameInfo.height = h;
      frameInfo.azm = ang.azm;
      frameInfo.elv = ang.elv;
      handlers.onFrame(frameInfo);
    }

    if (camMoving || autoSpin || spikeAnimating || markersAnimating || (!still && spikeAnim.phase === 'active' && curSpikes.length > 0)) {
      raf = requestAnimationFrame(tick);
    }
  }

  /* ---- ввод ---- */
  const onPointerDown = (e: PointerEvent): void => {
    if (!sc?.interactive) return;
    if (e.target instanceof Element && e.target.closest('button')) return;
    if (e.button !== 0 && e.button !== 2) return;
    dragState.dragging = true;
    dragState.mode = e.button === 2 || (e.button === 0 && e.shiftKey) ? 'pan' : 'orbit';
    dragState.moved = false;
    dragState.downX = dragState.lastX = e.clientX;
    dragState.downY = dragState.lastY = e.clientY;
    stage.setPointerCapture(e.pointerId);
    markDirty();
  };
  const onPointerMove = (e: PointerEvent): void => {
    if (!sc?.interactive || !dragState.dragging) return;
    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    if (Math.hypot(e.clientX - dragState.downX, e.clientY - dragState.downY) > 4) dragState.moved = true;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    if (dragState.mode === 'pan') topoPan(cam, dx, dy, h, limits());
    else topoOrbit(cam, dx, dy, limits());
    markDirty();
  };
  const onPointerUp = (e: PointerEvent): void => {
    if (!dragState.dragging) return;
    const wasClick = !dragState.moved;
    dragState.dragging = false;
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    if (wasClick && e.type === 'pointerup' && e.button === 0) handlers.onBackgroundClick();
    markDirty();
  };
  /**
   * «Захват» колеса: после клика по карте колесо зумит без Ctrl. Пока карта не захвачена,
   * колесо без модификатора прокручивает страницу, как обычно.
   */
  let wheelCaptured = false;
  const releaseWheel = (): void => {
    wheelCaptured = false;
  };
  const onStageDown = (): void => {
    wheelCaptured = true;
  };
  const onDocPointerDown = (e: PointerEvent): void => {
    if (!(e.target instanceof Node) || !stage.contains(e.target)) releaseWheel();
  };
  const onDocKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') releaseWheel();
  };
  const onWheel = (e: WheelEvent): void => {
    if (!sc?.interactive || !(wheelCaptured || e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    topoWheelZoom(cam, e.deltaY, limits());
    markDirty();
  };
  const onContextMenu = (e: Event): void => {
    if (sc?.interactive) e.preventDefault();
  };
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);
  stage.addEventListener('contextmenu', onContextMenu);
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('pointerdown', onStageDown);
  stage.addEventListener('pointerleave', releaseWheel);
  stage.ownerDocument.addEventListener('pointerdown', onDocPointerDown, true);
  stage.ownerDocument.addEventListener('keydown', onDocKeyDown);

  /* ---- наблюдатели ---- */
  const resize = (): void => {
    const nw = Math.max(1, stage.clientWidth);
    const nh = Math.max(1, stage.clientHeight);
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    markDirty();
  };
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  ro?.observe(stage);
  const io =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            const next = entries[0]?.isIntersecting ?? true;
            if (next === visible) return;
            visible = next;
            if (visible) markDirty();
            else stopLoop();
          },
          { threshold: 0.02 },
        );
  io?.observe(stage);
  const onVisibility = (): void => (document.hidden ? stopLoop() : markDirty());
  document.addEventListener('visibilitychange', onVisibility);
  const onLost = (e: Event): void => {
    e.preventDefault();
    handlers.onContextLost();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  const unregBloom = registerBloomCanvas(canvas, renderNow);

  /* ---- update ---- */
  let prev: Topo3dScene | null = null;

  const update = (next: Topo3dScene): void => {
    if (disposed) return;
    const p = prev;
    sc = next;
    prev = next;

    const terrainChanged =
      !p ||
      p.surface !== next.surface ||
      p.halfW !== next.halfW ||
      p.halfD !== next.halfD ||
      p.relief !== next.relief ||
      p.resolution !== next.resolution ||
      p.frame !== next.frame ||
      p.spikes.length > 0 !== next.spikes.length > 0;
    if (terrainChanged) rebuildTerrain(next);
    if (!p || p.zones !== next.zones) syncZoneSdf(next.zones);

    if (!p || p.layers !== next.layers || p.layerSurfaces !== next.layerSurfaces || p.layerOffsets !== next.layerOffsets || p.skin !== next.skin || p.halfW !== next.halfW || p.halfD !== next.halfD) {
      rebuildLayers(next);
    }

    // анимация спайков: перезапуск извержения при смене набора
    const sig = next.spikes.map((q) => `${q.wx.toFixed(2)},${q.wz.toFixed(2)},${q.amplitude}`).join('|');
    if (next.spikes.length > 0) {
      spikeAnim.active = next.spikes;
      if (sig !== spikeSig || spikeAnim.phase === 'idle' || spikeAnim.phase === 'retracting') {
        spikeAnim.phase = 'erupting';
        spikeAnim.timer = 0;
        spikeAnim.blend = 0;
      }
    } else if (spikeAnim.blend > 0.001) {
      spikeAnim.phase = 'retracting';
      spikeAnim.timer = 0;
    } else {
      spikeAnim.phase = 'idle';
    }
    spikeSig = sig;

    applyTheme(next);
    rebuildOverlay(next);

    const viewChanged =
      !p ||
      p.view !== next.view ||
      p.yawDeg !== next.yawDeg ||
      p.pitchDeg !== next.pitchDeg ||
      p.layers.length > 0 !== next.layers.length > 0 ||
      p.topLayerCeiling !== next.topLayerCeiling ||
      p.halfW !== next.halfW ||
      p.halfD !== next.halfD;
    if (viewChanged) {
      if (!p) Object.assign(cam, topoCreateCamera(next.view, next.yawDeg, next.pitchDeg));
      topoApplyViewPreset(cam, next.view, {
        ...limits(),
        yawDeg: next.yawDeg,
        pitchDeg: next.pitchDeg,
        hasLayers: next.layers.length > 0,
      });
    }
    markDirty();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    stopLoop();
    unregBloom();
    ro?.disconnect();
    io?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('webglcontextlost', onLost);
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerup', onPointerUp);
    stage.removeEventListener('pointercancel', onPointerUp);
    stage.removeEventListener('contextmenu', onContextMenu);
    stage.removeEventListener('wheel', onWheel);
    stage.removeEventListener('pointerdown', onStageDown);
    stage.removeEventListener('pointerleave', releaseWheel);
    stage.ownerDocument.removeEventListener('pointerdown', onDocPointerDown, true);
    stage.ownerDocument.removeEventListener('keydown', onDocKeyDown);
    clearGroup(terrainGroup);
    clearGroup(layersGroup);
    clearGroup(overlayGroup);
    clearGroup(gaugeGroup);
    disposeAll(terrainDisposables);
    disposeAll(layerDisposables);
    disposeAll(overlayDisposables);
    terrainDisposables = layerDisposables = overlayDisposables = [];
    sdfTexA.dispose();
    sdfTexB.dispose();
    terrainMat.dispose();
    renderer.dispose();
  };

  return {
    update,
    resize,
    zoomBy: (factor: number): void => {
      topoZoom(cam, factor, limits());
      markDirty();
    },
    dispose,
  };
}
