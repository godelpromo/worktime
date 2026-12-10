import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { track } from '../../lib/analytics/events';
import { timecardToCsv } from '../../lib/export/csv';
import { describeTimecard } from '../../lib/forms/describe';
import type { Evaluation, FieldError } from '../../lib/forms/types';
import {
  MAX_NAME_LENGTH,
  clearDraft,
  getLocalStorage,
  loadDraft,
  saveDraft,
  type StorageLike,
} from '../../lib/storage/timecardDraft';
import { addDays, formatDateLabel, isValidDateOnly, toDateOnly, weekdayIndex } from '../../lib/time/dateOnly';
import { formatClock, formatDecimalHours, formatDuration, type DecimalPlaces } from '../../lib/time/format';
import { TIMECARD_DAYS, TIMECARD_WEEK_DAYS } from '../../lib/time/limits';
import { convertTimeField } from '../../lib/time/normalize';
import type { TimeMode } from '../../lib/time/parse';
import {
  blankRowInput,
  calculateTimecard,
  isBlankRow,
  isValidPeriodStart,
  type TimecardResult,
  type TimecardRowInput,
  type TimecardRowResult,
} from '../../lib/time/timecard';
import { Announcer, CopyButton, ErrorSummary, ModeToggle, PlacesToggle, TimeField, fieldId } from './shared/controls';
import { useCalculation } from './shared/useCalculation';
import { useTimeMode } from './shared/useTimeMode';

const PREFIX = 'tc';
const DASH = '—';

type StorageNotice =
  | { kind: 'none' }
  | { kind: 'restored'; savedAt: string }
  | { kind: 'corrupt' }
  | { kind: 'unavailable' }
  | { kind: 'save-failed'; oldCopyRemoved: boolean }
  | { kind: 'cleared' };

function blankRows(): TimecardRowInput[] {
  return Array.from({ length: TIMECARD_DAYS }, () => blankRowInput());
}

/** The most recent Monday on this device's calendar, as a date-only label. */
function defaultPeriodStart(): string {
  const now = new Date();
  const today = toDateOnly(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (!isValidDateOnly(today)) return '';
  return addDays(today, -((weekdayIndex(today) + 6) % 7));
}

function formatSavedAt(savedAt: string): string {
  const date = new Date(savedAt);
  return Number.isNaN(date.getTime()) ? 'an earlier visit' : date.toLocaleString();
}

function evaluate(periodStart: string, mode: TimeMode, rows: TimecardRowInput[]): Evaluation<TimecardResult> {
  const result = calculateTimecard({ periodStart, mode, rows });
  if (!result.ok) {
    return { ok: false, errors: [{ field: 'period-start', message: result.error.message, category: result.error.category }] };
  }
  if (result.value.complete) return { ok: true, value: result.value };
  const errors: FieldError[] = [];
  result.value.rows.forEach((row, index) => {
    if (row.status !== 'error') return;
    for (const item of row.errors) {
      errors.push({ field: `d${index}:${item.field}`, message: item.error.message, category: item.error.category });
    }
  });
  return { ok: false, errors };
}

function downloadCsv(csv: string, fileName: string): void {
  // The byte-order mark makes spreadsheet programs read the file as UTF-8.
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function endLabel(row: Extract<TimecardRowResult, { status: 'ok' }>, mode: TimeMode): string {
  return `${formatClock(row.endMinutes, mode)}${row.endDayOffset === 1 ? ' (next day)' : ''}`;
}

export default function TimecardCalculator() {
  const [periodStart, setPeriodStart] = useState('');
  const [name, setName] = useState('');
  const [rows, setRows] = useState<TimecardRowInput[]>(blankRows);
  const [places, setPlaces] = useState<DecimalPlaces>(2);
  const [remember, setRemember] = useState(false);
  const [notice, setNotice] = useState<StorageNotice>({ kind: 'none' });
  const [hasSavedData, setHasSavedData] = useState(false);
  const [ready, setReady] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const storage = useRef<StorageLike | null>(null);
  const resetDialog = useRef<HTMLDialogElement>(null);

  const [mode, setModeRaw] = useTimeMode();

  const setMode = (next: TimeMode) => {
    setRows((current) =>
      current.map((row) => ({
        ...row,
        start: convertTimeField(row.start, mode, next),
        end: convertTimeField(row.end, mode, next),
      })),
    );
    setModeRaw(next);
  };

  // Restore an opted-in draft once, after hydration.
  useEffect(() => {
    storage.current = getLocalStorage();
    const loaded = loadDraft(storage.current);
    if (loaded.status === 'found') {
      setPeriodStart(loaded.draft.periodStart);
      setName(loaded.draft.name);
      setRows(loaded.draft.rows);
      setModeRaw(loaded.draft.mode);
      setRemember(true);
      setHasSavedData(true);
      setNotice({ kind: 'restored', savedAt: loaded.draft.savedAt });
    } else {
      setPeriodStart(defaultPeriodStart());
      if (loaded.status === 'corrupt' || loaded.status === 'unsupported') {
        setHasSavedData(true);
        setNotice({ kind: 'corrupt' });
      } else if (loaded.status === 'unavailable') {
        setNotice({ kind: 'unavailable' });
      }
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save whenever something changes, but only while the user has opted in.
  const draftKey = JSON.stringify([periodStart, name, rows, mode]);
  useEffect(() => {
    if (!ready || !remember) return;
    const saved = saveDraft(storage.current, {
      version: 1,
      savedAt: new Date().toISOString(),
      // The entries are saved even while the date is blank or invalid, so nothing typed is lost.
      periodStart: isValidPeriodStart(periodStart) ? periodStart : '',
      mode,
      name,
      rows,
    });
    if (saved.status === 'saved') {
      setHasSavedData(true);
    } else {
      // Saving stopped working. Remove the older copy too, so a later visit cannot
      // restore out-of-date entries as if they were current.
      setRemember(false);
      const cleared = clearDraft(storage.current);
      setHasSavedData(cleared.status !== 'cleared');
      setNotice({ kind: 'save-failed', oldCopyRemoved: cleared.status === 'cleared' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, remember, ready]);

  const calc = useCalculation({
    tool: 'timecard',
    inputsKey: JSON.stringify([periodStart, rows, mode]),
    evaluate: () => evaluate(periodStart, mode, rows),
    summarize: (value) => describeTimecard(value, { places }).summary,
  });

  /** Always calculated from the current inputs, so row totals can never be out of date. */
  const preview = useMemo(() => {
    const result = calculateTimecard({ periodStart, mode, rows });
    return result.ok ? result.value : null;
  }, [periodStart, mode, rows]);

  const description = useMemo(
    () => (calc.status === 'ok' && calc.value ? describeTimecard(calc.value, { places }) : null),
    [calc.status, calc.value, places],
  );
  const showRowTotals = calc.status !== 'idle';
  const populated = name.trim() !== '' || rows.some((row) => !isBlankRow(row));
  const datesValid = isValidPeriodStart(periodStart);
  const dateLabel = (index: number) => (datesValid ? formatDateLabel(addDays(periodStart, index)) : `Day ${index + 1}`);

  const updateRow = (index: number, patch: Partial<TimecardRowInput>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setExportMessage('');
    calc.calculate();
  };

  const discard = () => {
    setRows(blankRows());
    setName('');
    setExportMessage('');
    calc.reset();
    resetDialog.current?.close();
    document.getElementById(`${PREFIX}-period-start`)?.focus();
  };

  const requestReset = () => {
    if (!populated) {
      discard();
      return;
    }
    resetDialog.current?.showModal();
  };

  const onRememberChange = (checked: boolean) => {
    if (checked) {
      setRemember(true);
      setNotice({ kind: 'none' });
      return;
    }
    setRemember(false);
    const cleared = clearDraft(storage.current);
    setHasSavedData(false);
    setNotice(cleared.status === 'cleared' ? { kind: 'cleared' } : { kind: 'unavailable' });
  };

  const clearSaved = () => {
    setRemember(false);
    const cleared = clearDraft(storage.current);
    setHasSavedData(false);
    setNotice(cleared.status === 'cleared' ? { kind: 'cleared' } : { kind: 'unavailable' });
  };

  const exportCsv = () => {
    const evaluation = calc.calculate();
    if (!evaluation.ok) {
      setExportMessage('');
      return;
    }
    track('export_requested', { tool: 'timecard', format: 'csv' });
    downloadCsv(timecardToCsv(evaluation.value, { mode, decimalPlaces: places, name }), `timesheet-${evaluation.value.periodStart}.csv`);
    setExportMessage('CSV download started.');
  };

  const print = () => {
    const evaluation = calc.calculate();
    if (!evaluation.ok) {
      setExportMessage('');
      return;
    }
    track('export_requested', { tool: 'timecard', format: 'print' });
    setExportMessage('');
    // Let the calculated state render before the browser lays out the printed page.
    window.requestAnimationFrame(() => window.print());
  };

  const weekRow = (week: 0 | 1) => {
    const minutes = calc.status === 'ok' && calc.value ? calc.value.weekMinutes[week] : null;
    return (
      <li className="timecard-week" key={`week-${week}`}>
        <span>Week {week + 1} subtotal</span>
        <span data-testid={`week-${week + 1}-total`}>
          {minutes === null ? DASH : `${formatDuration(minutes)} · ${formatDecimalHours(minutes, places)} h`}
        </span>
      </li>
    );
  };

  const printable = preview && preview.complete ? preview : null;

  return (
    <section className="calculator" aria-labelledby={`${PREFIX}-title`}>
      <h2 id={`${PREFIX}-title`} className="no-print">
        Enter the two-week period
      </h2>
      <form className="no-print" method="dialog" onSubmit={onSubmit} noValidate>
        {notice.kind === 'restored' && (
          <div className="saved-notice" role="status" data-testid="restored-notice">
            <p>
              Restored the timesheet saved on this device ({formatSavedAt(notice.savedAt)}). Check it before using the totals.
            </p>
            <button type="button" className="button" onClick={clearSaved}>
              Clear saved data
            </button>
          </div>
        )}
        {notice.kind === 'corrupt' && (
          <div className="saved-notice" role="status" data-testid="corrupt-notice">
            <p>
              A saved timesheet was found on this device but it could not be read, so it was not loaded. You can keep working;
              clearing it removes the unreadable copy.
            </p>
            <button type="button" className="button" onClick={clearSaved}>
              Clear saved data
            </button>
          </div>
        )}

        <div className="timecard-top">
          <div className="field">
            <label htmlFor={`${PREFIX}-period-start`}>Period start date</label>
            <input
              id={`${PREFIX}-period-start`}
              type="date"
              value={periodStart}
              min="1900-01-01"
              max="2200-12-18"
              aria-invalid={calc.errorFor('period-start') ? true : undefined}
              aria-describedby={`${PREFIX}-period-hint${calc.errorFor('period-start') ? ` ${PREFIX}-period-start-error` : ''}`}
              onChange={(event) => setPeriodStart(event.target.value)}
            />
            <p className="hint" id={`${PREFIX}-period-hint`}>
              The first of 14 days. Dates are labels only.
            </p>
            {calc.errorFor('period-start') && (
              <p className="field-error" id={`${PREFIX}-period-start-error`}>
                {calc.errorFor('period-start')}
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

        <p className="hint" id={`${PREFIX}-entry-hint`}>
          Leave a day completely blank if you did not work. Type times as {mode === '12h' ? '9:30 or 930 and choose AM or PM' : '17:30 or 1730'}
          . Enter the day&rsquo;s total unpaid break in minutes (30) or h:mm (0:30). Tick &ldquo;Next day&rdquo; for a shift that
          ends after midnight; its hours count on the day it started.
        </p>

        <ErrorSummary
          errors={calc.errors}
          prefix={PREFIX}
          summaryRef={calc.errorSummaryRef}
          describe={(error) => {
            const match = /^d(\d+):/.exec(error.field);
            return match ? dateLabel(Number(match[1])) : 'Period start';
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
            {rows.flatMap((row, index) => {
              const id = (field: string) => fieldId(PREFIX, `d${index}:${field}`);
              const rowResult = preview?.rows[index];
              const breakError = calc.errorFor(`d${index}:break`);
              const hasError = calc.errors.some((error) => error.field.startsWith(`d${index}:`));
              const total =
                showRowTotals && rowResult
                  ? rowResult.status === 'ok'
                    ? { main: formatDuration(rowResult.netMinutes), sub: `${formatDecimalHours(rowResult.netMinutes, places)} h` }
                    : rowResult.status === 'blank'
                      ? { main: DASH, sub: 'not worked' }
                      : { main: DASH, sub: 'incomplete' }
                  : { main: DASH, sub: '' };
              const item = (
                <li className="timecard-day" key={index} data-status={hasError ? 'error' : undefined}>
                  <div className="timecard-day__grid" role="group" aria-labelledby={`${PREFIX}-d${index}-date`}>
                    <p className="timecard-day__date" id={`${PREFIX}-d${index}-date`} data-testid={`date-${index}`}>
                      {dateLabel(index)}
                    </p>
                    <TimeField
                      id={id('start')}
                      label="Start"
                      value={row.start}
                      mode={mode}
                      hideHint
                      error={calc.errorFor(`d${index}:start`)}
                      onChange={(start) => updateRow(index, { start })}
                    />
                    <TimeField
                      id={id('end')}
                      label="End"
                      value={row.end}
                      mode={mode}
                      hideHint
                      error={calc.errorFor(`d${index}:end`)}
                      onChange={(end) => updateRow(index, { end })}
                    />
                    <label className="check" htmlFor={id('next-day')}>
                      <input
                        id={id('next-day')}
                        type="checkbox"
                        checked={row.endNextDay}
                        onChange={(event) => updateRow(index, { endNextDay: event.target.checked })}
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
                        value={row.breakText}
                        aria-invalid={breakError ? true : undefined}
                        aria-describedby={breakError ? `${id('break')}-error` : undefined}
                        onChange={(event) => updateRow(index, { breakText: event.target.value })}
                      />
                      {breakError && (
                        <p className="field-error" id={`${id('break')}-error`}>
                          {breakError}
                        </p>
                      )}
                    </div>
                    <p className="timecard-day__total">
                      <span className="timecard-day__total-label">Hours</span>
                      <span className="timecard-day__total-value" data-testid={`day-total-${index}`}>
                        {total.main}
                        {total.sub && <small>{total.sub}</small>}
                      </span>
                    </p>
                  </div>
                </li>
              );
              if (index === TIMECARD_WEEK_DAYS - 1) return [item, weekRow(0)];
              if (index === TIMECARD_DAYS - 1) return [item, weekRow(1)];
              return [item];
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
          <button type="button" className="button" onClick={requestReset}>
            Reset
          </button>
          <span className="action-status" role="status" data-testid="export-status">
            {exportMessage}
          </span>
        </div>

        <div className="field">
          <label className="check" htmlFor={`${PREFIX}-remember`}>
            <input
              id={`${PREFIX}-remember`}
              type="checkbox"
              checked={remember}
              disabled={ready && storage.current === null}
              aria-describedby={`${PREFIX}-remember-hint`}
              onChange={(event) => onRememberChange(event.target.checked)}
            />
            <span>Remember this timesheet on this device</span>
          </label>
          <p className="hint" id={`${PREFIX}-remember-hint`}>
            Off unless you turn it on. The timesheet is then kept in this browser only and is never sent anywhere. Clearing
            browser data removes it, so it is not a backup. Turning this off deletes the saved copy.
          </p>
          <p className="hint" role="status" data-testid="storage-status">
            {notice.kind === 'unavailable' && 'This browser is blocking local storage, so the timesheet cannot be saved here. Calculations, printing and CSV still work.'}
            {notice.kind === 'save-failed' &&
              (notice.oldCopyRemoved
                ? 'The timesheet could not be saved in this browser, so saving was turned off and the earlier saved copy was removed. Calculations, printing and CSV still work.'
                : 'The timesheet could not be saved in this browser, so saving was turned off. An earlier saved copy may still be on this device. Calculations, printing and CSV still work.')}
            {notice.kind === 'cleared' && 'Saved data was removed from this device. What you see on screen is unchanged.'}
            {remember && hasSavedData && notice.kind !== 'restored' && 'Saved on this device.'}
          </p>
          {hasSavedData && notice.kind !== 'restored' && notice.kind !== 'corrupt' && (
            <p style={{ margin: 0 }}>
              <button type="button" className="button button--quiet" onClick={clearSaved}>
                Clear saved data
              </button>
            </p>
          )}
        </div>
      </form>

      <Announcer announcement={calc.announcement} />

      <dialog ref={resetDialog} aria-labelledby={`${PREFIX}-reset-title`} className="no-print">
        <h2 id={`${PREFIX}-reset-title`}>Discard this timesheet?</h2>
        <p>This clears every time, break and the name. It cannot be undone.</p>
        <div className="actions">
          {/* The safe choice comes first, so it takes focus when the dialog opens and Enter straight after Reset discards nothing. */}
          <button type="button" className="button" onClick={() => resetDialog.current?.close()}>
            Keep editing
          </button>
          <button type="button" className="button button--primary" onClick={discard}>
            Discard timesheet
          </button>
        </div>
      </dialog>

      {calc.status === 'ok' && calc.value && description ? (
        <div className="result no-print" data-testid="result">
          <h2>Period total</h2>
          <p className="result-headline">
            <span className="result-headline__value" data-testid="period-total">
              {description.total.duration}
            </span>
            <span className="result-headline__secondary">
              hours:minutes · <span data-testid="period-decimal">{description.total.decimal}</span> decimal hours ·{' '}
              <span data-testid="period-minutes">{description.total.minutes}</span> minutes
            </span>
          </p>
          <dl className="result-rows">
            <dt>Period</dt>
            <dd>{description.periodLabel}</dd>
            <dt>Week 1</dt>
            <dd>
              {description.weeks[0].duration} · {description.weeks[0].decimal} h
            </dd>
            <dt>Week 2</dt>
            <dd>
              {description.weeks[1].duration} · {description.weeks[1].decimal} h
            </dd>
            <dt>Days worked</dt>
            <dd>{calc.value.workedDays}</dd>
          </dl>
          <p className="hint">
            Totals add each day&rsquo;s whole minutes first. Decimal hours are worked out from each total, so they are not the
            sum of the rounded daily decimals. Times are plain clock differences with no daylight-saving adjustment.
          </p>
          <div className="actions">
            <CopyButton tool="timecard" label="Copy totals" getText={() => description.copyText} />
            <PlacesToggle id={PREFIX} places={places} onChange={setPlaces} />
          </div>
        </div>
      ) : (
        <div className={`result no-print ${calc.status === 'stale' ? 'result--stale' : 'result--empty'}`} data-testid={calc.status === 'stale' ? 'result-stale' : 'result-empty'}>
          <h2>Period total</h2>
          <p>
            {calc.status === 'errors' && 'No period total yet: fix the days listed above, or clear them, then the total is calculated.'}
            {calc.status === 'stale' &&
              'The entries changed and can no longer be calculated, so the earlier total was removed. Press Calculate to see what needs fixing.'}
            {calc.status === 'idle' && 'Enter your days and press Calculate.'}
          </p>
        </div>
      )}

      {!printable && (
        <p className="print-only">
          This timesheet has days that are incomplete or cannot be calculated. Fix them on screen, press Calculate, then
          print again.
        </p>
      )}

      {printable && printable.totalMinutes !== null && (
        <div className="print-only" data-testid="print-sheet">
          <p className="print-meta">
            <span>Name: {name.trim() || '______________________________'}</span>
            <span>
              Period: {formatDateLabel(printable.periodStart)} to {formatDateLabel(addDays(printable.periodStart, TIMECARD_DAYS - 1))}
            </span>
          </p>
          <table className="sheet-table">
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
              {printable.rows.flatMap((row, index) => {
                const line = (
                  <tr key={row.date}>
                    <th scope="row">{formatDateLabel(row.date)}</th>
                    <td>{row.status === 'ok' ? formatClock(row.startMinutes, mode) : ''}</td>
                    <td>{row.status === 'ok' ? endLabel(row, mode) : ''}</td>
                    <td className="num">{row.status === 'ok' ? row.breakMinutes : ''}</td>
                    <td className="num">{row.status === 'ok' ? formatDuration(row.netMinutes) : ''}</td>
                    <td className="num">{row.status === 'ok' ? formatDecimalHours(row.netMinutes, places) : ''}</td>
                  </tr>
                );
                const subtotal = (week: 0 | 1) => {
                  const minutes = printable.weekMinutes[week] ?? 0;
                  return (
                    <tr key={`week-${week}`}>
                      <th scope="row" colSpan={4}>
                        Week {week + 1} subtotal
                      </th>
                      <td className="num">
                        <strong>{formatDuration(minutes)}</strong>
                      </td>
                      <td className="num">
                        <strong>{formatDecimalHours(minutes, places)}</strong>
                      </td>
                    </tr>
                  );
                };
                if (index === TIMECARD_WEEK_DAYS - 1) return [line, subtotal(0)];
                if (index === TIMECARD_DAYS - 1) return [line, subtotal(1)];
                return [line];
              })}
              <tr>
                <th scope="row" colSpan={4}>
                  Period total
                </th>
                <td className="num">
                  <strong data-testid="print-total">{formatDuration(printable.totalMinutes)}</strong>
                </td>
                <td className="num">
                  <strong data-testid="print-decimal">{formatDecimalHours(printable.totalMinutes, places)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="print-footer">
            Hours are end minus start minus the unpaid break, counted on the day the shift started. Totals add whole minutes;
            decimal hours are rounded from each total to {places} places. No pay, overtime or rounding rules are applied.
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
