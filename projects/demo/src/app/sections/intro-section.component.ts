import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DemoBlockComponent } from '../shared/demo-block.component';
import { SECTIONS, type DemoSection } from '../sections';

/** Введение: установка, подключение стилей, EvaShell и provideEvaTheme. */
@Component({
  selector: 'app-intro-section',
  imports: [DemoBlockComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="sec-title">Введение</h2>
    <p class="sec-lead">
      EVA-UI — библиотека Angular-компонентов в стиле интерфейсов Evangelion: standalone, signals, OnPush, формы через
      <code>ControlValueAccessor</code>. Весь внешний вид задаётся CSS-переменными <code>--eu-*</code>, поэтому сайт и
      все примеры перекрашиваются вместе с темой — попробуйте переключатели в шапке.
    </p>
    <div class="d-stack">
      <app-demo-block
        heading="Установка"
        description="Пакет лежит в GitHub Packages. Нужен .npmrc с реестром и токеном со scope read:packages. Для 3D-карты (TopoMap) дополнительно нужен three."
        [code]="installCode"
        [expanded]="true"
      >
        <p class="d-out">Требуется Angular 22, <b>@angular/cdk</b> (оверлеи), для 3D-карты — <b>three</b>.</p>
      </app-demo-block>

      <app-demo-block
        heading="Подключение стилей"
        description="Один файл стилей: шрифты, базовые стили, темы и стили всех компонентов. Добавьте его в angular.json или импортируйте из глобальной таблицы."
        [code]="stylesCode"
        [expanded]="true"
      >
        <p class="d-out">
          Токены темы раздаёт корневой <b>eva-shell</b>; шрифты (Barlow Condensed, Share Tech Mono и др.) лежат в
          <b>styles/../fonts</b> и подключаются самим файлом стилей.
        </p>
      </app-demo-block>

      <app-demo-block
        heading="EvaShell"
        description="Корневой контейнер: задаёт data-theme и переменные --eu-* для всего, что внутри. Режим contents не занимает экран целиком, а только раздаёт токены. Тосты показывает eva-toast-outlet — один на приложение."
        [code]="shellCode"
        [expanded]="true"
      >
        <p class="d-out">Этот сайт целиком обёрнут в <b>eva-shell</b>; в шапке — <b>EvaThemeService</b>.</p>
      </app-demo-block>

      <app-demo-block
        heading="provideEvaTheme"
        description="Тема по умолчанию и набор пресетов, которые можно восстановить из localStorage. Выбор пользователя запоминается автоматически (persist: false отключает)."
        [code]="themeCode"
        [expanded]="true"
      >
        <p class="d-out">Подробнее о темах и редактор пресета — в разделе «Темы».</p>
      </app-demo-block>

      <app-demo-block heading="Разделы демо-сайта" description="Все компоненты библиотеки сгруппированы по назначению.">
        <ul class="intro-list">
          @for (s of sections; track s.id) {
            <li>
              <a [href]="'#/' + s.id">{{ s.title }}</a>
              <span class="d-out"> — {{ s.hint }}</span>
            </li>
          }
        </ul>
      </app-demo-block>
    </div>
  `,
  styles: `
    .intro-list { margin: 0; padding: 0 0 0 18px; display: flex; flex-direction: column; gap: 6px; font: 400 13px/1.4 var(--eva-mono), monospace; }
    .intro-list a { color: var(--eu-accent); text-decoration: none; }
    .intro-list a:hover { text-decoration: underline; }
  `,
})
export class IntroSectionComponent {
  protected readonly sections: readonly DemoSection[] = SECTIONS.filter((s) => s.id !== 'intro');

  protected readonly installCode = `# .npmrc
@isawyourei:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=\${NODE_AUTH_TOKEN}

npm i @isawyourei/eva-ui @angular/cdk
npm i three            # только для TopoMap с 3D-рендером`;

  protected readonly stylesCode = `// angular.json -> projects.<app>.architect.build.options.styles
"styles": [
  "node_modules/@isawyourei/eva-ui/styles/eva-ui.css"
]

/* или из глобальной таблицы стилей */
@import '@isawyourei/eva-ui/styles/eva-ui.css';`;

  protected readonly shellCode = `import { EvaShellComponent, EvaToastOutletComponent } from '@isawyourei/eva-ui';

@Component({
  selector: 'app-root',
  imports: [EvaShellComponent, EvaToastOutletComponent, RouterOutlet],
  template: \`
    <eva-shell contents>
      <router-outlet />
      <eva-toast-outlet />
    </eva-shell>
  \`,
})
export class AppComponent {}`;

  protected readonly themeCode = `import { EVA_PRESET_CRIMSON, provideEvaTheme } from '@isawyourei/eva-ui';

bootstrapApplication(AppComponent, {
  providers: [
    provideEvaTheme({ default: EVA_PRESET_CRIMSON, presets: [EVA_PRESET_CRIMSON] }),
  ],
});

// в рантайме:
const themes = inject(EvaThemeService);
themes.setTheme('modern');          // 'original' | 'modern' | 'mono'
themes.setPreset(EVA_PRESET_CRIMSON);`;
}
