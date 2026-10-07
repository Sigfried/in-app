/**
 * The host names the attribute anchors are matched against (`targetAttr`,
 * docs/PLAN.md §3.2 step 3, in the monorepo root). dmvd uses `data-help-id`;
 * nothing in the anchor package may assume it.
 */
import { describe, test, expect, beforeAll } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { AnchoredPopover, resolveAnchor } from '@sigfried/in-app-anchor';

beforeAll(() => { Element.prototype.scrollIntoView = () => {}; });

const anchor = { kind: 'help-id', arg: 'target' } as const;

describe('targetAttr', () => {
  test('resolveAnchor matches the attribute it is given, and only that one', () => {
    render(<div data-other="target" data-testid="el" />);
    expect(resolveAnchor(anchor, 'data-other')).toBe(screen.getByTestId('el'));
    expect(resolveAnchor(anchor, 'data-help-id')).toBeNull();
  });

  test('the popover tags an element that gains the attribute after it opened', async () => {
    render(
      <>
        <div data-testid="el" />
        <AnchoredPopover targetAttr="data-other" showing="x" placementKey="x"
          anchor={anchor} blocks={['Body']} />
      </>,
    );
    const el = screen.getByTestId('el');
    expect(el.hasAttribute('data-help-anchor')).toBe(false);
    // The MutationObserver filters on `targetAttr`, so a retag is noticed.
    await act(async () => { el.setAttribute('data-other', 'target'); });
    expect(el.hasAttribute('data-help-anchor')).toBe(true);
  });
});
