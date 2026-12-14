import { Injectable, signal } from '@angular/core';

/** Вид звукового сигнала. */
export type EvaSfxKind = 'click' | 'select' | 'confirm' | 'alert' | 'cut';

const STORAGE_KEY = 'eva-ui:sfx';

/**
 * Синтезированные звуки консоли (Web Audio, без аудиофайлов).
 * По умолчанию ВЫКЛЮЧЕНЫ; включение запоминается в localStorage: `sfx.setEnabled(true)`.
 * Компоненты вызывают `play()` сами, при выключенном сервисе вызов ничего не делает.
 */
@Injectable({ providedIn: 'root' })
export class EvaSfxService {
  private ctx: AudioContext | null = null;
  private readonly state = signal(this.readStored());

  /** Включены ли звуки (signal только для чтения). */
  readonly enabled = this.state.asReadonly();

  /** Включает или выключает звуки и запоминает выбор. */
  setEnabled(on: boolean): void {
    this.state.set(on);
    try {
      localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      /* хранилище недоступно — выбор живёт до перезагрузки */
    }
  }

  /** Проигрывает сигнал, если звуки включены и браузер разрешает аудио. */
  play(kind: EvaSfxKind = 'click'): void {
    if (!this.state() || typeof window === 'undefined') return;
    try {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx ??= new Ctor();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.beep(this.ctx, kind);
    } catch {
      /* автоплей или аудиоконтекст запрещены — молча пропускаем */
    }
  }

  private beep(ctx: AudioContext, kind: EvaSfxKind): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const f = osc.frequency;
    const g = gain.gain;
    let end = 0.04;
    switch (kind) {
      case 'click':
        osc.type = 'square';
        f.setValueAtTime(980, now);
        f.exponentialRampToValueAtTime(520, now + 0.032);
        g.setValueAtTime(0.045, now);
        g.exponentialRampToValueAtTime(0.001, now + 0.036);
        end = 0.04;
        break;
      case 'select':
        osc.type = 'triangle';
        f.setValueAtTime(1240, now);
        f.setValueAtTime(1560, now + 0.028);
        g.setValueAtTime(0.05, now);
        g.exponentialRampToValueAtTime(0.001, now + 0.065);
        end = 0.07;
        break;
      case 'confirm':
        osc.type = 'square';
        f.setValueAtTime(880, now);
        f.setValueAtTime(1320, now + 0.045);
        g.setValueAtTime(0.05, now);
        g.exponentialRampToValueAtTime(0.001, now + 0.11);
        end = 0.12;
        break;
      case 'alert':
        osc.type = 'sawtooth';
        f.setValueAtTime(640, now);
        f.setValueAtTime(480, now + 0.06);
        g.setValueAtTime(0.055, now);
        g.exponentialRampToValueAtTime(0.001, now + 0.16);
        end = 0.17;
        break;
      case 'cut':
        osc.type = 'square';
        f.setValueAtTime(760, now);
        g.setValueAtTime(0.04, now);
        g.exponentialRampToValueAtTime(0.001, now + 0.025);
        end = 0.03;
        break;
    }
    osc.start(now);
    osc.stop(now + end);
  }

  private readStored(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
