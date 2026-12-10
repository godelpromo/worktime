import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { track, type ToolId } from '../../../lib/analytics/events';
import type { BreakFieldInput, FieldError } from '../../../lib/forms/types';
import type { DecimalPlaces } from '../../../lib/time/format';
import { MAX_BREAKS_PER_SHIFT } from '../../../lib/time/limits';
import { normalizeTimeText } from '../../../lib/time/normalize';
import { splitMeridiem, type Meridiem, type TimeMode } from '../../../lib/time/parse';
import type { TimeFieldInput } from '../../../lib/time/timecard';

/** DOM id for a form field key such as "break:b2". */
export function fieldId(prefix: string, field: string): string {
  return `${prefix}-${field.replace(/[^a-zA-Z0-9]+/g, '-')}`;
}

function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const present = ids.filter(Boolean);
  return present.length > 0 ? present.join(' ') : undefined;
}

interface TimeFieldProps {
  id: string;
  label: string;
  value: TimeFieldInput;
  mode: TimeMode;
  onChange: (value: TimeFieldInput) => void;
  error?: string | undefined;
  /** Hide the example hint (used in the timecard, which explains entry once above the rows). */
  hideHint?: boolean;
}

/**
 * Clock-time entry: one text box plus, in 12-hour mode, an AM/PM choice.
 * Digits-only entry works ("930"), so the numeric keypad is enough on phones.
 */
export function TimeField({ id, label, value, mode, onChange, error, hideHint = false }: TimeFieldProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const setMeridiem = (meridiem: Meridiem) => {
    // A typed suffix would contradict the new choice, so drop it.
    const { body, meridiem: typed } = splitMeridiem(value.text);
    onChange({ text: typed ? body : value.text, meridiem });
  };

  return (
    <div className="field time-field">
      <label htmlFor={id}>{label}</label>
      {!hideHint && (
        <p className="hint" id={hintId}>
          {mode === '12h' ? 'For example 9:30 or 930, then AM or PM.' : 'For example 17:30 or 1730.'}
        </p>
      )}
      <div className="time-controls">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={12}
          value={value.text}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(!hideHint && hintId, error && errorId)}
          onChange={(event) => {
            const text = event.target.value;
            const typed = mode === '12h' ? splitMeridiem(text).meridiem : null;
            onChange({ text, meridiem: typed ?? value.meridiem });
          }}
          onBlur={() => {
            const tidy = normalizeTimeText(value.text, mode);
            const meridiem = tidy.meridiem ?? value.meridiem;
            if (tidy.text !== value.text || meridiem !== value.meridiem) onChange({ text: tidy.text, meridiem });
          }}
        />
        {mode === '12h' && (
          <fieldset className="segmented" data-invalid={error && !value.meridiem ? 'true' : undefined}>
            <legend className="visually-hidden">{label}: AM or PM</legend>
            {(['AM', 'PM'] as const).map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name={`${id}-meridiem`}
                  value={option}
                  checked={value.meridiem === option}
                  onChange={() => setMeridiem(option)}
                  aria-describedby={describedBy(error && errorId)}
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
      {error && (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  hint?: string;
  inputMode?: 'numeric' | 'decimal' | 'text';
  maxLength?: number;
  /** Id of an error message rendered elsewhere (for grouped fields). */
  errorId?: string | undefined;
}

export function TextField({ id, label, value, onChange, error, hint, inputMode = 'numeric', maxLength = 12, errorId }: TextFieldProps) {
  const hintId = `${id}-hint`;
  const ownErrorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      )}
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        spellCheck={false}
        maxLength={maxLength}
        value={value}
        aria-invalid={error || errorId ? true : undefined}
        aria-describedby={describedBy(hint && hintId, error && ownErrorId, errorId)}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p className="field-error" id={ownErrorId}>
          {error}
        </p>
      )}
    </div>
  );
}

let breakCounter = 0;
export function newBreak(): BreakFieldInput {
  breakCounter += 1;
  return { id: `b${breakCounter}`, text: '' };
}

interface BreakListProps {
  prefix: string;
  breaks: BreakFieldInput[];
  onChange: (breaks: BreakFieldInput[]) => void;
  errorFor: (field: string) => string | undefined;
  legend?: string;
}

/** One or more unpaid-break lengths. Blank fields count as no break. */
export function BreakList({ prefix, breaks, onChange, errorFor, legend = 'Unpaid breaks' }: BreakListProps) {
  const addButton = useRef<HTMLButtonElement>(null);
  const focusNewest = useRef(false);
  const focusAfterRemove = useRef(false);
  const newestId = breaks[breaks.length - 1]?.id;

  // Focus moves after the list has re-rendered: to the new field after Add, and after
  // Remove to the Add button, which only exists again once the list is below its limit.
  useEffect(() => {
    if (focusNewest.current && newestId) {
      focusNewest.current = false;
      document.getElementById(fieldId(prefix, `break:${newestId}`))?.focus();
    }
    if (focusAfterRemove.current) {
      focusAfterRemove.current = false;
      const target = addButton.current ?? (newestId ? document.getElementById(fieldId(prefix, `break:${newestId}`)) : null);
      target?.focus();
    }
  }, [breaks.length, newestId, prefix]);

  return (
    <fieldset>
      <legend>{legend}</legend>
      <p className="hint" id={`${prefix}-breaks-hint`}>
        Minutes, such as 30, or h:mm, such as 0:30. Enter only unpaid time; leave blank for none.
      </p>
      <div className="break-list">
        {breaks.map((item, index) => {
          const id = fieldId(prefix, `break:${item.id}`);
          const error = errorFor(`break:${item.id}`);
          return (
            <div className="field break-item" key={item.id}>
              <label htmlFor={id}>Unpaid break {breaks.length > 1 ? index + 1 : ''} (minutes)</label>
              <div className="break-item__controls">
                <input
                  id={id}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={8}
                  value={item.text}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy(`${prefix}-breaks-hint`, error && `${id}-error`)}
                  onChange={(event) =>
                    onChange(breaks.map((other) => (other.id === item.id ? { ...other, text: event.target.value } : other)))
                  }
                />
                {breaks.length > 1 && (
                  <button
                    type="button"
                    className="button button--quiet"
                    onClick={() => {
                      focusAfterRemove.current = true;
                      onChange(breaks.filter((other) => other.id !== item.id));
                    }}
                  >
                    Remove<span className="visually-hidden"> break {index + 1}</span>
                  </button>
                )}
              </div>
              {error && (
                <p className="field-error" id={`${id}-error`}>
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {breaks.length < MAX_BREAKS_PER_SHIFT && (
        <p style={{ margin: '0.75rem 0 0' }}>
          <button
            type="button"
            className="button"
            ref={addButton}
            onClick={() => {
              focusNewest.current = true;
              onChange([...breaks, newBreak()]);
            }}
          >
            Add another break
          </button>
        </p>
      )}
    </fieldset>
  );
}

export function ModeToggle({ id, mode, onChange }: { id: string; mode: TimeMode; onChange: (mode: TimeMode) => void }) {
  return (
    <fieldset>
      <legend>Time entry</legend>
      <div className="segmented">
        {(
          [
            ['12h', '12-hour (AM/PM)'],
            ['24h', '24-hour'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name={`${id}-mode`} value={value} checked={mode === value} onChange={() => onChange(value)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function PlacesToggle({ id, places, onChange }: { id: string; places: DecimalPlaces; onChange: (places: DecimalPlaces) => void }) {
  return (
    <label className="check" htmlFor={`${id}-places`}>
      <input id={`${id}-places`} type="checkbox" checked={places === 4} onChange={(event) => onChange(event.target.checked ? 4 : 2)} />
      <span>Show four decimal places</span>
    </label>
  );
}

export function ErrorSummary({
  errors,
  prefix,
  summaryRef,
  describe,
}: {
  errors: FieldError[];
  prefix: string;
  summaryRef: RefObject<HTMLDivElement | null>;
  /** Optional label in front of a message, such as the day a timecard error belongs to. */
  describe?: (error: FieldError) => string;
}) {
  if (errors.length === 0) return null;
  // Not a live region: Calculate moves focus here, which reads the heading and the list
  // once. A live region would read the whole summary again whenever it changed while
  // the person was typing a correction.
  return (
    <div
      className="error-summary"
      role="group"
      aria-labelledby={`${prefix}-errors-title`}
      aria-describedby={`${prefix}-errors-list`}
      tabIndex={-1}
      ref={summaryRef}
      data-testid="error-summary"
    >
      <h3 id={`${prefix}-errors-title`}>{errors.length === 1 ? 'Check 1 field' : `Check ${errors.length} fields`}</h3>
      <ul id={`${prefix}-errors-list`}>
        {errors.map((error) => (
          <li key={error.field}>
            <a href={`#${fieldId(prefix, error.field)}`}>
              {describe ? `${describe(error)}: ` : ''}
              {error.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Polite live regions for explicit Calculate results. Two regions take turns: each
 * Calculate fills one and empties the other, so pressing Calculate again with the same
 * result is still a change that screen readers announce.
 */
export function Announcer({ announcement }: { announcement: { text: string; count: number } }) {
  const first = announcement.count % 2 === 1;
  return (
    <>
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-testid="announcer">
        {first ? announcement.text : ''}
      </div>
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-testid="announcer">
        {first ? '' : announcement.text}
      </div>
    </>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection-based copy.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

export function CopyButton({ tool, getText, label = 'Copy result' }: { tool: ToolId; getText: () => string; label?: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (status === 'idle') return;
    const timer = window.setTimeout(() => setStatus('idle'), 4000);
    return () => window.clearTimeout(timer);
  }, [status]);
  return (
    <>
      <button
        type="button"
        className="button"
        onClick={async () => {
          const copied = await copyText(getText());
          setStatus(copied ? 'copied' : 'failed');
          if (copied) track('result_copied', { tool });
        }}
      >
        {label}
      </button>
      <span className="action-status" role="status">
        {status === 'copied' && 'Copied.'}
        {status === 'failed' && 'Could not copy. Select the result text and copy it instead.'}
      </span>
    </>
  );
}

/** Placeholder shown before the first calculation and when a result has gone stale. */
export function ResultPlaceholder({
  status,
  children,
  heading = 'h2',
}: {
  status: 'idle' | 'stale' | 'errors';
  children?: ReactNode;
  heading?: 'h2' | 'h3';
}) {
  const Heading = heading;
  if (status === 'stale') {
    return (
      <div className="result result--stale no-print" data-testid="result-stale">
        <Heading>Result</Heading>
        <p>
          The inputs changed and can no longer be calculated, so the earlier result was removed. Press the calculate button
          to see what needs fixing.
        </p>
      </div>
    );
  }
  if (status === 'errors') return null;
  return (
    <div className="result result--empty no-print" data-testid="result-empty">
      <Heading>Result</Heading>
      <p>{children ?? 'Enter your times and press Calculate.'}</p>
    </div>
  );
}

export function Steps({ steps, notes }: { steps: string[]; notes?: string[] }) {
  return (
    <>
      <h3>How this was calculated</h3>
      <ol className="steps">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {notes?.map((note) => (
        <p className="note" key={note}>
          {note}
        </p>
      ))}
    </>
  );
}
