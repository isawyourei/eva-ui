import { Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EvaOverlayThemeDirective } from '../overlay/eva-overlay-theme.directive';

let tooltipSeq = 0;

/** Содержимое подсказки. */
@Component({
  selector: 'eva-tooltip-panel',
  hostDirectives: [EvaOverlayThemeDirective],
  template: `<div class="eu-tooltip" role="tooltip" [id]="id">{{ text }}</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaTooltipPanelComponent {
  text = '';
  id = '';
}

/**
 * Подсказка: `<button evaTooltip="Описание">`. Показывается при наведении и фокусе,
 * скрывается по уходу, blur и Esc.
 */
@Directive({
  selector: '[evaTooltip]',
  host: {
    '(mouseenter)': 'show()',
    '(focus)': 'show()',
    '(mouseleave)': 'hide()',
    '(blur)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
})
export class EvaTooltipDirective implements OnDestroy {
  readonly evaTooltip = input.required<string>();
  readonly position = input<'above' | 'below'>('above');

  private readonly overlay = inject(Overlay);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private ref: OverlayRef | null = null;
  private readonly id = `eva-tooltip-${tooltipSeq++}`;

  protected show(): void {
    const text = this.evaTooltip();
    if (!text || this.ref) return;
    const above = this.position() === 'above';
    this.ref = this.overlay.create({
      positionStrategy: this.overlay
        .position()
        .flexibleConnectedTo(this.host)
        .withPositions([
          { originX: 'center', originY: above ? 'top' : 'bottom', overlayX: 'center', overlayY: above ? 'bottom' : 'top', offsetY: above ? -6 : 6 },
          { originX: 'center', originY: above ? 'bottom' : 'top', overlayX: 'center', overlayY: above ? 'top' : 'bottom', offsetY: above ? 6 : -6 },
        ]),
      scrollStrategy: this.overlay.scrollStrategies.close(),
    });
    const panel = this.ref.attach(new ComponentPortal(EvaTooltipPanelComponent));
    panel.instance.text = text;
    panel.instance.id = this.id;
    panel.changeDetectorRef.detectChanges();
    this.host.nativeElement.setAttribute('aria-describedby', this.id);
  }

  protected hide(): void {
    this.ref?.dispose();
    this.ref = null;
    this.host.nativeElement.removeAttribute('aria-describedby');
  }

  ngOnDestroy(): void {
    this.hide();
  }
}
