import {
  EVA_TOKEN_DEFAULTS,
  darken,
  lighten,
  mixRgba,
  parseEvaColor,
  readEvaTokens,
  rgbaCss,
  withAlpha,
} from './eva-tokens';
import { buildTopoSkin } from '../topo-map/topo-map-skin';

describe('parseEvaColor', () => {
  it('разбирает #rgb, #rrggbb и #rrggbbaa', () => {
    expect(parseEvaColor('#f34161')).toEqual([243, 65, 97, 1]);
    expect(parseEvaColor('#fff')).toEqual([255, 255, 255, 1]);
    expect(parseEvaColor('#00000080')?.[3]).toBeCloseTo(128 / 255, 5);
  });

  it('разбирает rgb() и rgba() с запятыми и с пробелами, включая проценты', () => {
    expect(parseEvaColor('rgb(10, 20, 30)')).toEqual([10, 20, 30, 1]);
    expect(parseEvaColor('rgba(243, 65, 97, 0.5)')).toEqual([243, 65, 97, 0.5]);
    expect(parseEvaColor('rgb(100% 0% 50% / 25%)')).toEqual([255, 0, 128, 0.25]);
  });

  it('разбирает color(srgb …) с долями 0–1', () => {
    expect(parseEvaColor('color(srgb 1 0.5 0 / 0.5)')).toEqual([255, 128, 0, 0.5]);
  });

  it('transparent — полностью прозрачный цвет', () => {
    expect(parseEvaColor('transparent')).toEqual([0, 0, 0, 0]);
  });

  it('для нераспознанной строки (color-mix и т.п.) возвращает null без canvas', () => {
    expect(parseEvaColor('color-mix(in srgb, red 50%, blue)')).toBeNull();
    expect(parseEvaColor('')).toBeNull();
    expect(parseEvaColor('не цвет')).toBeNull();
  });
});

describe('mixRgba / withAlpha / lighten / darken', () => {
  it('mixRgba интерполирует каналы и альфу, t зажимается', () => {
    expect(mixRgba([0, 0, 0, 0], [200, 100, 50, 1], 0.5)).toEqual([100, 50, 25, 0.5]);
    expect(mixRgba([0, 0, 0, 1], [255, 255, 255, 1], 2)).toEqual([255, 255, 255, 1]);
  });

  it('withAlpha меняет только альфу и зажимает её', () => {
    expect(withAlpha([1, 2, 3, 1], 0.3)).toEqual([1, 2, 3, 0.3]);
    expect(withAlpha([1, 2, 3, 1], 5)).toEqual([1, 2, 3, 1]);
  });

  it('lighten смешивает с белым, darken с чёрным', () => {
    expect(lighten([0, 0, 0, 1], 0.5)).toEqual([128, 128, 128, 1]);
    expect(darken([200, 200, 200, 1], 0.5)).toEqual([100, 100, 100, 1]);
  });

  it('rgbaCss формирует строку с переопределением альфы', () => {
    expect(rgbaCss([1, 2, 3, 0.5])).toBe('rgba(1, 2, 3, 0.5)');
    expect(rgbaCss([1, 2, 3, 0.5], 0.2)).toBe('rgba(1, 2, 3, 0.2)');
  });
});

describe('readEvaTokens', () => {
  it('читает токены из style хоста и подставляет запасные для пустых', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    el.style.setProperty('--eu-accent', '#0af');
    el.style.setProperty('--eu-alert', '#ff0000');
    const t = readEvaTokens(el);
    expect(t.accent).toEqual([0, 170, 255, 1]);
    expect(t.alert).toEqual([255, 0, 0, 1]);
    // не задано — запасное значение
    expect(t.bg).toEqual(EVA_TOKEN_DEFAULTS.bg);
    el.remove();
  });

  it('читает --eu-warn, а топо-карта берёт из него жёлтый тон', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    el.style.setProperty('--eu-warn', '#102030');
    const t = readEvaTokens(el);
    expect(t.warn).toEqual([16, 32, 48, 1]);
    expect(buildTopoSkin(t).tones.yellow).toBe('#102030');
    el.remove();
  });

  it('без элемента отдаёт запасные значения', () => {
    expect(readEvaTokens(null)).toEqual(EVA_TOKEN_DEFAULTS);
  });
});
