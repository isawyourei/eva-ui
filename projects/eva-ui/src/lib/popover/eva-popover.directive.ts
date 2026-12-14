import { ChangeDetectionStrategy, Component, Directive, ElementRef, OnDestroy, TemplateRef, ViewContainerRef, inject, input, signal } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { NgTemplateOutlet } from '@angular/common';
import { EvaOverlayThemeDirective } from '../overlay/eva-overlay-theme.directive';

/** Обёртка содержимого поповера (тема + оформление). */
@Component({
  selector: 'eva-popover-panel',
  imports: [NgTemplateOutlet],
  hostDirectives: [EvaOverlayThemeDirective],
  template: `<div class="eu-popover" role="dialog"><ng-container [ngTemplateOutlet]="template" /></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaPopoverPanelComponent {
  template: TemplateRef<unknown> | null = null;
}

/**
 * Поповер по клику: `<button [evaPopover]="tpl">Открыть</button>` и `<ng-template #tpl>…</ng-template>`.
 * Закрывается по Esc и клику вне. Классы `eu-pop-title` / `eu-pop-desc` — для текста внутри.
 */
@Directive({
  selector: '[evaPopover]',
  exportAs: 'evaPopover',
  host: {
    '(click)': 'toggle()',
    '[attr.aria-haspopup]': '"dialog"',
    '[attr.aria-expanded]': 'isOpen()',
  },
})
export class EvaPopoverDirective implements OnDestroy {
  readonly evaPopover = input.required<TemplateRef<unknown>>();
  readonly position = input<'above' | 'below'>('below');

  private readonly overlay = inject(Overlay);
  private readonly vcr = inject(ViewContainerRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private ref: OverlayRef | null = null;
  readonly isOpen = signal(false);

  toggle(): void {
    if (this.ref) this.close();
    else this.open();
  }

  open(): void {
    if (this.ref) return;
    const below = this.position() === 'below';
    this.ref = this.overlay.create({
      positionStrategy: this.overlay
        .position()
        .flexibleConnectedTo(this.host)
        .withPositions([
          { originX: 'start', originY: below ? 'bottom' : 'top', overlayX: 'start', overlayY: below ? 'top' : 'bottom', offsetY: below ? 6 : -6 },
          { originX: 'start', originY: below ? 'top' : 'bottom', overlayX: 'start', overlayY: below ? 'bottom' : 'top', offsetY: below ? -6 : 6 },
        ]),
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
    });
    const panel = this.ref.attach(new ComponentPortal(EvaPopoverPanelComponent, this.vcr));
    panel.instance.template = this.evaPopover();
    panel.changeDetectorRef.detectChanges();
    this.isOpen.set(true);
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') this.close();
    });
    this.ref.outsidePointerEvents().subscribe((e) => {
      if (!this.host.nativeElement.contains(e.target as Node)) this.close();
    });
  }

  close(): void {
    this.ref?.dispose();
    this.ref = null;
    this.isOpen.set(false);
  }

  ngOnDestroy(): void {
    this.close();
  }
}
