import { Fragment, useMemo, useState, type FormEvent } from 'react';
import { describeShift } from '../../lib/forms/describe';
import { evaluateShiftForm, type ShiftFormInput } from '../../lib/forms/shiftForm';
import { formatClock, formatDuration, type DecimalPlaces } from '../../lib/time/format';
import { convertTimeField } from '../../lib/time/normalize';
import type { TimeMode } from '../../lib/time/parse';
import {
  Announcer,
  BreakList,
  CopyButton,
  ErrorSummary,
  ModeToggle,
  PlacesToggle,
  ResultPlaceholder,
  Steps,
  TimeField,
  fieldId,
} from './shared/controls';
import { useCalculation } from './shared/useCalculation';
import { useTimeMode } from './shared/useTimeMode';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Props {
  /** "overnight" starts with the next-day end selected and adds day labels and the midnight split. */
  variant: 'work-hours' | 'overnight';
}

function initialForm(variant: Props['variant']): ShiftFormInput {
  return {
    start: { text: '', meridiem: null },
    end: { text: '', meridiem: null },
    endNextDay: variant === 'overnight',
    breaks: [{ id: 'b0', text: '' }],
  };
}

export default function ShiftCalculator({ variant }: Props) {
  const prefix = variant === 'overnight' ? 'on' : 'wh';
  const [form, setForm] = useState<ShiftFormInput>(() => initialForm(variant));
  const [startDay, setStartDay] = useState('');
  const [places, setPlaces] = useState<DecimalPlaces>(2);
  const [mode, setModeRaw] = useTimeMode();

  const setMode = (next: TimeMode) => {
    setForm((current) => ({
      ...current,
      start: convertTimeField(current.start, mode, next),
      end: convertTimeField(current.end, mode, next),
    }));
    setModeRaw(next);
  };

  const calc = useCalculation({
    tool: variant,
    inputsKey: JSON.stringify([form, mode]),
    evaluate: () => evaluateShiftForm(form, mode),
    summarize: (value) => describeShift(value, { mode, places }).summary,
  });

  const description = useMemo(
    () => (calc.value ? describeShift(calc.value, { mode, places }) : null),
    [calc.value, mode, places],
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    calc.calculate();
  };

  const reset = () => {
    setForm(initialForm(variant));
    setStartDay('');
    calc.reset();
    document.getElementById(fieldId(prefix, 'start'))?.focus();
  };

  const dayLabels = (() => {
    if (!calc.value) return null;
    const offset = calc.value.shift.endDayOffset;
    const startIndex = startDay === '' ? null : Number(startDay);
    const startName = startIndex === null ? 'Day 1' : WEEKDAYS[startIndex]!;
    const endName =
      startIndex === null ? (offset === 1 ? 'Day 2 (next day)' : 'Day 1 (same day)') : WEEKDAYS[(startIndex + offset) % 7]!;
    return { startName, endName };
  })();

  return (
    <section className="calculator" aria-labelledby={`${prefix}-title`}>
      <h2 id={`${prefix}-title`} className="no-print">
        {variant === 'overnight' ? 'Enter the overnight shift' : 'Enter your shift'}
      </h2>
      <form className="no-print" method="dialog" onSubmit={onSubmit} noValidate>
        <div className="settings-row">
          <ModeToggle id={prefix} mode={mode} onChange={setMode} />
        </div>

        <ErrorSummary errors={calc.errors} prefix={prefix} summaryRef={calc.errorSummaryRef} />

        <div className="field-row">
          <TimeField
            id={fieldId(prefix, 'start')}
            label="Start time"
            value={form.start}
            mode={mode}
            error={calc.errorFor('start')}
            onChange={(start) => setForm({ ...form, start })}
          />
          <TimeField
            id={fieldId(prefix, 'end')}
            label="End time"
            value={form.end}
            mode={mode}
            error={calc.errorFor('end')}
            onChange={(end) => setForm({ ...form, end })}
          />
        </div>

        <div className="field">
          <label className="check" htmlFor={`${prefix}-next-day`}>
            <input
              id={`${prefix}-next-day`}
              type="checkbox"
              checked={form.endNextDay}
              aria-describedby={`${prefix}-next-day-hint`}
              onChange={(event) => setForm({ ...form, endNextDay: event.target.checked })}
            />
            <span>Ends the next day</span>
          </label>
          <p className="hint" id={`${prefix}-next-day-hint`}>
            {variant === 'overnight'
              ? 'Selected by default for overnight shifts. Clear it if the shift starts and ends on the same day.'
              : 'Select this for a shift that runs past midnight. It is never assumed for you.'}
          </p>
        </div>

        {variant === 'overnight' && (
          <div className="field" style={{ maxWidth: '16rem' }}>
            <label htmlFor={`${prefix}-start-day`}>Start day (optional)</label>
            <select
              id={`${prefix}-start-day`}
              value={startDay}
              aria-describedby={`${prefix}-start-day-hint`}
              onChange={(event) => setStartDay(event.target.value)}
            >
              <option value="">Not set</option>
              {WEEKDAYS.map((day, index) => (
                <option key={day} value={index}>
                  {day}
                </option>
              ))}
            </select>
            <p className="hint" id={`${prefix}-start-day-hint`}>
              Only used to label the start and end days in the result.
            </p>
          </div>
        )}

        <BreakList prefix={prefix} breaks={form.breaks} errorFor={calc.errorFor} onChange={(breaks) => setForm({ ...form, breaks })} />

        <div className="actions">
          <button type="submit" className="button button--primary">
            Calculate
          </button>
          <button type="button" className="button" onClick={reset}>
            Reset
          </button>
        </div>
      </form>

      <Announcer announcement={calc.announcement} />

      {calc.status === 'ok' && calc.value && description && dayLabels ? (
        <div className="result" data-testid="result">
          <h2>Result</h2>
          <p className="result-headline">
            <span className="result-headline__value" data-testid="net-duration">
              {description.net.duration}
            </span>
            <span className="result-headline__secondary">
              net hours (h:mm) · <span data-testid="net-decimal">{description.net.decimal}</span> decimal hours ·{' '}
              <span data-testid="net-minutes">{description.net.minutes}</span> minutes
            </span>
          </p>
          <dl className="result-rows">
            {variant === 'overnight' && (
              <>
                <dt>Starts</dt>
                <dd data-testid="start-label">
                  {dayLabels.startName}, {formatClock(calc.value.startMinutes, mode)}
                </dd>
                <dt>Ends</dt>
                <dd data-testid="end-label">
                  {dayLabels.endName}, {formatClock(calc.value.endMinutes, mode)}
                </dd>
              </>
            )}
            {description.rows.map((row) => (
              <Fragment key={row.label}>
                <dt>{row.label}</dt>
                <dd data-testid={`row-${row.label.toLowerCase().replace(/\s+/g, '-')}`}>{row.value}</dd>
              </Fragment>
            ))}
            {variant === 'overnight' && calc.value.shift.endDayOffset === 1 && (
              <>
                <dt>Before midnight</dt>
                <dd data-testid="before-midnight">{formatDuration(calc.value.split.beforeMidnightMinutes)}</dd>
                <dt>After midnight</dt>
                <dd data-testid="after-midnight">{formatDuration(calc.value.split.afterMidnightMinutes)}</dd>
              </>
            )}
          </dl>
          {variant === 'overnight' && calc.value.shift.endDayOffset === 1 && (
            <p className="hint">
              The before- and after-midnight figures split the gross shift. Unpaid breaks are not assigned to either side
              because only their length is entered, not when they were taken.
            </p>
          )}
          <Steps steps={description.steps} notes={description.notes} />
          <div className="actions no-print">
            <CopyButton tool={variant} getText={() => description.copyText} />
            <PlacesToggle id={prefix} places={places} onChange={setPlaces} />
          </div>
        </div>
      ) : (
        <ResultPlaceholder status={calc.status === 'ok' ? 'idle' : calc.status} />
      )}
    </section>
  );
}
