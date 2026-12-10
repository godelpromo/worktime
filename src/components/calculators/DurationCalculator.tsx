import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { describeDuration } from '../../lib/forms/describe';
import { evaluateDurationForm, type DurationRowInput } from '../../lib/forms/durationForm';
import type { DecimalPlaces } from '../../lib/time/format';
import { MAX_DURATION_ENTRIES } from '../../lib/time/limits';
import { Announcer, CopyButton, ErrorSummary, PlacesToggle, ResultPlaceholder, Steps, fieldId } from './shared/controls';
import { useCalculation } from './shared/useCalculation';

const PREFIX = 'du';

function initialRows(): DurationRowInput[] {
  return [
    { id: 'r0', sign: '+', hours: '', minutes: '' },
    { id: 'r1', sign: '+', hours: '', minutes: '' },
  ];
}

export default function DurationCalculator() {
  const [rows, setRows] = useState<DurationRowInput[]>(initialRows);
  const [places, setPlaces] = useState<DecimalPlaces>(2);
  const nextId = useRef(2);
  const focusRow = useRef<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focusAddButton = useRef(false);

  const calc = useCalculation({
    tool: 'duration',
    inputsKey: JSON.stringify(rows),
    evaluate: () => evaluateDurationForm(rows),
    summarize: (value) => describeDuration(value, { places }).summary,
  });

  const description = useMemo(() => (calc.value ? describeDuration(calc.value, { places }) : null), [calc.value, places]);

  // Focus moves after the rows have re-rendered. After Remove it goes to the Add button,
  // which is disabled (and so cannot take focus) until the list is below its limit.
  useEffect(() => {
    if (focusRow.current) {
      document.getElementById(`${fieldId(PREFIX, `row:${focusRow.current}`)}-hours`)?.focus();
      focusRow.current = null;
    }
    if (focusAddButton.current) {
      focusAddButton.current = false;
      addButton.current?.focus();
    }
  }, [rows]);

  const update = (id: string, patch: Partial<DurationRowInput>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const addRow = () => {
    const id = `r${nextId.current}`;
    nextId.current += 1;
    focusRow.current = id;
    setRows((current) => [...current, { id, sign: '+', hours: '', minutes: '' }]);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    calc.calculate();
  };

  const reset = () => {
    setRows(initialRows());
    nextId.current = 2;
    calc.reset();
    focusRow.current = 'r0';
  };

  const rowNumber = (field: string) => rows.findIndex((row) => `row:${row.id}` === field) + 1;

  return (
    <section className="calculator" aria-labelledby={`${PREFIX}-title`}>
      <h2 id={`${PREFIX}-title`} className="no-print">
        Enter durations to add or subtract
      </h2>
      <form className="no-print" method="dialog" onSubmit={onSubmit} noValidate>
        <p className="hint">
          These are lengths of time, not clock times, so hours can be more than 24. Leave a row blank to ignore it. Up to{' '}
          {MAX_DURATION_ENTRIES} rows.
        </p>

        <ErrorSummary
          errors={calc.errors}
          prefix={PREFIX}
          summaryRef={calc.errorSummaryRef}
          describe={(error) => `Duration ${rowNumber(error.field)}`}
        />

        <ol className="duration-rows">
          {rows.map((row, index) => {
            const id = fieldId(PREFIX, `row:${row.id}`);
            const error = calc.errorFor(`row:${row.id}`);
            const errorId = `${id}-error`;
            return (
              <li className="duration-row" key={row.id}>
                <fieldset id={id} tabIndex={-1}>
                  <legend>Duration {index + 1}</legend>
                  <div className="duration-row__controls">
                    <div className="segmented">
                      {(
                        [
                          ['+', 'Add', '+'],
                          ['-', 'Subtract', '−'],
                        ] as const
                      ).map(([value, name, symbol]) => (
                        <label key={value}>
                          <input
                            type="radio"
                            name={`${id}-sign`}
                            value={value}
                            checked={row.sign === value}
                            onChange={() => update(row.id, { sign: value })}
                          />
                          {/* The symbol is part of the accessible name, so voice-control users can say what they see. */}
                          <span>{symbol}</span>
                          <span className="visually-hidden"> {name}</span>
                        </label>
                      ))}
                    </div>
                    <div className="field">
                      <label htmlFor={`${id}-hours`}>Hours</label>
                      <input
                        id={`${id}-hours`}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={row.hours}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? errorId : undefined}
                        onChange={(event) => update(row.id, { hours: event.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${id}-minutes`}>Minutes</label>
                      <input
                        id={`${id}-minutes`}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={row.minutes}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? errorId : undefined}
                        onChange={(event) => update(row.id, { minutes: event.target.value })}
                      />
                    </div>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        className="button button--quiet"
                        onClick={() => {
                          focusAddButton.current = true;
                          setRows((current) => current.filter((other) => other.id !== row.id));
                        }}
                      >
                        Remove<span className="visually-hidden"> duration {index + 1}</span>
                      </button>
                    )}
                  </div>
                  {error && (
                    <p className="field-error" id={errorId}>
                      {error}
                    </p>
                  )}
                </fieldset>
              </li>
            );
          })}
        </ol>

        <div className="actions">
          <button
            type="button"
            className="button"
            ref={addButton}
            onClick={addRow}
            disabled={rows.length >= MAX_DURATION_ENTRIES}
          >
            Add a duration
          </button>
          {rows.length >= MAX_DURATION_ENTRIES && <span className="hint">You have reached the {MAX_DURATION_ENTRIES}-row limit.</span>}
        </div>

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

      {calc.status === 'ok' && description ? (
        <div className="result" data-testid="result">
          <h2>Result</h2>
          <p className="result-headline">
            <span className="result-headline__value" data-testid="total-duration">
              {description.total.duration}
            </span>
            <span className="result-headline__secondary">
              total (h:mm) · <span data-testid="total-minutes">{description.total.minutes}</span> minutes ·{' '}
              <span data-testid="total-decimal">{description.total.decimal}</span> decimal hours
            </span>
          </p>
          <Steps steps={description.steps} />
          <div className="actions no-print">
            <CopyButton tool="duration" getText={() => description.copyText} />
            <PlacesToggle id={PREFIX} places={places} onChange={setPlaces} />
          </div>
        </div>
      ) : (
        <ResultPlaceholder status={calc.status === 'ok' ? 'idle' : calc.status}>
          Enter at least one duration and press Calculate.
        </ResultPlaceholder>
      )}
    </section>
  );
}
