import { computed, Directive, input } from '@angular/core';

/** Вид кнопки EVA-UI. `secondary` — оформление по умолчанию. */
export type EvaButtonVariant = 'primary' | 'secondary' | 'nominal' | 'emergency' | 'monolith';

/**
 * Кнопка в стиле EVA. Применяется к нативным `<button>` и `<a>`:
 * `<button evaButton variant="primary">Сохранить</button>`.
 */
@Directive({
  selector: 'button[evaButton], a[evaButton]',
  host: {
    class: 'eu-btn',
    '[attr.data-variant]': 'dataVariant()',
  },
})
export class EvaButtonDirective {
  /** Вид кнопки. */
  readonly variant = input<EvaButtonVariant>('secondary');

  protected readonly dataVariant = computed(() => {
    const v = this.variant();
    return v === 'secondary' ? null : v;
  });
}
