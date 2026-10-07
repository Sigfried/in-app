/**
 * A tour and a help popover are never open together (docs/PLAN.md §3.2, in
 * the monorepo root). Neither package hands off to the other; dmvd enforces
 * it by disabling its entry points: the `Guided tours` button while a help
 * popover is open, the Help menu's help entries while a tour runs.
 */
import { describe, test, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TourProvider, useTour } from '@sigfried/in-app-tour';
import { HelpProvider } from '../help/HelpProvider';
import { useHelp } from '../help/helpContext';
import HelpMenu from '../explore/HelpMenu';
import TourChooser from '../explore/TourChooser';

const MD = `
## Demo
- **TourMetadata:**

### one
- **Title:** One
- **Tour:** Demo
- **Description:** First.

## Reference

### node-dismiss
- **Title:** Closing a box
- **Description:** Not a step.
`;

/** Opens either popover through the providers, bypassing the app's gates. */
function Probe() {
  const { startTour } = useTour();
  const { showEntry, dismissEntry } = useHelp();
  return (
    <div>
      <button onClick={() => startTour('Demo')}>probe tour</button>
      <button onClick={() => showEntry('node-dismiss')}>probe help</button>
      <button onClick={dismissEntry}>probe close help</button>
    </div>
  );
}

const noop = () => {};

function setup() {
  render(
    <TourProvider targetAttr="data-help-id" markdown={MD}>
      <HelpProvider>
        <Probe />
        <TourChooser />
        <HelpMenu
          onOpenLegend={noop} onOpenCases={noop} onClosePanels={noop}
          anyPanelOpen={false} legendOpen={false} casesOpen={false}
        />
      </HelpProvider>
    </TourProvider>,
  );
}

const button = (name: RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('dmvd keeps help and tour apart by disabling entry points', () => {
  test('the Guided tours button is off while a help popover is open', () => {
    setup();
    expect(button(/guided tours/i).disabled).toBe(false);
    fireEvent.click(button(/probe help/i));
    expect(button(/guided tours/i).disabled).toBe(true);
    // Hover does not open the list either.
    fireEvent.mouseEnter(button(/guided tours/i));
    expect(screen.queryByRole('dialog', { name: /guided tours/i })).toBeNull();
  });

  test('? does not open the Overview while a help popover is open', () => {
    setup();
    fireEvent.click(button(/probe help/i));
    fireEvent.keyDown(document, { key: '?' });
    expect(document.querySelector('.help-map')).toBeNull();
    // Control: with help closed, the same key opens it.
    fireEvent.click(button(/probe close help/i));
    fireEvent.keyDown(document, { key: '?' });
    expect(document.querySelector('.help-map')).not.toBeNull();
  });

  test('the Help menu offers no help entries during a tour', () => {
    setup();
    fireEvent.click(button(/probe tour/i));
    fireEvent.click(button(/^help/i));
    expect(button(/closing a box/i).disabled).toBe(true);
    // The rest of the menu opens no help popover, and stays usable.
    expect(button(/ownership legend/i).disabled).toBe(false);
  });
});
