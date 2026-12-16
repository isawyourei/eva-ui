import { BLOCK_DOCS } from './docs/blocks.docs';
import { DISPLAY_DOCS } from './docs/display.docs';
import { INPUTS_DOCS } from './docs/inputs.docs';
import { OVERLAY_DOCS } from './docs/overlay.docs';
import { TELEMETRY_DOCS_A } from './docs/telemetry.docs';
import { TELEMETRY_DOCS_B } from './docs/telemetry2.docs';
import type { ComponentDoc } from './types';

/** Каталог данных страниц компонентов по slug: из него строятся страницы, TOC и поиск ⌘K. */
export const DOCS: Readonly<Record<string, ComponentDoc>> = Object.fromEntries(
  [...INPUTS_DOCS, ...DISPLAY_DOCS, ...OVERLAY_DOCS, ...TELEMETRY_DOCS_A, ...TELEMETRY_DOCS_B, ...BLOCK_DOCS].map((d) => [d.slug, d]),
);
