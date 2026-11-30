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

// Key for the tooltip: a patch of the fill used for `kind` in the glyph.
const SW_STYLE = { width: 14, height: 10, verticalAlign: 'middle', marginRight: '0.4em' };
// Blank Swatch, to keep labels aligned.
const NoSwatch = () => <span style={{ ...SW_STYLE, display: 'inline-block' }}/>;

function Swatch({ kind }) {
  const id = 'sw' + useId().replace(/[^\w-]/g, '');
  return (
    <svg width={14} height={10} style={SW_STYLE}>
      <HatchDefs id={id}/>
      <rect width={14} height={10} fill={`url(#${id}-${kind})`}/>
    </svg>
  );
}

// One-dimensional Venn diagram: the reference set's bar on top, the row's
// below, overlapping by their shared members. Full width is their union, so
// the overlap's share of the width is the Jaccard index.
export function OverlapGlyph({ stats, refInfo, rowKey }) {
  // useId's colons/guillemets aren't safe inside url(#…)
  const id = 'ov' + useId().replace(/[^\w-]/g, '');
  if (!stats) return null;
  const [refOnly, both, rowOnly] = glyphSegments(stats, W);
  const k = <B>{refInfo.key}</B>;
  const rows = [
    [<><Swatch kind="row"/>This set{rowKey && <> (<B>{rowKey}</B>)</>}</>, fmt(stats.rowSize)],
    [<><Swatch kind="ref"/>{k}</>, fmt(stats.refSize)],
    [<><Swatch kind="shared"/>Shared</>, fmt(stats.shared)],
    [<><NoSwatch/>This in {k}</>, pct(stats.inRef)],
    [<><NoSwatch/>{k} in this</>, pct(stats.ofRef)],
    [<><NoSwatch/>Jaccard</>, j_fmt(stats.jaccard)],
  ];
  const tip = (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', columnGap: '1.5em' }}>
      {rows.map(([label, val], i) => (
        <React.Fragment key={i}>
          <span>{label}</span>
          <span style={{ textAlign: 'right' }}>{val}</span>
        </React.Fragment>
      ))}
    </div>
  );
  const bar = (y, segs) => segs.map(([x, w, kind]) => w > 0 &&
    <rect key={`${y}-${kind}`} x={x} y={y} width={w} height={BAR}
          fill={`url(#${id}-${kind})`}/>);
  return (
    <Tooltip content={tip}>
      <svg width={W} height={2 * BAR + GAP} style={{ display: 'block' }}>
        <HatchDefs id={id}/>
        {bar(0, [[0, refOnly, 'ref'], [refOnly, both, 'shared']])}
        {bar(BAR + GAP, [[refOnly, both, 'shared'], [refOnly + both, rowOnly, 'row']])}
      </svg>
    </Tooltip>
  );
}
