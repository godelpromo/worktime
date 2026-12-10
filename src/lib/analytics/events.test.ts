import { describe, expect, it } from 'vitest';
import { buildEvent, setAnalyticsSink, track } from './events';

describe('buildEvent', () => {
  it('builds the four documented events with only allow-listed fields', () => {
    expect(buildEvent('tool_used', { tool: 'work-hours' })).toEqual({ type: 'tool_used', tool: 'work-hours' });
    expect(buildEvent('result_copied', { tool: 'timecard' })).toEqual({ type: 'result_copied', tool: 'timecard' });
    expect(buildEvent('export_requested', { tool: 'timecard', format: 'csv' })).toEqual({
      type: 'export_requested',
      tool: 'timecard',
      format: 'csv',
    });
    expect(buildEvent('validation_error', { tool: 'clock-out', category: 'invalid_time' })).toEqual({
      type: 'validation_error',
      tool: 'clock-out',
      category: 'invalid_time',
    });
  });

  it('drops anything that is not on the allow list, including calculator inputs', () => {
    const event = buildEvent('tool_used', {
      tool: 'work-hours',
      start: '09:00',
      total: 480,
      name: 'Alex',
      note: 'free text',
    } as never);
    expect(event).toEqual({ type: 'tool_used', tool: 'work-hours' });
  });

  it('rejects unknown tools, event types, formats and categories', () => {
    expect(buildEvent('tool_used', { tool: '09:00-17:30' } as never)).toBeNull();
    expect(buildEvent('page_scrolled' as never, { tool: 'work-hours' } as never)).toBeNull();
    expect(buildEvent('export_requested', { tool: 'timecard', format: 'Alex timesheet.csv' } as never)).toBeNull();
    expect(buildEvent('validation_error', { tool: 'timecard', category: 'End 25:00 is invalid' } as never)).toBeNull();
    expect(buildEvent('export_requested', { tool: 'timecard' } as never)).toBeNull();
  });
});

describe('track', () => {
  it('does nothing without a sink and never throws', () => {
    setAnalyticsSink(null);
    expect(() => track('tool_used', { tool: 'work-hours' })).not.toThrow();
  });

  it('sends only sanitized events to the sink and survives a failing sink', () => {
    const seen: unknown[] = [];
    setAnalyticsSink((event) => seen.push(event));
    track('tool_used', { tool: 'duration', secret: '7:45' } as never);
    track('tool_used', { tool: 'not-a-tool' } as never);
    expect(seen).toEqual([{ type: 'tool_used', tool: 'duration' }]);

    setAnalyticsSink(() => {
      throw new Error('blocked');
    });
    expect(() => track('tool_used', { tool: 'duration' })).not.toThrow();
    setAnalyticsSink(null);
  });
});
