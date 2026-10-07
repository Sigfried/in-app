/**
 * What the host tells the anchor package about its own markup (docs/PLAN.md
 * §3.2 steps 3 and 4, in the monorepo root): the attribute anchors are
 * matched against (`targetAttr`; dmvd's is `data-help-id`), and which anchors
 * prefer a popover below (`preferBelow`; dmvd's reads `data-graph-direction`).
 * Nothing in the package may assume either.
 */
import { describe, test, expect, beforeAll } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { AnchoredPopover, resolveAnchor } from '@sigfried/in-app-anchor';
import { preferBelow } from '../help/helpContext';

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

describe('preferBelow', () => {
  test('the popover asks the host about the element it anchored to', () => {
    const asked: Element[] = [];
    render(
      <>
        <div data-other="target" data-testid="el" />
        <AnchoredPopover targetAttr="data-other" showing="x" placementKey="x"
          preferBelow={el => { asked.push(el); return false; }}
          anchor={anchor} blocks={['Body']} />
      </>,
    );
    expect(asked).toContain(screen.getByTestId('el'));
  });

  test("dmvd's hint is true inside an LR canvas only", () => {
    render(
      <>
        <div data-graph-direction="RIGHT"><span data-testid="lr" /></div>
        <div data-graph-direction="DOWN"><span data-testid="tb" /></div>
      </>,
    );
    expect(preferBelow(screen.getByTestId('lr'))).toBe(true);
    expect(preferBelow(screen.getByTestId('tb'))).toBe(false);
  });
});
