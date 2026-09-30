/**
 * A tour and a help popover are two popovers since the package split
 * (docs/PLAN.md §3.1, in the monorepo root), and are never open together.
 *
 * Before the split they shared one `activeId`, so picking a Help-menu entry
 * mid-tour gave a popover with one entry's title over another position's
 * body. Now picking a help entry ENDS the tour, and starting a tour closes
 * the help popover.
 */
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TourProvider, useTour } from '@sigfried/in-app-tour';
import { HelpProvider } from '../help/HelpProvider';
import { useHelp } from '../help/helpContext';

const MD = `
## Demo
- **TourMetadata:**

### one
- **Title:** One
- **Tour:** Demo
- **Description:** First.

### two
- **Title:** Two
- **Tour:** Demo
- **Description:** Second.

## Reference

### topic
- **Title:** A help topic
- **Description:** Not a step.
`;

function Probe() {
  const { startTour, tourIndex } = useTour();
  const { showEntry, activeId } = useHelp();
  return (
    <div>
      <span data-tour>{tourIndex === null ? 'none' : String(tourIndex)}</span>
      <span data-help>{activeId ?? 'none'}</span>
      <button onClick={() => startTour('Demo')}>tour</button>
      <button onClick={() => showEntry('topic')}>help</button>
    </div>
  );
}

const read = (attr: string) => document.querySelector(`[data-${attr}]`)!.textContent;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function setup() {
  const onTourEnd = vi.fn();
  render(
    <TourProvider markdown={MD} onTourEnd={onTourEnd}>
      <HelpProvider><Probe /></HelpProvider>
    </TourProvider>,
  );
  return { onTourEnd };
}

describe('tour and help popovers are exclusive', () => {
  test('picking a help entry during a tour ends the tour', () => {
    const { onTourEnd } = setup();
    click('tour');
    expect(read('tour')).toBe('0');
    click('help');
    expect(read('tour')).toBe('none');
    expect(read('help')).toBe('topic');
    // Ended through the ordinary exit, so the host restores its canvas.
    expect(onTourEnd).toHaveBeenCalledTimes(1);
  });

  test('starting a tour closes the help popover', () => {
    setup();
    click('help');
    expect(read('help')).toBe('topic');
    click('tour');
    expect(read('tour')).toBe('0');
    expect(read('help')).toBe('none');
  });
});
