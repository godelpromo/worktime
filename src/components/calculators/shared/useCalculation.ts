import { useCallback, useEffect, useRef, useState } from 'react';
import { track, type ToolId } from '../../../lib/analytics/events';
import type { Evaluation, FieldError } from '../../../lib/forms/types';

/**
 * idle:   nothing calculated yet (or inputs changed before the first success).
 * ok:     a result is shown and matches the current inputs.
 * errors: Calculate was pressed and these fields need fixing.
 * stale:  inputs changed after a result and can no longer be calculated; the old
 *         result is removed rather than left looking current.
 */
export type CalculationStatus = 'idle' | 'ok' | 'errors' | 'stale';

interface State<T> {
  status: CalculationStatus;
  value: T | null;
  errors: FieldError[];
}

interface Options<T> {
  tool: ToolId;
  /** Changes whenever any input changes. */
  inputsKey: string;
  evaluate: () => Evaluation<T>;
  /** One sentence announced to screen readers after an explicit Calculate. */
  summarize: (value: T) => string;
}

const IDLE: State<never> = { status: 'idle', value: null, errors: [] };

/**
 * Tools that have already reported `tool_used` on this page load. Module scope, so the
 * two converters on the decimal page count as one tool and report once per visit.
 */
const reportedTools = new Set<ToolId>();

/**
 * Shared calculate/live-update behavior for every tool.
 *
 * The first result needs an explicit Calculate. After one success, valid edits update
 * the result live. Screen readers hear results and errors only after Calculate, not on
 * each keystroke.
 */
export function useCalculation<T>({ tool, inputsKey, evaluate, summarize }: Options<T>) {
  const [state, setState] = useState<State<T>>(IDLE);
  const [announcement, setAnnouncement] = useState({ text: '', count: 0 });
  const live = useRef(false);
  const mounted = useRef(false);
  const focusErrors = useRef(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const evaluateRef = useRef(evaluate);
  evaluateRef.current = evaluate;
  const summarizeRef = useRef(summarize);
  summarizeRef.current = summarize;

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setState((previous) => {
      if (previous.status === 'idle') return previous;
      const evaluation = evaluateRef.current();
      if (evaluation.ok) {
        return live.current ? { status: 'ok', value: evaluation.value, errors: [] } : IDLE;
      }
      if (previous.status === 'errors') {
        // Keep messages only for fields that are still wrong; do not add new ones mid-typing.
        const current = new Map(evaluation.errors.map((error) => [error.field, error]));
        const kept = previous.errors.flatMap((error) => {
          const match = current.get(error.field);
          return match ? [match] : [];
        });
        if (kept.length > 0) return { status: 'errors', value: null, errors: kept };
      }
      return live.current ? { status: 'stale', value: null, errors: [] } : IDLE;
    });
    setAnnouncement((previous) => (previous.text === '' ? previous : { text: '', count: previous.count }));
  }, [inputsKey]);

  useEffect(() => {
    if (focusErrors.current && state.status === 'errors') {
      focusErrors.current = false;
      errorSummaryRef.current?.focus();
    }
  }, [state]);

  const calculate = useCallback((): Evaluation<T> => {
    const evaluation = evaluateRef.current();
    if (evaluation.ok) {
      live.current = true;
      setState({ status: 'ok', value: evaluation.value, errors: [] });
      const text = summarizeRef.current(evaluation.value);
      setAnnouncement((previous) => ({ text, count: previous.count + 1 }));
      if (!reportedTools.has(tool)) {
        reportedTools.add(tool);
        track('tool_used', { tool });
      }
    } else {
      focusErrors.current = true;
      setState({ status: 'errors', value: null, errors: evaluation.errors });
      setAnnouncement((previous) => ({ text: '', count: previous.count }));
      const first = evaluation.errors[0];
      if (first) track('validation_error', { tool, category: first.category });
    }
    return evaluation;
  }, [tool]);

  const reset = useCallback(() => {
    live.current = false;
    setState(IDLE);
    setAnnouncement((previous) => ({ text: '', count: previous.count }));
  }, []);

  const errorFor = useCallback(
    (field: string): string | undefined => state.errors.find((error) => error.field === field)?.message,
    [state.errors],
  );

  return {
    status: state.status,
    value: state.value,
    errors: state.errors,
    errorFor,
    calculate,
    reset,
    errorSummaryRef,
    /** Text for the polite live regions, and a counter that changes on every explicit Calculate. */
    announcement,
  };
}
