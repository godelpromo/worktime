import type { ToolId } from '../lib/analytics/events';

export interface ToolInfo {
  id: ToolId;
  /** Content collection entry and route segment. */
  slug: string;
  /** Short name for navigation and cards. */
  name: string;
  /** One-line purpose for cards and related links. */
  summary: string;
}

/** The calculators, one per distinct task, in navigation order. */
export const tools: readonly ToolInfo[] = [
  {
    id: 'work-hours',
    slug: 'work-hours-calculator',
    name: 'Work Hours Calculator',
    summary: 'Hours worked in one shift, minus unpaid breaks, in h:mm and decimal hours.',
  },
  {
    id: 'weekly',
    slug: 'weekly-timesheet-calculator',
    name: 'Weekly Timesheet Calculator',
    summary: 'A seven-day timesheet that takes several shifts a day, with print and CSV.',
  },
  {
    id: 'timecard',
    slug: 'biweekly-timecard-calculator',
    name: 'Biweekly Timecard Calculator',
    summary: 'A 14-day timesheet with daily totals, weekly subtotals, print and CSV.',
  },
  {
    id: 'overnight',
    slug: 'overnight-shift-calculator',
    name: 'Overnight Shift Calculator',
    summary: 'Shifts that cross midnight, with the before- and after-midnight split.',
  },
  {
    id: 'clock-out',
    slug: 'clock-out-calculator',
    name: 'Clock-Out Calculator',
    summary: 'When to clock out to reach a target working time, breaks included.',
  },
  {
    id: 'decimal',
    slug: 'decimal-hours-converter',
    name: 'Decimal Hours Converter',
    summary: 'Convert hours and minutes to decimal hours and back.',
  },
  {
    id: 'duration',
    slug: 'time-duration-calculator',
    name: 'Add or Subtract Time',
    summary: 'Add and subtract durations of any length and get one total.',
  },
];

export function toolBySlug(slug: string): ToolInfo {
  const tool = tools.find((item) => item.slug === slug);
  if (!tool) throw new Error(`Unknown tool: ${slug}`);
  return tool;
}

export function toolPath(tool: ToolInfo): string {
  return `/${tool.slug}/`;
}
