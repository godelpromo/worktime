/**
 * The wording of the measurement control on the Privacy page: what to tell the visitor
 * about the current state, and which action, if any, to offer.
 */
import { inConsentRegion, type VisitorSignals } from './ga4';

export interface MeasurementChoice {
  status: string;
  /** The button to show, or null when a browser signal keeps measurement off and there is nothing to choose. */
  action: { turnOff: boolean; label: string } | null;
}

export function describeChoice(signals: VisitorSignals): MeasurementChoice {
  if (signals.globalPrivacyControl === true) {
    return { status: 'Measurement is off because your browser sends the Global Privacy Control signal.', action: null };
  }
  if (inConsentRegion(signals.timeZone)) {
    return { status: 'Measurement is off for visitors in your region.', action: null };
  }
  if (signals.optedOut) {
    return { status: 'Measurement is off in this browser.', action: { turnOff: false, label: 'Turn measurement back on' } };
  }
  return { status: 'Measurement is on in this browser.', action: { turnOff: true, label: 'Turn off measurement in this browser' } };
}
