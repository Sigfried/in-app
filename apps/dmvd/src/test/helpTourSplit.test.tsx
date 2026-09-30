/**
 * A tour and a help popover are two popovers since the package split
 * (docs/PLAN.md §3.1, in the monorepo root), and are never open together.
 *
 * Before the split they shared one `activeId`, so picking a Help-menu entry
 * mid-tour gave a popover with one entry's title over another position's
 * body. Now picking a help entry ENDS the tour, and starting a tour closes
 * the help popover.
 */
import { describe, test, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TourLayer, TourProvider, useTour } from '@sigfried/in-app-tour';
import { HelpProvider } from '../help/HelpProvider';
import { useHelp } from '../help/helpContext';
import HelpLayer from '../help/HelpLayer';

const MD = `
## Demo
- **TourMetadata:**

### one
- **Title:** One
- **Anchor:** shared
- **Tour:** Demo
- **Description:** First.

### two
- **Title:** Two
- **Tour:** Demo
- **Description:** Second.

## Reference

### topic
- **Title:** A help topic
- **Anchor:** shared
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

describe('one element anchored by both popovers', () => {
  // jsdom has no scrollIntoView; the popover calls it when an anchor resolves.
  beforeAll(() => { Element.prototype.scrollIntoView = () => {}; });

  /*
   * Found by review (2026-09-30): the help popover used to be cleared by an
   * effect AFTER the tour popover had tagged the shared element, and the help
   * popover's cleanup then removed the tour's tag. The tour popover never
   * re-tagged it, so it had no anchor until the next step.
   */
  test('starting a tour from an open help popover leaves the element tagged', () => {
    render(
      <TourProvider markdown={MD}>
        <HelpProvider>
          <div data-help-id="shared" data-testid="shared" />
          <Probe />
          <TourLayer />
          <HelpLayer />
        </HelpProvider>
      </TourProvider>,
    );
    click('help');
    expect(screen.getByTestId('shared').hasAttribute('data-help-anchor')).toBe(true);
    click('tour');
    expect(read('tour')).toBe('0');
    expect(screen.getByTestId('shared').hasAttribute('data-help-anchor')).toBe(true);
  });
});
