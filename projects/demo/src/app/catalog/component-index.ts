/** Категория компонента (как в индексе оригинала). */
export type ComponentCategory = 'Inputs' | 'Display' | 'Overlay' | 'Navigation' | 'Telemetry';

/** Запись индекса: номер, адрес, название, кандзи и категория. */
export interface ComponentIndexEntry {
  readonly num: string;
  readonly slug: string;
  readonly name: string;
  readonly jp: string;
  readonly category: ComponentCategory;
}

const e = (num: string, slug: string, name: string, jp: string, category: ComponentCategory): ComponentIndexEntry => ({
  num,
  slug,
  name,
  jp,
  category,
});

/** Все 42 компонента в порядке сквозной нумерации (так же, как в сайдбаре оригинала). */
export const COMPONENT_INDEX: readonly ComponentIndexEntry[] = [
  e('01', 'accordion', 'Accordion', '折畳隔壁', 'Display'),
  e('02', 'alert', 'Alert', '警戒通達', 'Display'),
  e('03', 'alert-dialog', 'Alert Dialog', '緊急確認', 'Overlay'),
  e('04', 'alert-flash', 'Alert Flash', '警報閃光', 'Overlay'),
  e('05', 'area-chart', 'Area Chart', '面積図', 'Telemetry'),
  e('06', 'bar-chart', 'Bar Chart', '棒図', 'Telemetry'),
  e('07', 'line-chart', 'Line Chart', '線図', 'Telemetry'),
  e('08', 'hex-field', 'Hex Field', '六角場', 'Telemetry'),
  e('09', 'badge', 'Badge', '識別標章', 'Display'),
  e('10', 'button', 'Button', '操作釦', 'Inputs'),
  e('11', 'card', 'Card', '表示盤', 'Display'),
  e('12', 'checkbox', 'Checkbox', '検査項目', 'Inputs'),
  e('13', 'collapsible', 'Collapsible', '機密開示', 'Display'),
  e('14', 'connectors', 'Connectors', '神経接続', 'Telemetry'),
  e('15', 'countdown', 'Countdown', '活動限界', 'Telemetry'),
  e('16', 'dialog', 'Dialog', '設定窓', 'Overlay'),
  e('17', 'emergency-hex', 'Emergency Hex', '警告板', 'Overlay'),
  e('18', 'emergency', 'Emergency', '非常事態', 'Overlay'),
  e('19', 'flow', 'Logic Flow', '論理回路', 'Telemetry'),
  e('20', 'waveform', 'Waveform', '波形', 'Telemetry'),
  e('21', 'input', 'Input & Textarea', '入力欄', 'Inputs'),
  e('22', 'progress', 'Progress', '進捗棒', 'Telemetry'),
  e('23', 'meter', 'Meter', '計器', 'Telemetry'),
  e('24', 'level-bars', 'Level Bars', '水位柱', 'Telemetry'),
  e('25', 'popover', 'Popover', '詳細照会', 'Overlay'),
  e('26', 'radio', 'Radio Group', '選択器', 'Inputs'),
  e('27', 'segmented-control', 'Segmented Control', '切替盤', 'Inputs'),
  e('28', 'select', 'Select', '割当選択', 'Inputs'),
  e('29', 'slider', 'Slider', '調整器', 'Inputs'),
  e('30', 'switch', 'Switch', '開閉器', 'Inputs'),
  e('31', 'stat-tile', 'Stat Tile', '数値', 'Display'),
  e('32', 'status-plate', 'Status Plate', '状態', 'Display'),
  e('33', 'phase-plot', 'Phase Plot', '位相収束', 'Telemetry'),
  e('34', 'scope', 'Scope', '基準波形', 'Telemetry'),
  e('35', 'offset-strips', 'Offset Strips', '偏差履歴', 'Telemetry'),
  e('36', 'system-map', 'System Map', '系統図', 'Telemetry'),
  e('37', 'tabs', 'Tabs', '画面切替', 'Navigation'),
  e('38', 'table', 'Table', '戦術一覧', 'Telemetry'),
  e('39', 'toast', 'Toast', '速報通知', 'Overlay'),
  e('40', 'toggle-group', 'Toggle Group', '回路群', 'Inputs'),
  e('41', 'tooltip', 'Tooltip', '注釈標', 'Overlay'),
  e('42', 'topo-map', 'Topographic Map', '地形図', 'Telemetry'),
];

/** Блок номер 43 (отдельный раздел Blocks). */
export const SYNC_BLOCK: ComponentIndexEntry = e('43', 'sync-block', 'Sync Block', '同期', 'Telemetry');

/** Порядок категорий на странице индекса. */
export const CATEGORY_ORDER: readonly ComponentCategory[] = ['Inputs', 'Display', 'Overlay', 'Navigation', 'Telemetry'];
