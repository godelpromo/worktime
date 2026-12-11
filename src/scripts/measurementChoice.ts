/** The "turn measurement off / back on" control on the Privacy page. */
import { currentAnalytics } from '../config/currentAnalytics';
import { describeChoice } from '../lib/analytics/choice';
import { clearMeasurementCookies, disableProperty, visitorSignals, writeOptOut } from '../lib/analytics/ga4';

const container = document.querySelector<HTMLElement>('[data-measurement-choice]');
const status = container?.querySelector<HTMLElement>('[data-measurement-status]');
const button = container?.querySelector<HTMLButtonElement>('[data-measurement-toggle]');
const measurementId = currentAnalytics.measurementId;

if (container && status && button && measurementId) {
  let turnOff = true;

  const render = (note = '') => {
    const choice = describeChoice(visitorSignals(window));
    status.textContent = note || choice.status;
    button.hidden = choice.action === null;
    if (choice.action) {
      button.textContent = choice.action.label;
      turnOff = choice.action.turnOff;
    }
  };

  button.addEventListener('click', () => {
    const saved = writeOptOut(window, turnOff);
    if (turnOff) {
      // Stop the tag that is already on this page, and remove its cookies.
      disableProperty(window, measurementId);
      clearMeasurementCookies(window, document);
    }
    render(saved ? '' : 'Measurement is off on this page only, because this browser blocks site storage and your choice could not be saved. ' +
            'To keep it off on every page, use the Global Privacy Control setting of your browser or the Google Analytics opt-out add-on.');
  });

  render();
  container.hidden = false;
}
