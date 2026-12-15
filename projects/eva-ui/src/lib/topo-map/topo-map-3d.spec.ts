import {
  TOPO_DEG,
  TOPO_MAX_PITCH,
  TOPO_MIN_DIST,
  TOPO_MIN_PITCH,
  topoApplyViewPreset,
  topoBakeZoneSdf,
  topoBuildGridSurface,
  topoClampCameraGoals,
  topoComputeMaxDist,
  topoComputePanLimit,
  topoCreateCamera,
  topoEffectiveContourLevels,
  topoEvalSpikesAt,
  topoFromHalfFloat,
  topoLayerOffsets,
  topoNormalizeSpikes,
  topoNormalizedWaterLevel,
  topoOrbit,
  topoPan,
  topoPlaneHalfDims,
  topoResolveSurface3d,
  topoResolveZones,
  topoSdPolygon,
  topoSdRadial,
  topoSpikeEruptionCurve,
  topoStepCamera,
  topoTelemetryText,
  topoToHalfFloat,
  topoWheelZoom,
  topoZoneSd,
  topoZoom,
  type TopoCameraLimits,
} from './topo-map-3d-model';
import { topoGenerateCustomElevation } from './topo-map-terrain';
import { buildTopoSkin, topoSkinFor } from './topo-map-skin';
import { EVA_TOKEN_DEFAULTS } from '../theme/eva-tokens';

const LIM: TopoCameraLimits = { aspect: 1.6, allowLayerZoom: false, topLayerCeiling: 0, halfW: 5, halfD: 5 };

describe('topo-map 3d: SDF зон', () => {
  const square: [number, number][] = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];

  it('полигон: внутри отрицательно, снаружи положительно, на границе ноль', () => {
    expect(topoSdPolygon(0, 0, square)).toBeCloseTo(-0.5, 6);
    expect(topoSdPolygon(1, 0, square)).toBeCloseTo(0.5, 6);
    expect(topoSdPolygon(0.5, 0, square)).toBeCloseTo(0, 6);
  });

  it('круг и радиальный сектор', () => {
    const [circle] = topoResolveZones([{ x: 0.2, z: -0.1, radius: 0.3 }], true);
    expect(circle).toBeDefined();
    if (!circle) return;
    expect(topoZoneSd(circle, 0.2, -0.1)).toBeCloseTo(-0.3, 6);
    expect(topoZoneSd(circle, 0.5, -0.1)).toBeCloseTo(0, 6);
    const r = topoSdRadial(0, 0, 0, 0, 0.5, 12, 1);
    expect(r).toBeLessThan(0);
    expect(topoSdRadial(1, 0, 0, 0, 0.5, 12, 1)).toBeGreaterThan(0);
  });

  it('зоны: выключены — пусто, максимум 8, радиус из км', () => {
    expect(topoResolveZones([{ x: 0, z: 0 }], false)).toHaveLength(0);
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `z${i}`, x: 0, z: 0 }));
    expect(topoResolveZones(many, true)).toHaveLength(8);
    const [z] = topoResolveZones([{ x: 0, z: 0, radiusKm: 6 }], true, 12);
    expect(z?.rad).toBeCloseTo(0.5, 6);
  });

  it('запекание SDF пишет half float в нужный канал', () => {
    const size = 8;
    const a = new Uint16Array(size * size * 4);
    const b = new Uint16Array(size * size * 4);
    const zones = topoResolveZones([{ x: 0, z: 0, radius: 0.5 }], true);
    topoBakeZoneSdf(zones, a, b, size);
    const centre = (size / 2) * size * 4 + (size / 2) * 4;
    expect(topoFromHalfFloat(a[centre] ?? 0)).toBeLessThan(0);
    // канал зоны 1 пуст — далёкое расстояние 2.0
    expect(topoFromHalfFloat(a[centre + 1] ?? 0)).toBeCloseTo(2, 3);
    expect(topoFromHalfFloat(b[0] ?? 0)).toBeCloseTo(2, 3);
  });

  it('half float: круговая конвертация', () => {
    for (const v of [0, 1, -1, 0.5, 2, -0.3125, 0.0001]) {
      expect(topoFromHalfFloat(topoToHalfFloat(v))).toBeCloseTo(v, 3);
    }
  });
});

describe('topo-map 3d: выбор уровней контуров', () => {
  it('step перекрывает contourLevels и зажимается в [4, 64]', () => {
    expect(topoEffectiveContourLevels(1000, 22, 100)).toBe(10);
    expect(topoEffectiveContourLevels(1000, 22, 1)).toBe(64);
    expect(topoEffectiveContourLevels(10, 22, 100)).toBe(4);
    expect(topoEffectiveContourLevels(1000, 22)).toBe(22);
    expect(topoEffectiveContourLevels(1000, 2)).toBe(4);
    expect(topoEffectiveContourLevels(1000, 500)).toBe(64);
  });

  it('уровень воды нормируется и отключается на плоской поверхности', () => {
    expect(topoNormalizedWaterLevel(undefined, false, 0, 100)).toBe(-1);
    expect(topoNormalizedWaterLevel(50, true, 0, 100)).toBe(-1);
    expect(topoNormalizedWaterLevel(50, false, 0, 100)).toBeCloseTo(0.5, 6);
    expect(topoNormalizedWaterLevel(-10, false, 0, 100)).toBe(0.002);
    expect(topoNormalizedWaterLevel(999, false, 0, 100)).toBe(0.95);
  });
});

describe('topo-map 3d: поверхность', () => {
  it('сетка нормируется и билинейно выбирается', () => {
    const s = topoBuildGridSurface([
      [0, 10],
      [0, 10],
    ]);
    expect(s.range).toEqual([0, 10]);
    expect(s.normAt(1, 0)).toBeCloseTo(1, 6);
    expect(s.normAt(-1, 0)).toBeCloseTo(0, 6);
    expect(s.valueAt(0, 0)).toBeCloseTo(5, 6);
    expect(s.isFlat).toBe(false);
  });

  it('flat и вырожденная сетка — плоские; диапазон по altitude маркеров', () => {
    expect(topoResolveSurface3d('flat').isFlat).toBe(true);
    expect(topoBuildGridSurface([[1]]).isFlat).toBe(true);
    expect(topoResolveSurface3d('flat', undefined, [{ id: 'a', label: 'a', altitude: 300 }]).range[1]).toBe(450);
  });

  it('функция sample и процедурный рельеф детерминированы', () => {
    const fn = topoResolveSurface3d({ type: 'custom', sample: (x, z) => x + z, range: [-2, 2] });
    expect(fn.isFlat).toBe(false);
    const a = topoGenerateCustomElevation({ type: 'custom', seed: 7 }, 16);
    const b = topoGenerateCustomElevation({ type: 'custom', seed: 7 }, 16);
    expect(a.data).toEqual(b.data);
    expect(a.range).toEqual([0, 1600]);
    const flat = a.data.flat();
    expect(Math.min(...flat)).toBeCloseTo(0, 4);
    expect(Math.max(...flat)).toBeCloseTo(1600, 4);
  });

  it('соотношение сторон даёт половины плоскости', () => {
    expect(topoPlaneHalfDims(1)).toEqual([5, 5]);
    expect(topoPlaneHalfDims(2)).toEqual([5, 2.5]);
    expect(topoPlaneHalfDims(0.5)).toEqual([2.5, 5]);
    expect(topoPlaneHalfDims(Number.NaN)).toEqual([5, 5]);
  });
});

describe('topo-map 3d: спайки и слои', () => {
  it('спайки: пик в центре выше, чем на краю; blend=0 даёт ноль', () => {
    const [sp] = topoNormalizeSpikes([{ x: 0, z: 0, amplitude: 2 }], 5, 5);
    expect(sp).toBeDefined();
    if (!sp) return;
    const centre = topoEvalSpikesAt(0, 0, [sp], 1);
    expect(centre).toBeGreaterThan(topoEvalSpikesAt(3, 3, [sp], 1));
    expect(topoEvalSpikesAt(0, 0, [sp], 0)).toBe(0);
  });

  it('кривая извержения монотонна и заканчивается единицей', () => {
    let prev = -1;
    for (const t of [0, 0.02, 0.05, 0.1, 0.14, 0.18, 0.3]) {
      const v = topoSpikeEruptionCurve(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(topoSpikeEruptionCurve(1)).toBe(1);
    expect(topoSpikeEruptionCurve(-1)).toBe(0);
  });

  it('слои раскладываются выше потолка и друг над другом', () => {
    const { offsets, topLayerCeiling } = topoLayerOffsets(
      [
        { id: 'a', kind: 'heatmap' },
        { id: 'b', kind: 'grid', tilt: 10 },
      ],
      { basePeakCeiling: 1.5, terrainPeakY: 1.5, layerGap: 1.45, isFlat: false },
    );
    expect(offsets).toHaveLength(2);
    expect(offsets[0] ?? 0).toBeGreaterThan(1.5);
    expect(offsets[1] ?? 0).toBeGreaterThan(offsets[0] ?? 0);
    expect(topLayerCeiling).toBeGreaterThanOrEqual(offsets[1] ?? 0);
  });
});

describe('topo-map 3d: камера', () => {
  it('пресет top: сверху, рысканье 0, предельный тангаж', () => {
    const cam = topoCreateCamera('3d', 22);
    topoApplyViewPreset(cam, 'top', { ...LIM, yawDeg: 22, hasLayers: false });
    expect(cam.goalYaw).toBe(0);
    expect(cam.goalPitch).toBeCloseTo(TOPO_MAX_PITCH, 6);
    expect(cam.goalTargetY).toBe(0);
  });

  it('тангаж зажимается пресетом и орбитой', () => {
    const cam = topoCreateCamera('3d', 22, 5);
    expect(cam.pitch).toBeCloseTo(TOPO_MIN_PITCH, 6);
    topoOrbit(cam, 0, 100000, LIM);
    expect(cam.goalPitch).toBeCloseTo(TOPO_MAX_PITCH, 6);
    topoOrbit(cam, 0, -100000, LIM);
    expect(cam.goalPitch).toBeCloseTo(TOPO_MIN_PITCH, 6);
  });

  it('орбита: сдвиг вправо уменьшает рысканье', () => {
    const cam = topoCreateCamera('3d', 22);
    const before = cam.goalYaw;
    topoOrbit(cam, 40, 0, LIM);
    expect(cam.goalYaw).toBeLessThan(before);
  });

  it('зум ограничен минимальной и максимальной дистанцией', () => {
    const cam = topoCreateCamera('3d', 22);
    topoZoom(cam, 0.0001, LIM);
    expect(cam.goalDist).toBeCloseTo(TOPO_MIN_DIST, 6);
    const maxD = topoComputeMaxDist(cam.goalPitch, LIM.aspect, false, 0, 5, 5);
    topoZoom(cam, 1e6, LIM);
    expect(cam.goalDist).toBeCloseTo(maxD, 6);
    topoWheelZoom(cam, -1e6, LIM);
    expect(cam.goalDist).toBeCloseTo(TOPO_MIN_DIST, 6);
  });

  it('слои расширяют предел отдаления', () => {
    const plain = topoComputeMaxDist(0.6, 1.6, false, 3, 5, 5);
    const layered = topoComputeMaxDist(0.6, 1.6, true, 3, 5, 5);
    expect(layered).toBeGreaterThan(plain);
  });

  it('пан и границы панорамирования', () => {
    const cam = topoCreateCamera('3d', 0);
    topoPan(cam, -100000, 0, 600, LIM);
    const maxD = topoComputeMaxDist(cam.goalPitch, LIM.aspect, false, 0, 5, 5);
    const [limX] = topoComputePanLimit(cam.goalDist, maxD, LIM.aspect, 5, 5);
    expect(Math.abs(cam.goalTargetX)).toBeLessThanOrEqual(limX + 1e-9);
    cam.goalTargetZ = 999;
    topoClampCameraGoals(cam, LIM);
    expect(cam.goalTargetZ).toBeLessThan(5);
  });

  it('шаг камеры сходится к цели и останавливается', () => {
    const cam = topoCreateCamera('3d', 0);
    cam.goalYaw = 1;
    let moving = true;
    for (let i = 0; i < 400 && moving; i++) moving = topoStepCamera(cam, 0.016, false);
    expect(moving).toBe(false);
    expect(cam.yaw).toBeCloseTo(1, 6);
  });

  it('телеметрия: азимут по модулю 360, дополнение нулями', () => {
    expect(topoTelemetryText(22, 38)).toBe('AZM 022° · ELV 38°');
    expect(TOPO_DEG).toBeCloseTo(Math.PI / 180, 12);
  });
});

describe('topo-map skin', () => {
  it('custom строится из токенов, остальные темы — статические', () => {
    const fromTokens = topoSkinFor('custom', { ...EVA_TOKEN_DEFAULTS, accent: [243, 65, 97, 1], alert: [255, 106, 61, 1] });
    expect(fromTokens.frame).toBe('#f34161');
    expect(fromTokens.tones.red).toBe('#ff6a3d');
    expect(topoSkinFor('original', EVA_TOKEN_DEFAULTS).bg).toBe('#020503');
    expect(topoSkinFor('mono', EVA_TOKEN_DEFAULTS).tones.red).toBe('#ffffff');
    expect(fromTokens.tones.amber).not.toBe(fromTokens.frame);
    const custom = buildTopoSkin({ ...EVA_TOKEN_DEFAULTS, accent: [0, 200, 255, 1] });
    expect(custom.tones.amber).not.toBe(custom.carto.linePrimary);
    expect(buildTopoSkin({ ...EVA_TOKEN_DEFAULTS, marker: [255, 255, 255, 1] }).tones.amber).toBe('#ffffff');
    expect(custom.carto.linePrimary).toBe('#00c8ff');
    for (const v of [custom.bg, custom.floorTint, custom.carto.bedMid, custom.carto.glow]) {
      expect(v).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
