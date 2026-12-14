import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Вид значка. `accent` — основной акцентный цвет темы. */
export type EvaBadgeVariant = 'accent' | 'blue' | 'mint' | 'emergency' | 'red-plate' | 'monolith';

/** Значок статуса: `<eva-badge variant="mint">Онлайн</eva-badge>`. */
@Component({
  selector: 'eva-badge',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'eu-badge',
    '[attr.data-variant]': 'dataVariant()',
  },
})
export class EvaBadgeComponent {
  /** Вид значка. */
  readonly variant = input<EvaBadgeVariant>('accent');

  protected readonly dataVariant = computed(() => {
    const v = this.variant();
    return v === 'accent' ? null : v;
  });
}
