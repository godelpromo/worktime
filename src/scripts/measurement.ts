/**
 * Loaded on every page. Does nothing unless this build has a Google Analytics property
 * configured (production only), and then only for visitors whose signals allow it.
 */
import { currentAnalytics } from '../config/currentAnalytics';
import { startMeasurement, watchOptOut } from '../lib/analytics/ga4';

if (currentAnalytics.measurementId) {
  try {
    if (startMeasurement({ measurementId: currentAnalytics.measurementId })) {
      watchOptOut(window, document, currentAnalytics.measurementId);
    }
  } catch {
    // Measurement is optional; a failure here must not affect the page.
  }
}
