import {
  TOPO_DEFAULT_TERRARIUM_URL,
  topoAsyncSurfaceKey,
  topoCombineElevationTiles,
  topoDecodeDemPixel,
  topoFillTileUrl,
  topoGeoMetrics,
  topoIsAbortError,
  topoLatLngToTileXY,
  topoLoadImagePixels,
  topoLoadSurface,
  topoNormalizeTileLayout,
  topoPickGeoZoom,
  topoResampleElevation,
  topoSampleGeoElevation,
  topoSampleHeightmapImage,
  topoSampleTilesElevation,
  type TopoPixelLoader,
  type TopoTilePixels,
} from './topo-map-dem';
import { topoIsAsyncSurface, topoResolveSurface } from './topo-map-model';

/** Однотонный тайл `size × size` с одним RGB-значением. */
function solidTile(r: number, g: number, b: number, size = 4): TopoTilePixels {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width: size, height: size };
}

/** Terrarium-пиксель для высоты в метрах (целой). */
function terrarium(h: number): [number, number, number] {
  const v = h + 32768;
  return [Math.floor(v / 256), Math.floor(v % 256), 0];
}

describe('topo-map-dem: декодирование', () => {
  it('Terrarium: r*256 + g + b/256 - 32768', () => {
    expect(topoDecodeDemPixel(128, 0, 0, 'terrarium', [0, 1])).toBe(0);
    expect(topoDecodeDemPixel(131, 232, 128, 'terrarium', [0, 1])).toBeCloseTo(3 * 256 + 232 + 0.5, 5);
    expect(topoDecodeDemPixel(0, 0, 0, 'terrarium', [0, 1])).toBe(-32768);
  });

  it('Mapbox: -10000 + (r*65536 + g*256 + b) * 0.1', () => {
    expect(topoDecodeDemPixel(0, 0, 0, 'mapbox', [0, 1])).toBe(-10000);
    expect(topoDecodeDemPixel(1, 134, 160, 'mapbox', [0, 1])).toBeCloseTo(-10000 + 100000 * 0.1, 5);
  });

  it('grayscale растягивает яркость на диапазон', () => {
    expect(topoDecodeDemPixel(0, 0, 0, 'grayscale', [100, 500])).toBe(100);
    expect(topoDecodeDemPixel(255, 255, 255, 'grayscale', [100, 500])).toBeCloseTo(500, 5);
  });
});

describe('topo-map-dem: Web Mercator', () => {
  it('центр мира на нулевом зуме и экватор', () => {
    const [x, y] = topoLatLngToTileXY(0, 0, 1);
    expect(x).toBeCloseTo(1, 6);
    expect(y).toBeCloseTo(1, 6);
  });

  it('широта зажимается в пределах Mercator', () => {
    const [, y] = topoLatLngToTileXY(90, 0, 2);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThan(0.01);
  });

  it('зум растёт при уменьшении радиуса и всегда в 2..14', () => {
    const wide = topoPickGeoZoom(46, 200);
    const narrow = topoPickGeoZoom(46, 2);
    expect(narrow).toBeGreaterThan(wide);
    expect(topoPickGeoZoom(0, 0.001)).toBeLessThanOrEqual(14);
    expect(topoPickGeoZoom(0, 1e6)).toBeGreaterThanOrEqual(2);
  });

  it('метрики не разгоняют число тайлов сверх лимита', () => {
    const m = topoGeoMetrics({ type: 'geo', lat: 46, lng: 7, radiusKm: 50, zoom: 14 });
    expect(m.halfTiles * 2).toBeLessThanOrEqual(7.0001);
    expect(m.zoom).toBeLessThan(14);
  });

  it('подстановка {z}/{x}/{y}', () => {
    expect(topoFillTileUrl('https://t/{z}/{x}/{y}.png', 5, 10, 12)).toBe('https://t/5/10/12.png');
    expect(TOPO_DEFAULT_TERRARIUM_URL).toContain('{z}/{x}/{y}');
  });
});

describe('topo-map-dem: ресэмплинг и склейка', () => {
  it('билинейный ресэмплинг сохраняет углы', () => {
    const out = topoResampleElevation(
      [
        [0, 10],
        [20, 30],
      ],
      3,
      3,
    );
    expect(out[0]?.[0]).toBe(0);
    expect(out[0]?.[2]).toBe(10);
    expect(out[2]?.[0]).toBe(20);
    expect(out[2]?.[2]).toBe(30);
    expect(out[1]?.[1]).toBeCloseTo(15, 6);
  });

  it('вырожденная сетка даёт нули', () => {
    expect(topoResampleElevation([[5]], 2, 2)).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  it('склейка 1×2: общая граница усредняется, размер rows*(n-1)+1', () => {
    const a = [
      [0, 10],
      [0, 10],
    ];
    const b = [
      [30, 40],
      [30, 40],
    ];
    const res = topoCombineElevationTiles([[a, b]], { tileResolution: 8 });
    expect(res.cols).toBe(2);
    expect(res.rows).toBe(1);
    expect(res.data.length).toBe(8);
    expect(res.data[0]?.length).toBe(15);
    expect(res.data[0]?.[0]).toBe(0);
    expect(res.data[0]?.[7]).toBeCloseTo((10 + 30) / 2, 6);
    expect(res.data[0]?.[14]).toBe(40);
    expect(res.aspect).toBe(2);
    expect(res.range).toEqual([0, 40]);
  });

  it('пустой тайл даёт нули, пустой вход — сетку 2×2', () => {
    const a = [
      [5, 5],
      [5, 5],
    ];
    const res = topoCombineElevationTiles([[a, null]], { tileResolution: 8 });
    expect(res.data[0]?.[14]).toBe(0);
    expect(topoCombineElevationTiles([]).data).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  it('seamBlend сглаживает шов, не меняя краёв', () => {
    const lo = [
      [0, 0],
      [0, 0],
    ];
    const hi = [
      [100, 100],
      [100, 100],
    ];
    const res = topoCombineElevationTiles([[lo, hi]], { tileResolution: 8, seamBlend: 3 });
    const row = res.data[0] ?? [];
    expect(row[6]).toBeGreaterThan(0);
    expect(row[8]).toBeLessThan(100);
  });

  it('раскладка слиппи-тайлов по x/y и плоский массив с cols', () => {
    const layout = topoNormalizeTileLayout({
      type: 'tiles',
      tiles: [
        { z: 3, x: 5, y: 2 },
        { z: 3, x: 4, y: 2 },
        { z: 3, x: 4, y: 3 },
      ],
    });
    expect(layout.length).toBe(2);
    expect(layout[0]?.length).toBe(2);
    expect((layout[0]?.[0] as { x: number }).x).toBe(4);
    expect(layout[1]?.[1]).toBeNull();

    const fn = (): number => 1;
    const flat = topoNormalizeTileLayout({ type: 'tiles', tiles: [fn, fn, fn], cols: 2 });
    expect(flat.length).toBe(2);
    expect(flat[1]?.[1]).toBeNull();
  });
});

describe('topo-map-dem: загрузка с подменой загрузчика', () => {
  it('heightmap: Terrarium-декодирование и диапазон по данным', async () => {
    const [r, g, b] = terrarium(500);
    const loader: TopoPixelLoader = () => Promise.resolve(solidTile(r, g, b));
    const res = await topoSampleHeightmapImage({ type: 'heightmap', src: 'x', encoding: 'terrarium' }, 6, { loader });
    expect(res.data.length).toBe(6);
    expect(res.range).toEqual([500, 500]);
  });

  it('heightmap grayscale отдаёт заданный диапазон', async () => {
    const loader: TopoPixelLoader = () => Promise.resolve(solidTile(255, 255, 255));
    const res = await topoSampleHeightmapImage({ type: 'heightmap', src: 'x', range: [0, 800] }, 4, { loader });
    expect(res.range).toEqual([0, 800]);
    expect(res.data[0]?.[0]).toBeCloseTo(800, 3);
  });

  it('geo: запрашивает тайлы по шаблону и собирает квадратную сетку', async () => {
    const urls: string[] = [];
    const [r, g, b] = terrarium(1200);
    const loader: TopoPixelLoader = (url) => {
      urls.push(url);
      return Promise.resolve(solidTile(r, g, b));
    };
    const res = await topoSampleGeoElevation(
      { type: 'geo', lat: 46.5, lng: 8, radiusKm: 10, tileUrl: 'https://dem.test/{z}/{x}/{y}.png' },
      16,
      { loader },
    );
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.every((u) => /^https:\/\/dem\.test\/\d+\/\d+\/\d+\.png$/.test(u))).toBe(true);
    expect(res.data.length).toBe(16);
    expect(res.range).toEqual([1200, 1200]);
    expect(res.tileCount).toBe(urls.length);
  });

  it('tiles + topoLoadSurface возвращают мету источника', async () => {
    const [r, g, b] = terrarium(100);
    const loader: TopoPixelLoader = () => Promise.resolve(solidTile(r, g, b));
    const res = await topoSampleTilesElevation(
      {
        type: 'tiles',
        tiles: [
          { z: 4, x: 8, y: 5 },
          { z: 4, x: 9, y: 5 },
        ],
      },
      { loader },
    );
    expect(res.cols).toBe(2);
    expect(res.aspect).toBe(2);

    const loaded = await topoLoadSurface({ type: 'heightmap', src: 'a', range: [0, 10] }, { loader });
    expect(loaded.meta.source).toBe('heightmap');
    expect(loaded.meta.width).toBe(128);
  });

  it('отмена: AbortError, без ложной ошибки', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const loader: TopoPixelLoader = () => Promise.resolve(solidTile(0, 0, 0));
    await expect(topoLoadSurface({ type: 'heightmap', src: 'a' }, { loader, signal: ctrl.signal })).rejects.toSatisfy(
      (e: unknown) => topoIsAbortError(e),
    );
  });

  it('ошибка загрузчика пробрасывается', async () => {
    const loader: TopoPixelLoader = () => Promise.reject(new Error('net down'));
    await expect(topoSampleHeightmapImage({ type: 'heightmap', src: 'a' }, 4, { loader })).rejects.toThrow('net down');
  });
});

describe('topo-map-dem: Image и кэш', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ошибка Image.onerror -> отклонение с понятным сообщением', async () => {
    class FailImage {
      crossOrigin = '';
      decoding = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailImage);
    await expect(topoLoadImagePixels('https://fail.test/err-1.png')).rejects.toThrow('Failed to load elevation image');
    // ошибка не кэшируется: повторный запрос снова идёт в Image
    await expect(topoLoadImagePixels('https://fail.test/err-1.png')).rejects.toThrow('Failed to load');
  });

  it('abort прерывает ожидание вызывающего', async () => {
    class HangImage {
      crossOrigin = '';
      decoding = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {}
    }
    vi.stubGlobal('Image', HangImage);
    const ctrl = new AbortController();
    const p = topoLoadImagePixels('https://hang.test/h-1.png', ctrl.signal);
    ctrl.abort();
    await expect(p).rejects.toSatisfy((e: unknown) => topoIsAbortError(e));
  });
});

describe('topo-map-dem: ключи и модель', () => {
  it('ключ стабилен для равных по содержимому поверхностей и меняется при смене входа', () => {
    expect(topoAsyncSurfaceKey({ type: 'geo', lat: 1, lng: 2 })).toBe(topoAsyncSurfaceKey({ type: 'geo', lat: 1, lng: 2 }));
    expect(topoAsyncSurfaceKey({ type: 'geo', lat: 1, lng: 2 })).not.toBe(topoAsyncSurfaceKey({ type: 'geo', lat: 1, lng: 3 }));
    expect(topoAsyncSurfaceKey({ type: 'heightmap', src: 'a.png' })).toContain('a.png');
  });

  it('topoIsAsyncSurface и плоская заглушка topoResolveSurface', () => {
    expect(topoIsAsyncSurface({ type: 'geo', lat: 0, lng: 0 })).toBe(true);
    expect(topoIsAsyncSurface('flat')).toBe(false);
    expect(topoIsAsyncSurface([[1, 2]])).toBe(false);
    const res = topoResolveSurface({ type: 'heightmap', src: 'x' }, 4);
    expect(res.cells.length).toBe(4);
    expect(res.max).toBe(0);
  });
});
