import { buildHexFieldSkin, hexFieldSkinFor } from '../hex-field/eva-hex-field-skin';
import { buildWaveformSkin, waveformSkinFor } from '../waveform/eva-waveform-skin';
import { EVA_TOKEN_DEFAULTS, readEvaTokens, type EvaTokens } from './eva-tokens';

/** Токены с заметно отличным акцентом, чтобы убедиться, что скин берёт именно их. */
function customTokens(accent: string): EvaTokens {
  const el = document.createElement('div');
  document.body.appendChild(el);
  el.style.setProperty('--eu-accent', accent);
  el.style.setProperty('--eu-alert', '#00ff00');
  const t = readEvaTokens(el);
  el.remove();
  return t;
}

describe('скины из токенов', () => {
  it('hex-field: crimson строится из токенов и не содержит захардкоженного REI-малинового', () => {
    const skin = hexFieldSkinFor('crimson', customTokens('#123456'));
    expect(skin.wire[0]).toBe('rgba(18, 52, 86, 1)');
    expect(skin.operation[1]).toBe('rgba(18, 52, 86, 0.74)');
    expect(JSON.stringify(skin)).not.toContain('225, 29, 72');
    expect(JSON.stringify(skin)).not.toContain('244, 63, 94');
    // alert задаёт пробоину
    expect(skin.breach[0]).toBe('rgba(0, 255, 0, 0.95)');
  });

  it('hex-field: пересчёт при смене токенов даёт другой скин', () => {
    const a = buildHexFieldSkin(customTokens('#123456'));
    const b = buildHexFieldSkin(customTokens('#654321'));
    expect(a.wire[0]).not.toBe(b.wire[0]);
  });

  it('hex-field: original, modern и mono возвращают статические значения', () => {
    const t = customTokens('#123456');
    expect(hexFieldSkinFor('original', t).wire[0]).toBe('#2f3ac2');
    expect(hexFieldSkinFor('modern', t).spreadBg).toBe('#18181b');
    expect(hexFieldSkinFor('mono', t).spreadBg).toBe('#171717');
  });

  it('waveform: crimson строится из токенов без REI-значений', () => {
    const skin = waveformSkinFor('crimson', customTokens('#123456'));
    expect(skin.back).toBe('rgba(18, 52, 86, 0.42)');
    expect(skin.trim[1]).toBe('rgba(0, 255, 0, 0.92)');
    expect(JSON.stringify(skin)).not.toContain('225, 29, 72');
  });

  it('waveform: original, modern и mono сохраняют значения из React-кита', () => {
    const t = customTokens('#123456');
    expect(waveformSkinFor('original', t).bg).toBe('#060405');
    expect(waveformSkinFor('modern', t).rail).toBe('#8c2810');
    expect(waveformSkinFor('mono', t).scale).toBe('#9c9c9c');
  });

  it('waveform: буфер из токенов по умолчанию даёт полный скин', () => {
    const skin = buildWaveformSkin(EVA_TOKEN_DEFAULTS);
    expect(skin.main).toHaveLength(3);
    expect(skin.dummy).toHaveLength(2);
    expect(skin.trim).toHaveLength(2);
  });
});
