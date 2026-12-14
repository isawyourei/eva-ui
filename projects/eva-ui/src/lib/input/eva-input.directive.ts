import { Directive, ElementRef, inject } from '@angular/core';

/**
 * Текстовое поле в стиле EVA. Применяется к нативным `<input>` и `<textarea>`,
 * поэтому работает с `ngModel`, реактивными формами и всеми атрибутами как обычно:
 * `<input evaInput [(ngModel)]="name" placeholder="…" />`.
 */
@Directive({
  selector: 'input[evaInput], textarea[evaInput]',
  host: {
    '[class.eu-input]': '!multiline',
    '[class.eu-textarea]': 'multiline',
  },
})
export class EvaInputDirective {
  /** Многострочное ли поле (`<textarea>`). */
  protected readonly multiline: boolean = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'TEXTAREA';
}
