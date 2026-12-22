import React, { useId } from 'react';
import { Tooltip } from './Tooltip';
import { fmt } from '../utils';
import { glyphSegments, UNION_KEY } from './setOverlap';

const W = 56, BAR = 6, GAP = 2, STEP = 3;
const pct = (x) => x.toLocaleString(undefined, { style: 'percent', maximumFractionDigits: 0 });
const j_fmt = (x) => x.toFixed(2).replace(/^0/, '');

// Reference set: blue "/" hatching; row set: red "\" hatching; shared: both,
// crossed, on a purple ground, so it reads as the two mixed with or without
// color vision.
const BLUE = '#2b6cb0', RED = '#c53030';
const HATCH = {
  ref: { bg: '#dbe8f6', lines: [[BLUE, 1]] },
  row: { bg: '#fbdcdc', lines: [[RED, -1]] },
  shared: { bg: '#d9c6e6', lines: [[BLUE, 1], [RED, -1]] },
};

export const refTitle = ({ key, name, size }) => key === UNION_KEY
  ? `${UNION_KEY}: all ${fmt(size)} concepts in the selection`
  : `${key}: ${name ?? ''}`;

function HatchDefs({ id }) {
  return (
    <defs>
      {Object.entries(HATCH).map(([k, { bg, lines }]) => (
        <pattern key={k} id={`${id}-${k}`} width={STEP} height={STEP}
                 patternUnits="userSpaceOnUse">
          <rect width={STEP} height={STEP} fill={bg}/>
          {lines.map(([stroke, dir]) => (
            <path key={dir} stroke={stroke} strokeWidth={0.9}
                  d={dir > 0
                    ? `M0,${STEP} L${STEP},0 M-1,1 L1,-1 M${STEP - 1},${STEP + 1} L${STEP + 1},${STEP - 1}`
                    : `M0,0 L${STEP},${STEP} M-1,${STEP - 1} L1,${STEP + 1} M${STEP - 1},-1 L${STEP + 1},1`}/>
          ))}
        </pattern>
      ))}
    </defs>
  );
}

const B = ({ children }) => <strong>{children}</strong>;

// One set's bar, as [x, width, fill kind] segments, from glyphSegments'
// [ref only, shared, row only] widths.
function barSegs(set, [refOnly, both, rowOnly]) {
  return {
    row: [[refOnly, both, 'shared'], [refOnly + both, rowOnly, 'row']],
    ref: [[0, refOnly, 'ref'], [refOnly, both, 'shared']],
    shared: [[refOnly, both, 'shared']],
  }[set];
}

function Bars({ id, y = 0, height, segs }) {
  return segs.map(([x, w, kind]) => w > 0 &&
    <rect key={`${y}-${kind}`} x={x} y={y} width={w} height={height}
          fill={`url(#${id}-${kind})`}/>);
}

// Tooltip key: one bar of the glyph, magnified, blank where the set isn't.
const SW_W = 48, SW_H = 9;
const SW_STYLE = { verticalAlign: 'middle', marginRight: '0.5em' };
function Swatch({ stats, set }) {
  const id = 'sw' + useId().replace(/[^\w-]/g, '');
  return (
    <svg width={SW_W} height={SW_H} style={SW_STYLE}>
      <HatchDefs id={id}/>
      <rect width={SW_W} height={SW_H} fill="none" stroke="#777" strokeWidth={0.5}/>
      <Bars id={id} height={SW_H} segs={barSegs(set, glyphSegments(stats, SW_W))}/>
    </svg>
  );
}
// Blank swatch, to keep labels aligned.
const NoSwatch = () =>
  <span style={{ ...SW_STYLE, display: 'inline-block', width: SW_W }}/>;

const isIdentical = ({ shared, refSize, rowSize }) =>
  shared > 0 && shared === refSize && shared === rowSize;

function tipRows(stats, refKey, rowKey) {
  const k = <B>{refKey}</B>;
  const jaccard = [<><NoSwatch/>Jaccard</>, j_fmt(stats.jaccard)];
  const { shared, refSize, rowSize } = stats;
  if (rowKey === refKey) {
    return [[<><Swatch stats={stats} set="shared"/>This set {k}</>, fmt(rowSize)], jaccard];
  }
  const sets = [
    [<><Swatch stats={stats} set="row"/>This set{rowKey && <> (<B>{rowKey}</B>)</>}</>, fmt(rowSize)],
    [<><Swatch stats={stats} set="ref"/>{k}</>, fmt(refSize)],
  ];
  if (isIdentical(stats)) {
    return [...sets, [<><NoSwatch/>Same concepts as {k}</>, ''], jaccard];
  }
  return [
    ...sets,
    [<><Swatch stats={stats} set="shared"/>Shared</>, fmt(shared)],
    [<><NoSwatch/>This in {k}</>, pct(stats.inRef)],
    [<><NoSwatch/>{k} in this</>, pct(stats.ofRef)],
    jaccard,
  ];
}

// One-dimensional Venn diagram: the row's set on top, the reference set
// below, overlapping by their shared members. Full width is their union, so
// the overlap's share of the width is the Jaccard index. Identical sets fuse
// into one full-height bar, so they don't look like near-identical ones; on
// the diagonal (a set against itself) the fused bar is faded.
export function OverlapGlyph({ stats, refInfo, rowKey, tourId }) {
  // useId's colons/guillemets aren't safe inside url(#…)
  const id = 'ov' + useId().replace(/[^\w-]/g, '');
  if (!stats) return null;
  const segs = glyphSegments(stats, W);
  const tip = (
    // max-content: near the right edge of a phone the tooltip would otherwise
    // shrink until labels wrap and stop lining up with their numbers
    <div style={{ display: 'grid', gridTemplateColumns: 'auto max-content', columnGap: '1.5em',
                  width: 'max-content', maxWidth: 'calc(100vw - 40px)', whiteSpace: 'nowrap' }}>
      {tipRows(stats, refInfo.key, rowKey).map(([label, val], i) => (
        <React.Fragment key={i}>
          <span>{label}</span>
          <span style={{ textAlign: 'right' }}>{val}</span>
        </React.Fragment>
      ))}
    </div>
  );
  return (
    <Tooltip content={tip}>
      <svg width={W} height={2 * BAR + GAP} style={{ display: 'block' }} data-tour-id={tourId}>
        <HatchDefs id={id}/>
        {isIdentical(stats)
          ? <rect width={W} height={2 * BAR + GAP} fill={`url(#${id}-shared)`}
                  opacity={rowKey === refInfo.key ? 0.3 : 1}/>
          : <>
              <Bars id={id} height={BAR} segs={barSegs('row', segs)}/>
              <Bars id={id} y={BAR + GAP} height={BAR} segs={barSegs('ref', segs)}/>
            </>}
      </svg>
    </Tooltip>
  );
}
