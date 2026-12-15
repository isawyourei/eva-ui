import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  EvaAlertComponent,
  EvaBadgeComponent,
  EvaButtonDirective,
  EvaCheckboxComponent,
  EvaFieldComponent,
  EvaInputDirective,
  EvaMultiSelectComponent,
  EvaRadioComponent,
  EvaRadioGroupComponent,
  EvaSegmentedComponent,
  EvaSelectComponent,
  EvaSliderComponent,
  EvaSwitchComponent,
  EvaToggleGroupComponent,
  type EvaButtonVariant,
  type EvaOption,
  type EvaSegment,
  type EvaToggleOption,
} from '@isawyourei/eva-ui';
import { DemoBlockComponent } from '../shared/demo-block.component';

/** Кнопки, значки, уведомления и элементы форм. */
@Component({
  selector: 'app-forms-section',
  imports: [
    FormsModule,
    EvaAlertComponent,
    EvaBadgeComponent,
    EvaButtonDirective,
    EvaCheckboxComponent,
    EvaFieldComponent,
    EvaInputDirective,
    EvaMultiSelectComponent,
    EvaRadioComponent,
    EvaRadioGroupComponent,
    EvaSegmentedComponent,
    EvaSelectComponent,
    EvaSliderComponent,
    EvaSwitchComponent,
    EvaToggleGroupComponent,
    DemoBlockComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Кнопки и формы</h2>
    <p class="sec-lead">
      Все поля ввода поддерживают <code>ngModel</code> и реактивные формы (<code>ControlValueAccessor</code>), а
      значение при двусторонней привязке можно хранить прямо в signal.
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="Button"
        description="Директива evaButton на нативной button или a. Вид задаётся input variant."
        [code]="buttonCode"
      >
        <div class="d-row">
          @for (v of buttonVariants; track v) {
            <button evaButton type="button" [variant]="v">{{ v }}</button>
          }
          <button evaButton type="button" variant="primary" disabled>disabled</button>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Badge"
        description="Небольшая метка статуса. Варианты: accent, blue, mint, emergency, red-plate, monolith."
        [code]="badgeCode"
      >
        <div class="d-row">
          <eva-badge>accent</eva-badge>
          <eva-badge variant="blue">blue</eva-badge>
          <eva-badge variant="mint">mint</eva-badge>
          <eva-badge variant="emergency">emergency</eva-badge>
          <eva-badge variant="red-plate">red-plate</eva-badge>
          <eva-badge variant="monolith">monolith</eva-badge>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Alert"
        description="Блок сообщения: variant (nominal, warning, emergency), heading и необязательная японская метка label. Текст — содержимое."
        [code]="alertCode"
      >
        <div class="d-col">
          <eva-alert variant="nominal" heading="Все системы в норме" label="正常">Синхронизация стабильна.</eva-alert>
          <eva-alert variant="warning" heading="Внимание" label="警告">Отклонение превысило половину допуска.</eva-alert>
          <eva-alert variant="emergency" heading="Авария" label="非常">Потеря синхронизации по трём каналам.</eva-alert>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Input и Field"
        description="evaInput стилизует input и textarea. eva-field добавляет подпись, подсказку и сообщение об ошибке (ошибка заменяет подсказку)."
        [code]="inputCode"
      >
        <div class="d-grid">
          <eva-field label="Позывной" hint="До 24 символов">
            <input evaInput [(ngModel)]="callsign" placeholder="Pilot-01" />
          </eva-field>
          <eva-field label="Код доступа" [error]="callsign().length < 3 ? 'Минимум 3 символа в позывном' : ''">
            <input evaInput type="password" placeholder="••••" />
          </eva-field>
          <eva-field label="Заметка">
            <textarea evaInput [(ngModel)]="note" placeholder="Текст…"></textarea>
          </eva-field>
        </div>
        <p class="d-out" style="margin-top: 10px">Позывной: <b>{{ callsign() || '—' }}</b></p>
      </app-demo-block>

      <app-demo-block
        heading="Switch и Checkbox"
        description="Переключатель (aria-label обязателен, если нет видимой подписи) и флажок с подписью в содержимом."
        [code]="switchCode"
      >
        <div class="d-row">
          <eva-switch ariaLabel="Питание" [(ngModel)]="power" />
          <span class="d-out">Питание: <b>{{ power() ? 'ON' : 'OFF' }}</b></span>
          <eva-checkbox [(ngModel)]="agree">Подтверждаю протокол</eva-checkbox>
          <span class="d-out">Флажок: <b>{{ agree() }}</b></span>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Radio"
        description="eva-radio-group хранит строковое значение; каждая eva-radio получает value и подпись в содержимом."
        [code]="radioCode"
      >
        <eva-radio-group [(ngModel)]="mode">
          <eva-radio value="auto">Автоматический</eva-radio>
          <eva-radio value="manual">Ручной</eva-radio>
          <eva-radio value="standby">Ожидание</eva-radio>
        </eva-radio-group>
        <p class="d-out" style="margin-top: 10px">Режим: <b>{{ mode() }}</b></p>
      </app-demo-block>

      <app-demo-block
        heading="Select и MultiSelect"
        description="Списки из EvaOption { id, label }. У select clearLabel добавляет пункт «ничего не выбрано»; у multi-select — поиск, max и теги."
        [code]="selectCode"
      >
        <div class="d-grid">
          <div class="d-col">
            <eva-select [options]="pilots" [(ngModel)]="pilot" placeholder="Пилот" clearLabel="— никто —" />
            <span class="d-out">Выбран: <b>{{ pilot() ?? '—' }}</b></span>
          </div>
          <div class="d-col">
            <eva-multi-select [options]="pilots" [(ngModel)]="squad" placeholder="Отряд" [max]="3" searchPlaceholder="Поиск" />
            <span class="d-out">Отряд: <b>{{ squad().join(', ') || '—' }}</b></span>
          </div>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Slider"
        description="Ползунок min / max / step со значением number."
        [code]="sliderCode"
      >
        <div class="d-col" style="max-width: 420px">
          <eva-slider ariaLabel="Усиление" [min]="0" [max]="100" [step]="5" [(ngModel)]="gain" />
          <span class="d-out">Усиление: <b>{{ gain() }}</b></span>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="Segmented"
        description="Переключатель одного значения из набора EvaSegment { value, label, tone?, disabled? }."
        [code]="segmentedCode"
      >
        <div class="d-col">
          <eva-segmented [options]="segments" [(ngModel)]="view" ariaLabel="Вид" />
          <span class="d-out">Вид: <b>{{ view() }}</b></span>
        </div>
      </app-demo-block>

      <app-demo-block
        heading="ToggleGroup"
        description="Группа нажимаемых кнопок. Значение — массив выбранных; при multiple допускается несколько."
        [code]="toggleCode"
      >
        <div class="d-col">
          <eva-toggle-group [options]="layers" multiple [(ngModel)]="activeLayers" ariaLabel="Слои" />
          <span class="d-out">Слои: <b>{{ activeLayers().join(', ') || '—' }}</b></span>
        </div>
      </app-demo-block>
    </div>
  `,
})
export class FormsSectionComponent {
  protected readonly buttonVariants: readonly EvaButtonVariant[] = ['primary', 'secondary', 'nominal', 'emergency', 'monolith'];

  protected readonly callsign = signal('Rei');
  protected readonly note = signal('');
  protected readonly power = signal(true);
  protected readonly agree = signal(false);
  protected readonly mode = signal<string | null>('auto');
  protected readonly pilot = signal<string | null>(null);
  protected readonly squad = signal<readonly string[]>([]);
  protected readonly gain = signal(40);
  protected readonly view = signal<string | null>('map');
  protected readonly activeLayers = signal<readonly string[]>(['grid']);

  protected readonly pilots: readonly EvaOption[] = [
    { id: 'rei', label: 'Рей Аянами' },
    { id: 'asuka', label: 'Аска Сорью' },
    { id: 'shinji', label: 'Синдзи Икари' },
    { id: 'mari', label: 'Мари Макинами' },
    { id: 'kaworu', label: 'Каору Нагиса' },
  ];
  protected readonly segments: readonly EvaSegment[] = [
    { value: 'map', label: 'Карта' },
    { value: 'list', label: 'Список' },
    { value: 'alarm', label: 'Тревога', tone: 'alert' },
    { value: 'off', label: 'Выкл', disabled: true },
  ];
  protected readonly layers: readonly EvaToggleOption[] = [
    { value: 'grid', label: 'Сетка' },
    { value: 'contours', label: 'Контуры' },
    { value: 'markers', label: 'Маркеры' },
  ];

  protected readonly buttonCode = `<button evaButton type="button" variant="primary">primary</button>
<button evaButton type="button" variant="emergency">emergency</button>
<a evaButton href="#/themes">ссылка</a>`;

  protected readonly badgeCode = `<eva-badge>accent</eva-badge>
<eva-badge variant="mint">mint</eva-badge>
<eva-badge variant="emergency">emergency</eva-badge>`;

  protected readonly alertCode = `<eva-alert variant="warning" heading="Внимание" label="警告">
  Отклонение превысило половину допуска.
</eva-alert>`;

  protected readonly inputCode = `<eva-field label="Позывной" hint="До 24 символов">
  <input evaInput [(ngModel)]="callsign" placeholder="Pilot-01" />
</eva-field>

<eva-field label="Код" error="Минимум 3 символа">
  <input evaInput type="password" />
</eva-field>

<textarea evaInput [(ngModel)]="note"></textarea>`;

  protected readonly switchCode = `<eva-switch ariaLabel="Питание" [(ngModel)]="power" />
<eva-checkbox [(ngModel)]="agree">Подтверждаю протокол</eva-checkbox>`;

  protected readonly radioCode = `<eva-radio-group [(ngModel)]="mode">
  <eva-radio value="auto">Автоматический</eva-radio>
  <eva-radio value="manual">Ручной</eva-radio>
</eva-radio-group>`;

  protected readonly selectCode = `readonly pilots: EvaOption[] = [
  { id: 'rei', label: 'Рей Аянами' },
  { id: 'asuka', label: 'Аска Сорью' },
];

<eva-select [options]="pilots" [(ngModel)]="pilot" placeholder="Пилот" clearLabel="— никто —" />
<eva-multi-select [options]="pilots" [(ngModel)]="squad" placeholder="Отряд" [max]="3" />`;

  protected readonly sliderCode = `<eva-slider ariaLabel="Усиление" [min]="0" [max]="100" [step]="5" [(ngModel)]="gain" />`;

  protected readonly segmentedCode = `readonly segments: EvaSegment[] = [
  { value: 'map', label: 'Карта' },
  { value: 'alarm', label: 'Тревога', tone: 'alert' },
];

<eva-segmented [options]="segments" [(ngModel)]="view" ariaLabel="Вид" />`;

  protected readonly toggleCode = `readonly layers: EvaToggleOption[] = [
  { value: 'grid', label: 'Сетка' },
  { value: 'contours', label: 'Контуры' },
];

<eva-toggle-group [options]="layers" multiple [(ngModel)]="activeLayers" ariaLabel="Слои" />`;
}
