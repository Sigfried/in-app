/**
 * `data-step-address`, which tests and e2e navigate by: the bare entry id at a
 * step's opening position (and at a step with no beats), `id~N` on beat N.
 */
import { describe, test, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TourLayer, TourProvider, useTour } from '@sigfried/in-app-tour';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
  Object.assign(HTMLElement.prototype, { showPopover() {}, hidePopover() {} });
});

const MD = `
## Demo
- **TourMetadata:**

### plain
- **Tour:** Demo
- **Description:** No beats.

### beaty
- **Tour:** Demo
- **Description:** Opening.
- **Beats:**
  1. one
     - Description: First beat.
`;

function Probe() {
  const { startTour, nextStep } = useTour();
  return (
    <>
      <button onClick={() => startTour('Demo')}>start</button>
      <button onClick={nextStep}>forward</button>
    </>
  );
}

const address = () => document.querySelector('[data-step-address]')?.getAttribute('data-step-address');

describe('data-step-address', () => {
  test('bare id on a step with no beats and on an opening; ~N on a beat', () => {
    render(
      <TourProvider targetAttr="data-help-id" markdown={MD}>
        <Probe />
        <TourLayer />
      </TourProvider>,
    );
    fireEvent.click(screen.getByText('start'));
    expect(address()).toBe('plain');
    fireEvent.click(screen.getByText('forward'));
    expect(address()).toBe('beaty');
    fireEvent.click(screen.getByText('forward'));
    expect(address()).toBe('beaty~1');
  });
});
