/**
 * The complete analytics vocabulary. Four event types, each built from fixed
 * identifiers only. Times, dates, names, totals, saved documents and free text can
 * never be included: `buildEvent` copies allow-listed values and drops everything else.
 *
 * Until a sink is registered (ga4.ts does that in measured production builds), `track`
 * does nothing.
 */

import { ERROR_CATEGORIES, type ErrorCategory } from '../time/result';

export const TOOL_IDS = ['work-hours', 'overnight', 'clock-out', 'decimal', 'duration', 'timecard', 'weekly'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export const EXPORT_FORMATS = ['csv', 'print'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export type AnalyticsEvent =
  | { type: 'tool_used'; tool: ToolId }
  | { type: 'result_copied'; tool: ToolId }
  | { type: 'export_requested'; tool: ToolId; format: ExportFormat }
  | { type: 'validation_error'; tool: ToolId; category: ErrorCategory };

export type EventType = AnalyticsEvent['type'];

type PayloadFor<T extends EventType> = Omit<Extract<AnalyticsEvent, { type: T }>, 'type'>;

function oneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

/** Returns a sanitized event, or null when any value is not on the allow list. */
export function buildEvent<T extends EventType>(type: T, payload: PayloadFor<T>): AnalyticsEvent | null {
  const data = payload as Record<string, unknown>;
  if (!oneOf(TOOL_IDS, data.tool)) return null;
  const tool = data.tool;
  switch (type) {
    case 'tool_used':
      return { type: 'tool_used', tool };
    case 'result_copied':
      return { type: 'result_copied', tool };
    case 'export_requested':
      return oneOf(EXPORT_FORMATS, data.format) ? { type: 'export_requested', tool, format: data.format } : null;
    case 'validation_error':
      return oneOf(ERROR_CATEGORIES, data.category) ? { type: 'validation_error', tool, category: data.category } : null;
    default:
      return null;
  }
}

export type AnalyticsSink = (event: AnalyticsEvent) => void;

let sink: AnalyticsSink | null = null;

/** Registers the function that forwards events to the chosen vendor, or null to disable. */
export function setAnalyticsSink(next: AnalyticsSink | null): void {
  sink = next;
}

/** Records an event. Never throws: a blocked or failing vendor script cannot break a tool. */
export function track<T extends EventType>(type: T, payload: PayloadFor<T>): void {
  if (!sink) return;
  const event = buildEvent(type, payload);
  if (!event) return;
  try {
    sink(event);
  } catch {
    // Measurement is optional; ignore failures.
  }
}
