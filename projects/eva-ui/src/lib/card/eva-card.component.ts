import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Вид карточки: универсальная панель или один из трёх архетипов оригинала. */
export type EvaCardVariant = 'panel' | 'episode' | 'monolith' | 'chamber';

/** Решение палаты Chamber: задаёт цвет плашки (`data-vote`). */
export type EvaCardVote = 'approved' | 'rejected' | 'deliberating';

/** Соответствие варианта CSS-классу host-элемента. */
const HOST_CLASS: Readonly<Record<EvaCardVariant, string>> = {
  panel: 'eva-card',
  episode: 'eu-episode-card',
  monolith: 'eu-monolith-card',
  chamber: 'eu-chamber-card',
};

/**
 * Карточка. По умолчанию (`variant="panel"`) — универсальная панель-контейнер
 * с необязательным заголовком (`.eva-card` в `eva-extra.css`). Остальные виды — три
 * архетипа Card оригинала EVA-UI (`evangelion.css`, блок «06 · Card»):
 * - `episode` — титр эпизода: kicker, кандзи столбиком, подпись;
 * - `monolith` — «SOUND ONLY»: верхняя строка, контурное число, подпись;
 * - `chamber` — плашка палаты со скосом; цвет задаёт `vote`.
 */
@Component({
  selector: 'eva-card',
  template: `
    @switch (variant()) {
      @case ('episode') {
        <div class="eu-ep-kicker">{{ kicker() }}</div>
        <div class="eu-ep-jp">
          @for (line of kanjiLines(); track $index) {
            <span>{{ line }}</span>
          }
        </div>
        <div class="eu-ep-sub">{{ subtitle() }}</div>
      }
      @case ('monolith') {
        <div class="eu-mono-top">{{ top() }}</div>
        <div class="eu-mono-num">{{ number() }}</div>
        <div class="eu-mono-label">{{ label() }}</div>
      }
      @case ('chamber') {
        <div class="eu-chamber-code">{{ code() }}</div>
        <div class="eu-chamber-name">{{ name() }}</div>
        <div class="eu-chamber-verdict">{{ verdict() }}</div>
      }
      @default {
        @if (heading()) {
          <header class="eva-card-head">{{ heading() }}</header>
        }
        <div class="eva-card-body"><ng-content /></div>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'hostClass()',
    '[attr.data-vote]': "variant() === 'chamber' ? vote() : null",
  },
})
export class EvaCardComponent {
  /** Вид карточки; по умолчанию — универсальная панель. */
  readonly variant = input<EvaCardVariant>('panel');

  /** `panel`: заголовок панели (необязательно). */
  readonly heading = input<string>('');

  /** `episode`: верхняя строка (например, «第 3 話»). */
  readonly kicker = input<string>('');
  /** `episode`: кандзи — массив строк либо строка, разбитая по пробелам/переносам; каждая строка с новой линии. */
  readonly kanji = input<string | readonly string[]>('');
  /** `episode`: нижняя подпись. */
  readonly subtitle = input<string>('');

  /** `monolith`: верхняя mono-строка. */
  readonly top = input<string>('');
  /** `monolith`: крупное контурное число. */
  readonly number = input<string>('');
  /** `monolith`: нижняя подпись над красной линией. */
  readonly label = input<string>('');

  /** `chamber`: код палаты. */
  readonly code = input<string>('');
  /** `chamber`: имя. */
  readonly name = input<string>('');
  /** `chamber`: вердикт. */
  readonly verdict = input<string>('');
  /** `chamber`: решение, определяющее цвет плашки. */
  readonly vote = input<EvaCardVote>('approved');

  protected readonly hostClass = computed<string>(() => HOST_CLASS[this.variant()]);

  protected readonly kanjiLines = computed<readonly string[]>(() => {
    const k = this.kanji();
    return typeof k === 'string' ? k.split(/\s+/).filter((s) => s.length > 0) : k;
  });
}
