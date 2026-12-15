import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  EvaAccordionComponent,
  EvaAccordionItemComponent,
  EvaBadgeComponent,
  EvaCardComponent,
  EvaCollapsibleComponent,
  EvaMeterComponent,
  EvaProgressComponent,
  EvaSliderComponent,
  EvaTabComponent,
  EvaTableComponent,
  EvaTabsComponent,
  type EvaProgressTone,
} from '@isawyourei/eva-ui';
import { FormsModule } from '@angular/forms';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Навигация и контент: вкладки, аккордеон, карточки, таблицы, индикаторы. */
@Component({
  selector: 'app-content-section',
  imports: [
    FormsModule,
    EvaAccordionComponent,
    EvaAccordionItemComponent,
    EvaBadgeComponent,
    EvaCardComponent,
    EvaCollapsibleComponent,
    EvaMeterComponent,
    EvaProgressComponent,
    EvaSliderComponent,
    EvaTabComponent,
    EvaTableComponent,
    EvaTabsComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Навигация и контент</h2>
    <p class="sec-lead">Контейнеры содержимого и индикаторы прогресса.</p>
    <div class="d-stack">
      <app-demo-block
        heading="Tabs"
        description="Вкладки: двусторонний value, eva-tab с value, label и disabled. Навигация стрелками, Home и End."
        [code]="tabsCode"
      >
        <eva-tabs [(value)]="tab">
          <eva-tab value="status" label="Статус"><p class="d-out">Все каналы в допуске.</p></eva-tab>
          <eva-tab value="log" label="Журнал"><p class="d-out">12:04 — переход в режим ожидания.</p></eva-tab>
          <eva-tab value="off" label="Отключено" [disabled]="true"><p class="d-out">—</p></eva-tab>
        </eva-tabs>
        <p class="d-out" style="margin-top: 10px">Вкладка: <b>{{ tab() }}</b></p>
      </app-demo-block>

      <app-demo-block
        heading="Accordion"
        description="Раскрывающиеся секции. value — массив открытых; multiple разрешает несколько. У пункта: value, heading, num и jp."
        [code]="accordionCode"
      >
        <eva-accordion [(value)]="opened" multiple>
          <eva-accordion-item value="a" heading="Протокол запуска" num="01" jp="起動">
            <p class="d-out">Проверка питания и каналов связи.</p>
          </eva-accordion-item>
          <eva-accordion-item value="b" heading="Синхронизация" num="02" jp="同期">
            <p class="d-out">Фазовая подгонка по опорному сигналу.</p>
          </eva-accordion-item>
          <eva-accordion-item value="c" heading="Отключение" num="03" jp="停止" [disabled]="true">
            <p class="d-out">Недоступно.</p>
          </eva-accordion-item>
        </eva-accordion>
        <p class="d-out" style="margin-top: 10px">Открыто: <b>{{ opened().join(', ') || '—' }}</b></p>
      </app-demo-block>

      <app-demo-block
        heading="Collapsible"
        description="Один сворачиваемый блок: heading, jp, двусторонний open, подписи кнопки openLabel / closeLabel."
        [code]="collapsibleCode"
      >
        <eva-collapsible heading="Дополнительные данные" jp="詳細" [(open)]="collOpen" openLabel="Показать" closeLabel="Скрыть">
          <p class="d-out">Скрытое содержимое блока.</p>
        </eva-collapsible>
      </app-demo-block>

      <app-demo-block
        heading="Card"
        description="Панель-контейнер с необязательным заголовком."
        [code]="cardCode"
      >
        <div class="d-grid">
          <eva-card heading="Реактор">
            <p class="d-out">Мощность стабильна.</p>
          </eva-card>
          <eva-card>
            <p class="d-out">Карточка без заголовка.</p>
          </eva-card>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Table"
        description="eva-table даёт прокрутку и стили; внутрь кладутся thead и tbody. Класс eu-td-mono — для чисел."
        [code]="tableCode"
      >
        <eva-table>
          <thead>
            <tr><th>Канал</th><th>Смещение</th><th>Статус</th></tr>
          </thead>
          <tbody>
            @for (r of rows; track r.id) {
              <tr>
                <td>{{ r.id }}</td>
                <td class="eu-td-mono">{{ r.offset }}°</td>
                <td><eva-badge [variant]="r.variant">{{ r.state }}</eva-badge></td>
              </tr>
            }
          </tbody>
        </eva-table>
      </app-demo-block>

      <app-demo-block
        heading="Progress"
        description="Полоса прогресса: value (без него — неопределённое состояние), label, tone (accent, amber, red, grey, mint), size."
        [code]="progressCode"
      >
        <div class="d-col" style="max-width: 520px">
          <eva-slider ariaLabel="Значение" [(ngModel)]="progress" />
          <eva-progress label="Загрузка" [value]="progress()" />
          @for (t of tones; track t) {
            <eva-progress [label]="t" [value]="progress()" [tone]="t" size="sm" />
          }
          <eva-progress label="Ожидание…" />
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Meter"
        description="Шкала значения (как HTML meter): min, max, low, high, optimum определяют цвет; segments и ticks — внешний вид."
        [code]="meterCode"
      >
        <div class="d-col" style="max-width: 520px">
          <eva-meter label="Сплошная" [value]="progress()" [low]="30" [high]="70" [optimum]="90" showValue />
          <eva-meter label="Сегменты" [value]="progress()" [segments]="20" [ticks]="10" tone="mint" showValue />
          <eva-meter label="В рамке, крупная" [value]="progress()" size="lg" box showValue />
        </div>
      </app-demo-block>
    </div>
  `,
})
export class ContentSectionComponent {
  protected readonly tab = signal('status');
  protected readonly opened = signal<readonly string[]>(['a']);
  protected readonly collOpen = signal(false);
  protected readonly progress = signal(64);
  protected readonly tones: readonly EvaProgressTone[] = ['amber', 'red', 'mint', 'grey'];
  protected readonly rows = [
    { id: 'LINK 01', offset: '+6.2', state: 'LOCK', variant: 'mint' },
    { id: 'LINK 02', offset: '-17.8', state: 'DRIFT', variant: 'accent' },
    { id: 'LINK 03', offset: '+47.0', state: 'OUT', variant: 'emergency' },
  ] as const;

  protected readonly tabsCode = `<eva-tabs [(value)]="tab">
  <eva-tab value="status" label="Статус">…</eva-tab>
  <eva-tab value="log" label="Журнал">…</eva-tab>
  <eva-tab value="off" label="Отключено" [disabled]="true">…</eva-tab>
</eva-tabs>`;

  protected readonly accordionCode = `<eva-accordion [(value)]="opened" multiple>
  <eva-accordion-item value="a" heading="Протокол запуска" num="01" jp="起動">
    …
  </eva-accordion-item>
</eva-accordion>`;

  protected readonly collapsibleCode = `<eva-collapsible heading="Дополнительные данные" jp="詳細" [(open)]="open"
                 openLabel="Показать" closeLabel="Скрыть">
  …
</eva-collapsible>`;

  protected readonly cardCode = `<eva-card heading="Реактор">…</eva-card>`;

  protected readonly tableCode = `<eva-table>
  <thead><tr><th>Канал</th><th>Смещение</th></tr></thead>
  <tbody>
    <tr><td>LINK 01</td><td class="eu-td-mono">+6.2°</td></tr>
  </tbody>
</eva-table>`;

  protected readonly progressCode = `<eva-progress label="Загрузка" [value]="64" />
<eva-progress label="Крит." [value]="90" tone="red" size="sm" />
<eva-progress label="Ожидание…" />   <!-- без value — бегущая полоса -->`;

  protected readonly meterCode = `<eva-meter label="Нагрузка" [value]="64" [low]="30" [high]="70" [optimum]="90" showValue />
<eva-meter [value]="64" [segments]="20" [ticks]="10" tone="mint" showValue />
<eva-meter [value]="64" size="lg" box showValue />`;
}
