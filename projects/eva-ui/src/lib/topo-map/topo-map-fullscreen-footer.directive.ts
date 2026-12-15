import { Directive, TemplateRef, inject } from '@angular/core';

/** Контекст шаблона подвала полноэкранного режима. */
export interface EvaTopoFullscreenFooterContext {
  /** Закрывает полноэкранный режим. */
  close: () => void;
}

/**
 * Маркер-директива: шаблон подвала, который `eva-topo-map` показывает только в
 * полноэкранном режиме. Шаблон не создаётся, пока карта встроена, поэтому подвал не
 * тратит ресурсы и не «торчит» вне fullscreen.
 *
 * ```html
 * <eva-topo-map [surface]="s" [fullscreen]="true">
 *   <ng-template evaTopoFullscreenFooter let-close="close">
 *     <button (click)="close()">Закрыть</button>
 *   </ng-template>
 * </eva-topo-map>
 * ```
 */
@Directive({ selector: 'ng-template[evaTopoFullscreenFooter]' })
export class EvaTopoFullscreenFooterDirective {
  /** Шаблон подвала. */
  readonly template = inject<TemplateRef<EvaTopoFullscreenFooterContext>>(TemplateRef);

  static ngTemplateContextGuard(_dir: EvaTopoFullscreenFooterDirective, _ctx: unknown): _ctx is EvaTopoFullscreenFooterContext {
    return true;
  }
}
