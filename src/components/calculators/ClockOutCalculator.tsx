import { useMemo, useState, type FormEvent } from 'react';
import { evaluateClockOutForm, type ClockOutFormInput } from '../../lib/forms/clockOutForm';
import { describeClockOut } from '../../lib/forms/describe';
import { convertTimeField } from '../../lib/time/normalize';
import type { TimeMode } from '../../lib/time/parse';
import {
  Announcer,
  BreakList,
  CopyButton,
  ErrorSummary,
  ModeToggle,
  ResultPlaceholder,
  Steps,
  TextField,
  TimeField,
  fieldId,
} from './shared/controls';
import { useCalculation } from './shared/useCalculation';
import { useTimeMode } from './shared/useTimeMode';

const PREFIX = 'co';

function initialForm(): ClockOutFormInput {
  return { start: { text: '', meridiem: null }, targetHours: '8', targetMinutes: '0', breaks: [{ id: 'b0', text: '' }] };
}

export default function ClockOutCalculator() {
  const [form, setForm] = useState<ClockOutFormInput>(initialForm);
  const [mode, setModeRaw] = useTimeMode();

  const setMode = (next: TimeMode) => {
    setForm((current) => ({ ...current, start: convertTimeField(current.start, mode, next) }));
    setModeRaw(next);
  };

  const calc = useCalculation({
    tool: 'clock-out',
    inputsKey: JSON.stringify([form, mode]),
    evaluate: () => evaluateClockOutForm(form, mode),
    summarize: (value) => describeClockOut(value, { mode }).summary,
  });

  const description = useMemo(() => (calc.value ? describeClockOut(calc.value, { mode }) : null), [calc.value, mode]);
  const targetError = calc.errorFor('target');
  const targetErrorId = `${fieldId(PREFIX, 'target')}-error`;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    calc.calculate();
  };

  const reset = () => {
    setForm(initialForm());
    calc.reset();
    document.getElementById(fieldId(PREFIX, 'start'))?.focus();
  };

  return (
    <section className="calculator" aria-labelledby={`${PREFIX}-title`}>
      <h2 id={`${PREFIX}-title`} className="no-print">
        Enter your start and target
      </h2>
      <form className="no-print" method="dialog" onSubmit={onSubmit} noValidate>
        <div className="settings-row">
          <ModeToggle id={PREFIX} mode={mode} onChange={setMode} />
        </div>

        <ErrorSummary errors={calc.errors} prefix={PREFIX} summaryRef={calc.errorSummaryRef} />

        <TimeField
          id={fieldId(PREFIX, 'start')}
          label="Start time"
          value={form.start}
          mode={mode}
          error={calc.errorFor('start')}
          onChange={(start) => setForm({ ...form, start })}
        />

        <fieldset id={fieldId(PREFIX, 'target')} tabIndex={-1}>
          <legend>Target working time</legend>
          <p className="hint" id={`${PREFIX}-target-hint`}>
            The time you want to be credited with. It does not include unpaid breaks.
          </p>
          <div className="duration-parts">
            <TextField
              id={`${PREFIX}-target-hours`}
              label="Hours"
              value={form.targetHours}
              maxLength={4}
              errorId={targetError ? targetErrorId : undefined}
              onChange={(targetHours) => setForm({ ...form, targetHours })}
            />
            <TextField
              id={`${PREFIX}-target-minutes`}
              label="Minutes"
              value={form.targetMinutes}
              maxLength={4}
              errorId={targetError ? targetErrorId : undefined}
              onChange={(targetMinutes) => setForm({ ...form, targetMinutes })}
            />
          </div>
          {targetError && (
            <p className="field-error" id={targetErrorId}>
              {targetError}
            </p>
          )}
        </fieldset>

        <BreakList
          prefix={PREFIX}
          legend="Planned unpaid breaks"
          breaks={form.breaks}
          errorFor={calc.errorFor}
          onChange={(breaks) => setForm({ ...form, breaks })}
        />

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
            <span className="result-headline__secondary">Clock out at</span>
            <span className="result-headline__value" data-testid="clock-out-time">
              {description.time}
            </span>
            <span className="badge" data-testid="clock-out-day">
              {description.day}
            </span>
          </p>
          <Steps steps={description.steps} notes={description.notes} />
          <div className="actions no-print">
            <CopyButton tool="clock-out" getText={() => description.copyText} />
          </div>
        </div>
      ) : (
        <ResultPlaceholder status={calc.status === 'ok' ? 'idle' : calc.status}>
          Enter a start time and press Calculate.
        </ResultPlaceholder>
      )}
    </section>
  );
}
