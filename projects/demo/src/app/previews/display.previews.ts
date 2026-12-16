import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  EvaAccordionComponent,
  EvaAccordionItemComponent,
  EvaAlertComponent,
  EvaBadgeComponent,
  EvaCardComponent,
  EvaCollapsibleComponent,
  EvaStatTileComponent,
  EvaStatusPlateComponent,
  EvaTabComponent,
  EvaTabsComponent,
  type EvaBadgeVariant,
} from '@isawreirecently/eva-ui';

const OUT = `.out { margin: 0; font: 400 12px/1.5 var(--eva-mono), monospace; color: var(--eu-muted); } .out b { color: var(--eu-ink); font-weight: 400; }`;

@Component({
  selector: 'pv-accordion',
  imports: [EvaAccordionComponent, EvaAccordionItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-accordion [(value)]="opened" multiple>
      <eva-accordion-item value="launch" heading="Launch protocol" num="01" jp="起動">
        <p class="out">Power and link checks before the entry plug is inserted.</p>
      </eva-accordion-item>
      <eva-accordion-item value="sync" heading="Synchronization" num="02" jp="同期">
        <p class="out">Phase alignment against the reference signal.</p>
      </eva-accordion-item>
      <eva-accordion-item value="cooling" heading="Cooling" num="03" jp="冷却">
        <p class="out">LCL circulation, three loops.</p>
      </eva-accordion-item>
      <eva-accordion-item value="shutdown" heading="Shutdown" num="04" jp="停止">
        <p class="out">Internal battery handover and plug ejection.</p>
      </eva-accordion-item>
      <eva-accordion-item value="locked" heading="Disabled item" num="05" jp="封印" [disabled]="true">
        <p class="out">Not available.</p>
      </eva-accordion-item>
    </eva-accordion>
    <p class="out" style="margin-top: 10px">Open: <b>{{ opened().join(', ') || '—' }}</b></p>
  `,
  styles: OUT,
})
export class PvAccordionComponent {
  protected readonly opened = signal<readonly string[]>(['launch']);
}

@Component({
  selector: 'pv-alert',
  imports: [EvaAlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="col">
      <eva-alert variant="nominal" heading="All systems nominal" label="正常">Synchronization is stable.</eva-alert>
      <eva-alert variant="warning" heading="Attention" label="警告">Offset has passed half of the tolerance.</eva-alert>
      <eva-alert variant="emergency" heading="Emergency" label="非常">Synchronization lost on three channels.</eva-alert>
    </div>
  `,
  styles: `.col { display: flex; flex-direction: column; gap: 12px; }`,
})
export class PvAlertComponent {}

@Component({
  selector: 'pv-badge',
  imports: [EvaBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      @for (v of variants; track v) {
        <eva-badge [variant]="v">{{ v }}</eva-badge>
      }
    </div>
  `,
  styles: `.row { display: flex; flex-wrap: wrap; gap: 10px; }`,
})
export class PvBadgeComponent {
  protected readonly variants: readonly EvaBadgeVariant[] = ['accent', 'blue', 'mint', 'emergency', 'red-plate', 'monolith'];
}

@Component({
  selector: 'pv-card',
  imports: [EvaCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <eva-card variant="episode" kicker="第 3 話" kanji="使徒 襲来" subtitle="ANGEL ATTACK" />
      <eva-card variant="monolith" top="SOUND ONLY" number="01" label="MONOLITH" />
      <eva-card variant="chamber" code="MAGI-01" name="MELCHIOR" verdict="APPROVED" vote="approved" />
    </div>
  `,
  styles: `.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); }`,
})
export class PvCardComponent {}

@Component({
  selector: 'pv-card-panel',
  imports: [EvaCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <eva-card heading="Reactor"><p class="out">Output is stable.</p></eva-card>
      <eva-card><p class="out">A card without a heading.</p></eva-card>
    </div>
  `,
  styles: `.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); } ${OUT}`,
})
export class PvCardPanelComponent {}

@Component({
  selector: 'pv-card-chamber',
  imports: [EvaCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <eva-card variant="chamber" code="MAGI-01" name="MELCHIOR" verdict="APPROVED" vote="approved" />
      <eva-card variant="chamber" code="MAGI-02" name="BALTHASAR" verdict="DELIBERATING" vote="deliberating" />
      <eva-card variant="chamber" code="MAGI-03" name="CASPER" verdict="REJECTED" vote="rejected" />
    </div>
  `,
  styles: `.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); }`,
})
export class PvCardChamberComponent {}

@Component({
  selector: 'pv-collapsible',
  imports: [EvaCollapsibleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-collapsible heading="Classified data" jp="機密開示" [(open)]="open" openLabel="Reveal" closeLabel="Hide">
      <p class="out">The hidden content of the block.</p>
    </eva-collapsible>
  `,
  styles: OUT,
})
export class PvCollapsibleComponent {
  protected readonly open = signal(false);
}

@Component({
  selector: 'pv-stat-tile',
  imports: [EvaStatTileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <eva-stat-tile label="Sync ratio" labelJp="同期率" [value]="'87.4'" unit="%" caption="+0.6 over 24 h" tone="ok" />
      <eva-stat-tile label="Core temp" labelJp="炉心" [value]="'412'" unit="°C" caption="limit 450" tone="warn" />
      <eva-stat-tile label="Pattern" labelJp="波形" [value]="'BLUE'" caption="angel detected" tone="alert" />
    </div>
  `,
  styles: `.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }`,
})
export class PvStatTileComponent {}

@Component({
  selector: 'pv-status-plate',
  imports: [EvaStatusPlateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row">
      <eva-status-plate tone="neutral" />
      <eva-status-plate tone="ok" />
      <eva-status-plate tone="warn" />
      <eva-status-plate tone="alert" />
    </div>
  `,
  styles: `.row { display: flex; flex-wrap: wrap; gap: 12px; }`,
})
export class PvStatusPlateComponent {}

@Component({
  selector: 'pv-tabs',
  imports: [EvaTabsComponent, EvaTabComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <eva-tabs [(value)]="tab">
      <eva-tab value="status" label="Status"><p class="out">All channels are within tolerance.</p></eva-tab>
      <eva-tab value="log" label="Log"><p class="out">12:04 — switched to standby.</p></eva-tab>
      <eva-tab value="plan" label="Plan"><p class="out">Next window opens at 14:30.</p></eva-tab>
      <eva-tab value="off" label="Offline" [disabled]="true"><p class="out">—</p></eva-tab>
    </eva-tabs>
    <p class="out" style="margin-top: 10px">Tab: <b>{{ tab() }}</b></p>
  `,
  styles: OUT,
})
export class PvTabsComponent {
  protected readonly tab = signal('status');
}
