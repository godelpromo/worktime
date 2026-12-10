import { useCallback, useEffect, useState } from 'react';
import type { TimeMode } from '../../../lib/time/parse';

const KEY = 'wtt.time-format';

function readStored(): TimeMode | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === '12h' || value === '24h' ? value : null;
  } catch {
    return null;
  }
}

/**
 * 12-hour or 24-hour entry. The choice is remembered on this device as a display
 * preference (no calculator inputs are stored with it). Starts as 12-hour so the
 * server-rendered form and the first client render match.
 */
export function useTimeMode(onLoaded?: (mode: TimeMode) => void): [TimeMode, (mode: TimeMode) => void] {
  const [mode, setModeState] = useState<TimeMode>('12h');

  useEffect(() => {
    const stored = readStored();
    if (stored && stored !== '12h') {
      setModeState(stored);
      onLoaded?.(stored);
    }
    // Runs once after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setMode = useCallback((next: TimeMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // The preference simply is not remembered.
    }
  }, []);

  return [mode, setMode];
}
