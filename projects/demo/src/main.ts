import { bootstrapApplication } from '@angular/platform-browser';
import { provideEvaTheme } from '@isawreirecently/eva-ui';
import { AppComponent } from './app/app.component';
import { DEMO_PRESETS } from './app/theme-presets';

bootstrapApplication(AppComponent, {
  providers: [provideEvaTheme({ presets: DEMO_PRESETS })],
}).catch((err: unknown) => console.error(err));
