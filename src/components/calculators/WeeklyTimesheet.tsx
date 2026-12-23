import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { track } from '../../lib/analytics/events';
import { weeklyToCsv } from '../../lib/export/csv';
import { describeWeek } from '../../lib/forms/describe';
import type { Evaluation, FieldError } from '../../lib/forms/types';
import { MAX_NAME_LENGTH } from '../../lib/storage/timecardDraft';
import { addDays, formatDateLabel } from '../../lib/time/dateOnly';
import { formatClock, formatDecimalHours, formatDuration, type DecimalPlaces } from '../../lib/time/format';
import { MAX_SHIFTS_PER_DAY, TIMECARD_WEEK_DAYS } from '../../lib/time/limits';
import { convertTimeField } from '../../lib/time/normalize';
import type { TimeMode } from '../../lib/time/parse';
import { blankRowInput, isBlankRow, type TimecardRowInput } from '../../lib/time/timecard';
import { calculateWeek, isValidWeekStart, type WeeklyResult } from '../../lib/time/weekly';
import { Announcer, CopyButton, ErrorSummary, ModeToggle, PlacesToggle, TimeField, fieldId } from './shared/controls';
import { downloadCsv, endLabel, mostRecentMonday } from './shared/timesheet';
import { useCalculation } from './shared/useCalculation';
import { useTimeMode } from './shared/useTimeMode';

const PREFIX = 'wk';
const DASH = '—';

/** The id stays with a shift when an earlier one is removed, so its error message does too. */
type Shift = TimecardRowInput & { id: number };
type Days = Shift[][];

function blankDays(): Days {
  return Array.from({ length: TIMECARD_WEEK_DAYS }, () => [{ id: 0, ...blankRowInput() }]);
}

const fieldKey = (day: number, shiftId: number, field: string) => `d${day}s${shiftId}:${field}`;

function evaluate(weekStart: string, mode: TimeMode, days: Days): Evaluation<WeeklyResult> {
  const result = calculateWeek({ weekStart, mode, days });
  if (!result.ok) {
    return { ok: false, errors: [{ field: 'week-start', message: result.error.message, category: result.error.category }] };
  }
  if (result.value.complete) return { ok: true, value: result.value };
  const errors: FieldError[] = [];
  result.value.days.forEach((day, dayIndex) =>
    day.shifts.forEach((shift, shiftIndex) => {
      if (shift.status !== 'error') return;
      for (const item of shift.errors) {
        errors.push({ field: fieldKey(dayIndex, days[dayIndex]![shiftIndex]!.id, item.field), message: item.error.message, category: item.error.category });
      }
    }),
  );
  return { ok: false, errors };
}

/** A seven-day timesheet where each day can hold several separate shifts. Nothing is saved. */
export default function WeeklyTimesheet() {
  const [weekStart, setWeekStart] = useState('');
  const [name, setName] = useState('');
  const [days, setDays] = useState<Days>(blankDays);
  const [places, setPlaces] = useState<DecimalPlaces>(2);
  const [exportMessage, setExportMessage] = useState('');
  const resetDialog = useRef<HTMLDialogElement>(null);
  const focusNext = useRef<string | null>(null);
  const [mode, setModeRaw] = useTimeMode();

  // The date depends on this device's calendar, so it is filled in after hydration.
  useEffect(() => setWeekStart((current) => current || mostRecentMonday()), []);

  // After a shift is added or removed, focus moves to the control named by the handler.
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  }, [days]);

  const setMode = (next: TimeMode) => {
    setDays((current) =>
      current.map((shifts) =>
        shifts.map((shift) => ({
          ...shift,
          start: convertTimeField(shift.start, mode, next),
          end: convertTimeField(shift.end, mode, next),
        })),
      ),
    );
    setModeRaw(next);
  };

  const calc = useCalculation({
    tool: 'weekly',
    inputsKey: JSON.stringify([weekStart, days, mode]),
    evaluate: () => evaluate(weekStart, mode, days),
    summarize: (value) => describeWeek(value, { places }).summary,
  });

  /** Always calculated from the current inputs, so the day totals can never be out of date. */
  const preview = useMemo(() => {
    const result = calculateWeek({ weekStart, mode, days });
    return result.ok ? result.value : null;
  }, [weekStart, mode, days]);

  const description = calc.status === 'ok' && calc.value ? describeWeek(calc.value, { places }) : null;
  const showTotals = calc.status !== 'idle';
  const populated = name.trim() !== '' || days.some((shifts) => shifts.length > 1 || shifts.some((shift) => !isBlankRow(shift)));
  const datesValid = isValidWeekStart(weekStart);
  const dateLabel = (index: number) => (datesValid ? formatDateLabel(addDays(weekStart, index)) : `Day ${index + 1}`);

  const updateDay = (day: number, change: (shifts: Shift[]) => Shift[]) =>
    setDays((current) => current.map((shifts, index) => (index === day ? change(shifts) : shifts)));
  const updateShift = (day: number, shift: number, patch: Partial<TimecardRowInput>) =>
    updateDay(day, (shifts) => shifts.map((item, index) => (index === shift ? { ...item, ...patch } : item)));

  const addShift = (day: number) => {
    const id = Math.max(...days[day]!.map((shift) => shift.id)) + 1;
    focusNext.current = fieldId(PREFIX, fieldKey(day, id, 'start'));
    updateDay(day, (shifts) => [...shifts, { id, ...blankRowInput() }]);
  };
  const removeShift = (day: number, shift: number) => {
    focusNext.current = `${PREFIX}-add-${day}`;
    updateDay(day, (shifts) => shifts.filter((_, index) => index !== shift));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setExportMessage('');
    calc.calculate();
  };

  const discard = () => {
    setDays(blankDays());
    setName('');
    setExportMessage('');
    calc.reset();
    resetDialog.current?.close();
    document.getElementById(`${PREFIX}-week-start`)?.focus();
  };

  const exportCsv = () => {
    const evaluation = calc.calculate();
    setExportMessage('');
    if (!evaluation.ok) return;
    track('export_requested', { tool: 'weekly', format: 'csv' });
    downloadCsv(weeklyToCsv(evaluation.value, { mode, decimalPlaces: places, name }), `timesheet-week-${evaluation.value.weekStart}.csv`);
    setExportMessage('CSV download started.');
  };

  const print = () => {
    const evaluation = calc.calculate();
    setExportMessage('');
    if (!evaluation.ok) return;
    track('export_requested', { tool: 'weekly', format: 'print' });
    // Let the calculated state render before the browser lays out the printed page.
    window.requestAnimationFrame(() => window.print());
  };

  const weekStartError = calc.errorFor('week-start');
  const printable = preview?.complete ? preview : null;

  return (
    <section className="calculator" aria-labelledby={`${PREFIX}-title`}>
      <h2 id={`${PREFIX}-title`} className="no-print">
        Enter the week
      </h2>
      <form className="no-print" method="dialog" onSubmit={onSubmit} noValidate>
        <div className="timecard-top">
          <div className="field">
            <label htmlFor={`${PREFIX}-week-start`}>Week start date</label>
            <input
              id={`${PREFIX}-week-start`}
              type="date"
              value={weekStart}
              min="1900-01-01"
              max="2200-12-25"
              aria-invalid={weekStartError ? true : undefined}
              aria-describedby={`${PREFIX}-week-hint${weekStartError ? ` ${PREFIX}-week-start-error` : ''}`}
              onChange={(event) => setWeekStart(event.target.value)}
            />
            <p className="hint" id={`${PREFIX}-week-hint`}>
              Any weekday can be the first of the seven days.
            </p>
            {weekStartError && (
              <p className="field-error" id={`${PREFIX}-week-start-error`}>
                {weekStartError}
              </p>
            )}
          </div>
          <div className="field">
            <label htmlFor={`${PREFIX}-name`}>Name (optional)</label>
            <input
              id={`${PREFIX}-name`}
              type="text"
              autoComplete="off"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              aria-describedby={`${PREFIX}-name-hint`}
              onChange={(event) => setName(event.target.value.slice(0, MAX_NAME_LENGTH))}
            />
            <p className="hint" id={`${PREFIX}-name-hint`}>
              Appears on the printout and in the CSV. Leave it blank if you prefer.
            </p>
          </div>
          <ModeToggle id={PREFIX} mode={mode} onChange={setMode} />
        </div>

        <p className="hint">
          Leave a day blank if you did not work. Type times as{' '}
          {mode === '12h' ? '9:30 or 930 and choose AM or PM' : '17:30 or 1730'}. If you went home and came back, use
          &ldquo;Add a shift&rdquo; instead of entering the gap as a break. Tick &ldquo;Next day&rdquo; for a shift that ends
          after midnight.
        </p>

        <ErrorSummary
          errors={calc.errors}
          prefix={PREFIX}
          summaryRef={calc.errorSummaryRef}
          describe={(error) => {
            const match = /^d(\d+)s(\d+):/.exec(error.field);
            if (!match) return 'Week start';
            const day = Number(match[1]);
            const index = days[day]!.findIndex((shift) => shift.id === Number(match[2]));
            return days[day]!.length > 1 && index >= 0 ? `${dateLabel(day)}, shift ${index + 1}` : dateLabel(day);
          }}
        />

        <div>
          <div className="timecard-head" aria-hidden="true">
            <span>Date</span>
            <span>Start</span>
            <span>End</span>
            <span>Next day</span>
            <span>Unpaid break</span>
            <span>Hours</span>
          </div>
          <ol className="timecard-days">
            {days.map((shifts, day) => {
              const dayResult = preview?.days[day];
              const several = shifts.length > 1;
              const hasError = calc.errors.some((error) => error.field.startsWith(`d${day}s`));
              return (
                <li className="timecard-day" key={day} data-status={hasError ? 'error' : undefined}>
                  {shifts.map((shift, index) => {
                    const id = (field: string) => fieldId(PREFIX, fieldKey(day, shift.id, field));
                    const error = (field: string) => calc.errorFor(fieldKey(day, shift.id, field));
                    const result = dayResult?.shifts[index];
                    const breakError = error('break');
                    let main = DASH;
                    let sub = '';
                    if (showTotals && result) {
                      if (result.status === 'ok') {
                        main = formatDuration(result.netMinutes);
                        sub = `${formatDecimalHours(result.netMinutes, places)} h`;
                      } else if (result.status === 'error') sub = 'needs fixing';
                      else sub = several ? 'blank' : 'not worked';
                    }
                    return (
                      <div className="timecard-day__grid" role="group" aria-labelledby={`${PREFIX}-d${day}-s${index}-label`} key={shift.id}>
                        <div className="timecard-day__date">
                          <p id={`${PREFIX}-d${day}-s${index}-label`}>
                            <span className={index > 0 ? 'visually-hidden' : undefined}>{dateLabel(day)}</span>
                            {several && <span className="timecard-day__shift"> Shift {index + 1}</span>}
                          </p>
                          {index > 0 && (
                            <button type="button" className="button button--quiet" onClick={() => removeShift(day, index)}>
                              Remove
                              <span className="visually-hidden">
                                {' '}
                                shift {index + 1} on {dateLabel(day)}
                              </span>
                            </button>
                          )}
                        </div>
                        <TimeField
                          id={id('start')}
                          label="Start"
                          value={shift.start}
                          mode={mode}
                          hideHint
                          error={error('start')}
                          onChange={(start) => updateShift(day, index, { start })}
                        />
                        <TimeField
                          id={id('end')}
                          label="End"
                          value={shift.end}
                          mode={mode}
                          hideHint
                          error={error('end')}
                          onChange={(end) => updateShift(day, index, { end })}
                        />
                        <label className="check" htmlFor={id('next-day')}>
                          <input
                            id={id('next-day')}
                            type="checkbox"
                            checked={shift.endNextDay}
                            onChange={(event) => updateShift(day, index, { endNextDay: event.target.checked })}
                          />
                          <span>Next day</span>
                        </label>
                        <div className="field">
                          <label htmlFor={id('break')}>Unpaid break</label>
                          <input
                            id={id('break')}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={8}
                            value={shift.breakText}
                            aria-invalid={breakError ? true : undefined}
                            aria-describedby={breakError ? `${id('break')}-error` : undefined}
                            onChange={(event) => updateShift(day, index, { breakText: event.target.value })}
                          />
                          {breakError && (
                            <p className="field-error" id={`${id('break')}-error`}>
                              {breakError}
                            </p>
                          )}
                        </div>
                        <p className="timecard-day__total">
                          <span className="timecard-day__total-label">Hours</span>
                          <span className="timecard-day__total-value" data-testid={`shift-total-${day}-${index}`}>
                            {main}
                            {sub && <small>{sub}</small>}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                  <div className="timecard-day__footer">
                    <button
                      type="button"
                      id={`${PREFIX}-add-${day}`}
                      className="button button--quiet"
                      aria-disabled={shifts.length >= MAX_SHIFTS_PER_DAY || undefined}
                      onClick={() => shifts.length < MAX_SHIFTS_PER_DAY && addShift(day)}
                    >
                      {shifts.length >= MAX_SHIFTS_PER_DAY ? `Limit of ${MAX_SHIFTS_PER_DAY} shifts reached` : 'Add a shift'}
                      <span className="visually-hidden"> on {dateLabel(day)}</span>
                    </button>
                    {several && (
                      <p>
                        Day total{' '}
                        <strong data-testid={`day-total-${day}`}>
                          {showTotals && dayResult && dayResult.netMinutes !== null
                            ? `${formatDuration(dayResult.netMinutes)} · ${formatDecimalHours(dayResult.netMinutes, places)} h`
                            : DASH}
                        </strong>
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="actions">
          <button type="submit" className="button button--primary">
            Calculate
          </button>
          <button type="button" className="button" onClick={print}>
            Print or save as PDF
          </button>
          <button type="button" className="button" onClick={exportCsv}>
            Download CSV
          </button>
          <button type="button" className="button" onClick={() => (populated ? resetDialog.current?.showModal() : discard())}>
            Reset
          </button>
          <span className="action-status" role="status" data-testid="export-status">
            {exportMessage}
          </span>
        </div>
        <p className="hint">This timesheet is not saved. Print it or download the CSV before you close the page.</p>
      </form>

      <Announcer announcement={calc.announcement} />

      <dialog ref={resetDialog} aria-labelledby={`${PREFIX}-reset-title`} className="no-print">
        <h2 id={`${PREFIX}-reset-title`}>Discard this timesheet?</h2>
        <p>This clears every shift and the name. It cannot be undone.</p>
        <div className="actions">
          {/* The safe choice comes first, so it takes focus when the dialog opens. */}
          <button type="button" className="button" onClick={() => resetDialog.current?.close()}>
            Keep editing
          </button>
          <button type="button" className="button button--primary" onClick={discard}>
            Discard timesheet
          </button>
        </div>
      </dialog>

      {description && calc.value ? (
        <div className="result no-print" data-testid="result">
          <h2>Week total</h2>
          <p className="result-headline">
            <span className="result-headline__value" data-testid="week-total">
              {description.total.duration}
            </span>
            <span className="result-headline__secondary">
              hours:minutes · <span data-testid="week-decimal">{description.total.decimal}</span> decimal hours ·{' '}
              <span data-testid="week-minutes">{description.total.minutes}</span> minutes
            </span>
          </p>
          <dl className="result-rows">
            <dt>Week</dt>
            <dd>{description.weekLabel}</dd>
            <dt>Days worked</dt>
            <dd>{calc.value.workedDays}</dd>
            <dt>Shifts</dt>
            <dd data-testid="shift-count">{calc.value.shiftCount}</dd>
          </dl>
          <p className="hint">
            The total adds each shift&rsquo;s whole minutes, and decimal hours are worked out once from that total. Times are
            plain clock differences with no daylight-saving adjustment.
          </p>
          <div className="actions">
            <CopyButton tool="weekly" label="Copy totals" getText={() => description.copyText} />
            <PlacesToggle id={PREFIX} places={places} onChange={setPlaces} />
          </div>
        </div>
      ) : (
        <div
          className={`result no-print ${calc.status === 'stale' ? 'result--stale' : 'result--empty'}`}
          data-testid={calc.status === 'stale' ? 'result-stale' : 'result-empty'}
        >
          <h2>Week total</h2>
          <p>
            {calc.status === 'errors' && 'No week total yet: fix the shifts listed above, or clear them, then the total is calculated.'}
            {calc.status === 'stale' &&
              'The entries changed and can no longer be calculated, so the earlier total was removed. Press Calculate to see what needs fixing.'}
            {(calc.status === 'idle' || calc.status === 'ok') && 'Enter your shifts and press Calculate.'}
          </p>
        </div>
      )}

      {!printable && (
        <p className="print-only">
          {preview
            ? 'This timesheet has shifts that are incomplete or cannot be calculated. Fix them on screen, press Calculate, then print again.'
            : 'This timesheet has no valid week start date. Choose one on screen, then print again.'}
        </p>
      )}

      {printable && printable.totalMinutes !== null && (
        <div className="print-only" data-testid="print-sheet">
          <p className="print-meta">
            <span>Name: {name.trim() || '______________________________'}</span>
            <span>
              Week: {formatDateLabel(printable.weekStart)} to {formatDateLabel(addDays(printable.weekStart, TIMECARD_WEEK_DAYS - 1))}
            </span>
          </p>
          <table className={`sheet-table${printable.shiftCount > 14 ? ' sheet-table--dense' : ''}`}>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Start</th>
                <th scope="col">End</th>
                <th scope="col" className="num">
                  Unpaid break (min)
                </th>
                <th scope="col" className="num">
                  Hours (h:mm)
                </th>
                <th scope="col" className="num">
                  Decimal hours
                </th>
              </tr>
            </thead>
            <tbody>
              {printable.days.flatMap((day) => {
                const worked = day.shifts.flatMap((shift, index) => (shift.status === 'ok' ? [{ ...shift, number: index + 1 }] : []));
                const label = formatDateLabel(day.date);
                if (worked.length === 0) {
                  return [
                    <tr key={day.date}>
                      <th scope="row">{label}</th>
                      <td /><td /><td /><td /><td />
                    </tr>,
                  ];
                }
                const lines = worked.map((shift) => (
                  <tr key={`${day.date}-${shift.number}`}>
                    <th scope="row">
                      {label}
                      {worked.length > 1 && `, shift ${shift.number}`}
                    </th>
                    <td>{formatClock(shift.startMinutes, mode)}</td>
                    <td>{endLabel(shift, mode)}</td>
                    <td className="num">{shift.breakMinutes}</td>
                    <td className="num">{formatDuration(shift.netMinutes)}</td>
                    <td className="num">{formatDecimalHours(shift.netMinutes, places)}</td>
                  </tr>
                ));
                if (worked.length === 1) return lines;
                const total = day.netMinutes ?? 0;
                return [
                  ...lines,
                  <tr key={`${day.date}-total`}>
                    <th scope="row" colSpan={4}>
                      {label} total
                    </th>
                    <td className="num">
                      <strong>{formatDuration(total)}</strong>
                    </td>
                    <td className="num">
                      <strong>{formatDecimalHours(total, places)}</strong>
                    </td>
                  </tr>,
                ];
              })}
              <tr>
                <th scope="row" colSpan={4}>
                  Week total
                </th>
                <td className="num">
                  <strong data-testid="print-total">{formatDuration(printable.totalMinutes)}</strong>
                </td>
                <td className="num">
                  <strong>{formatDecimalHours(printable.totalMinutes, places)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="print-footer">
            Hours are end minus start minus the unpaid break, counted on the day the shift started. Time between shifts is not
            counted. Totals add whole minutes; decimal hours are rounded from each total to {places} places. No pay, overtime or
            rounding rules are applied.
          </p>
          <div className="print-signature print-keep">
            <span>Signature and date</span>
            <span>Approved by and date</span>
          </div>
        </div>
      )}
    </section>
  );
}
