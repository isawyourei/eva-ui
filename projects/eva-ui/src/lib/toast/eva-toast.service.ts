import { Injectable, signal } from '@angular/core';

/** Вариант уведомления. */
export type EvaToastVariant = 'default' | 'mint' | 'emergency';

/** Активное уведомление. */
export interface EvaToast {
  readonly id: number;
  readonly message: string;
  readonly variant: EvaToastVariant;
  readonly label: string;
}

/** Параметры показа уведомления. */
export interface EvaToastOptions {
  readonly variant?: EvaToastVariant;
  /** Время жизни, мс; 0 — не закрывать автоматически. */
  readonly durationMs?: number;
  /** Короткая метка слева (по умолчанию зависит от варианта). */
  readonly label?: string;
}

const DEFAULT_LABELS: Record<EvaToastVariant, string> = { default: '通知', mint: '完了', emergency: '警告' };

/** Сервис уведомлений. Отображает `<eva-toast-outlet />`, размещённый в корне приложения. */
@Injectable({ providedIn: 'root' })
export class EvaToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly state = signal<readonly EvaToast[]>([]);

  /** Текущие уведомления (новые сверху). */
  readonly toasts = this.state.asReadonly();

  /** Показывает уведомление и возвращает его id. */
  show(message: string, options: EvaToastOptions = {}): number {
    const variant = options.variant ?? 'default';
    const id = this.nextId++;
    const toast: EvaToast = { id, message, variant, label: options.label ?? DEFAULT_LABELS[variant] };
    this.state.update((list) => [toast, ...list]);
    const duration = options.durationMs ?? 3000;
    if (duration > 0) this.timers.set(id, setTimeout(() => this.dismiss(id), duration));
    return id;
  }

  /** Закрывает уведомление. */
  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) clearTimeout(timer);
    this.timers.delete(id);
    this.state.update((list) => list.filter((t) => t.id !== id));
  }
}
