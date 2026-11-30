import React from 'react';
import { Tooltip } from './Tooltip';
import { fmt } from '../utils';
import { glyphSegments, UNION_KEY } from './setOverlap';

const W = 56, BAR = 5, GAP = 2;
const pct = (x) => x.toLocaleString(undefined, { style: 'percent', maximumFractionDigits: 0 });
const COLORS = { ref: '#9ecae1', shared: '#6a51a3', row: '#fdae6b' };

export const refTitle = ({ key, name, size }) => key === UNION_KEY
  ? `${UNION_KEY}: all ${fmt(size)} concepts in the selection`
  : `${key}: ${name ?? ''}`;

// One-dimensional Venn diagram: the reference set's bar on top, the row's
// below, overlapping by their shared members. Full width is their union, so
// the overlap's share of the width is the Jaccard index.
export function OverlapGlyph({ stats, refInfo }) {
  if (!stats) return null;
  const [refOnly, both, rowOnly] = glyphSegments(stats, W);
  const { key } = refInfo;
  const tip = (
    <div>
      <strong>{refTitle(refInfo)}</strong>
      <div>
        This set {fmt(stats.rowSize)}, {key} {fmt(stats.refSize)},
        shared {fmt(stats.shared)} concepts
      </div>
      <div>{pct(stats.inRef)} of this set is in {key}</div>
      <div>{pct(stats.ofRef)} of {key} is in this set</div>
      <div>Jaccard {stats.jaccard.toFixed(2)}</div>
    </div>
  );
  const bar = (y, segs) => segs.map(([x, w, fill]) => w > 0 &&
    <rect key={`${y}-${x}`} x={x} y={y} width={w} height={BAR} fill={fill}/>);
  return (
    <Tooltip content={tip}>
      <svg width={W} height={2 * BAR + GAP} style={{ display: 'block' }}>
        {bar(0, [[0, refOnly, COLORS.ref], [refOnly, both, COLORS.shared]])}
        {bar(BAR + GAP, [[refOnly, both, COLORS.shared], [refOnly + both, rowOnly, COLORS.row]])}
      </svg>
    </Tooltip>
  );
}
