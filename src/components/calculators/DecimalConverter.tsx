import { useState, type FormEvent } from 'react';
import { evaluateDecimalToTime, evaluateTimeToDecimal } from '../../lib/forms/decimalForm';
import { formatDuration } from '../../lib/time/format';
import { Announcer, CopyButton, ErrorSummary, ResultPlaceholder, TextField, fieldId } from './shared/controls';
import { useCalculation } from './shared/useCalculation';

const TO_DECIMAL = 'td';
const TO_TIME = 'tt';

function TimeToDecimal() {
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const calc = useCalculation({
    tool: 'decimal',
    inputsKey: JSON.stringify([hours, minutes]),
    evaluate: () => evaluateTimeToDecimal(hours, minutes),
    summarize: (value) => `${formatDuration(value.minutes)} is ${value.decimal2} decimal hours.`,
  });
  const error = calc.errorFor('time');
  const errorId = `${fieldId(TO_DECIMAL, 'time')}-error`;
  const value = calc.value;

  return (
    <section className="calculator" aria-labelledby={`${TO_DECIMAL}-title`}>
      <h2 id={`${TO_DECIMAL}-title`}>Hours and minutes to decimal hours</h2>
      <form
        className="no-print"
        method="dialog"
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          calc.calculate();
        }}
      >
        <ErrorSummary errors={calc.errors} prefix={TO_DECIMAL} summaryRef={calc.errorSummaryRef} />
        <fieldset id={fieldId(TO_DECIMAL, 'time')} tabIndex={-1}>
          <legend>Time to convert</legend>
          <div className="duration-parts">
            <TextField
              id={`${TO_DECIMAL}-hours`}
              label="Hours"
              value={hours}
              maxLength={6}
              errorId={error ? errorId : undefined}
              onChange={setHours}
            />
            <TextField
              id={`${TO_DECIMAL}-minutes`}
              label="Minutes"
              value={minutes}
              maxLength={6}
              errorId={error ? errorId : undefined}
              onChange={setMinutes}
            />
          </div>
          {error && (
            <p className="field-error" id={errorId}>
              {error}
            </p>
          )}
        </fieldset>
        <div className="actions">
          <button type="submit" className="button button--primary">
            Convert to decimal
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              setHours('');
              setMinutes('');
              calc.reset();
              document.getElementById(`${TO_DECIMAL}-hours`)?.focus();
            }}
          >
            Reset
          </button>
        </div>
      </form>

      <Announcer announcement={calc.announcement} />

      {calc.status === 'ok' && value ? (
        <div className="result" data-testid="to-decimal-result">
          <h3>Result</h3>
          <p className="result-headline">
            <span className="result-headline__value" data-testid="decimal-2">
              {value.decimal2}
            </span>
            <span className="result-headline__secondary">decimal hours (2 places)</span>
          </p>
          <dl className="result-rows">
            <dt>Four decimal places</dt>
            <dd data-testid="decimal-4">{value.decimal4}</dd>
            <dt>Exact time</dt>
            <dd data-testid="to-decimal-exact">
              {formatDuration(value.minutes)} ({value.minutes} minutes)
            </dd>
          </dl>
          <p className={value.exact2 ? 'note' : 'rounding-note'} data-testid="to-decimal-rounding">
            {value.exact2
              ? `Exact: ${value.minutes} ÷ 60 = ${value.decimal2}. No rounding was needed.`
              : value.exact4
                ? `Rounded: ${value.minutes} ÷ 60 is exactly ${value.decimal4}; two places rounds it to ${value.decimal2}.`
                : `Rounded: ${value.minutes} ÷ 60 does not end, so ${value.decimal2} (2 places) and ${value.decimal4} (4 places) are rounded to the nearest digit. The exact value is ${value.minutes} minutes.`}
          </p>
          <div className="actions no-print">
            <CopyButton
              tool="decimal"
              getText={() => `${formatDuration(value.minutes, { ascii: true })} = ${value.decimal2} hours (${value.decimal4} to four places)`}
            />
          </div>
        </div>
      ) : (
        <ResultPlaceholder heading="h3" status={calc.status === 'ok' ? 'idle' : calc.status}>
          Enter hours, minutes, or both.
        </ResultPlaceholder>
      )}
    </section>
  );
}

function DecimalToTime() {
  const [text, setText] = useState('');
  const calc = useCalculation({
    tool: 'decimal',
    inputsKey: text,
    evaluate: () => evaluateDecimalToTime(text),
    summarize: (value) => `${value.normalized} hours is ${value.rounded ? 'about ' : ''}${formatDuration(value.minutes)}.`,
  });
  const value = calc.value;

  return (
    <section className="calculator" aria-labelledby={`${TO_TIME}-title`}>
      <h2 id={`${TO_TIME}-title`}>Decimal hours to hours and minutes</h2>
      <form
        className="no-print"
        method="dialog"
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          calc.calculate();
        }}
      >
        <ErrorSummary errors={calc.errors} prefix={TO_TIME} summaryRef={calc.errorSummaryRef} />
        <TextField
          id={fieldId(TO_TIME, 'decimal')}
          label="Decimal hours"
          hint="For example 7.75. Up to four decimal places, with a period as the decimal point."
          inputMode="decimal"
          maxLength={12}
          value={text}
          error={calc.errorFor('decimal')}
          onChange={setText}
        />
        <div className="actions">
          <button type="submit" className="button button--primary">
            Convert to h:mm
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              setText('');
              calc.reset();
              document.getElementById(fieldId(TO_TIME, 'decimal'))?.focus();
            }}
          >
            Reset
          </button>
        </div>
      </form>

      <Announcer announcement={calc.announcement} />

      {calc.status === 'ok' && value ? (
        <div className="result" data-testid="to-time-result">
          <h3>Result</h3>
          <p className="result-headline">
            <span className="result-headline__value" data-testid="time-value">
              {formatDuration(value.minutes)}
            </span>
            <span className="result-headline__secondary">
              hours:minutes · <span data-testid="time-minutes">{value.minutes}</span> minutes
            </span>
          </p>
          <p className={value.rounded ? 'rounding-note' : 'note'} data-testid="to-time-rounding">
            {value.rounded
              ? `Rounded: ${value.normalized} × 60 = ${value.exactMinutes} minutes, shown as the nearest whole minute (${value.minutes}). Exact half minutes round up.`
              : `Exact: ${value.normalized} × 60 = ${value.exactMinutes} minutes. No rounding was needed.`}
          </p>
          <div className="actions no-print">
            <CopyButton
              tool="decimal"
              getText={() =>
                `${value.normalized} hours = ${value.rounded ? 'about ' : ''}${formatDuration(value.minutes, { ascii: true })} (${value.minutes} minutes)`
              }
            />
          </div>
        </div>
      ) : (
        <ResultPlaceholder heading="h3" status={calc.status === 'ok' ? 'idle' : calc.status}>
          Enter decimal hours.
        </ResultPlaceholder>
      )}
    </section>
  );
}

export default function DecimalConverter() {
  return (
    <div className="converter-grid">
      <TimeToDecimal />
      <DecimalToTime />
    </div>
  );
}
