// Overlap between a row's concept set (R) and a reference set (one selected
// cset, or the union of everything selected), on expansion members (csm).
// Drawn by OverlapGlyph as two offset bars; see CsetsDataTable.

// Union key for the column that compares against everything selected.
export const UNION_KEY = '∪';

// Letters for selected csets, in selection order: A, B, …, Z, AA, AB, …
export function refLetter(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  }
  return s;
}

export function overlapStats(refSize, rowSize, shared) {
  const union = refSize + rowSize - shared;
  return {
    refSize, rowSize, shared, union,
    inRef: rowSize ? shared / rowSize : 0, // share of R that is in the ref
    ofRef: refSize ? shared / refSize : 0, // share of the ref that R covers
    jaccard: union ? shared / union : 0,
  };
}

// Pixel widths of [ref only, shared, row only] across `width`, the union's
// width. Any non-empty segment gets at least `minSeg` px so a 63-concept set
// beside a 6385-concept one still shows; the rest is scaled to fit.
export function glyphSegments({ refSize, rowSize, shared, union }, width, minSeg = 2) {
  if (!union) return [0, 0, 0];
  const px = [refSize - shared, shared, rowSize - shared].map(
    (n) => (n > 0 ? Math.max(minSeg, (n / union) * width) : 0));
  const total = px[0] + px[1] + px[2];
  return px.map((p) => (p * width) / total);
}

// refs: [{ key, members: Set<concept_id> }], last one usually the union.
// rowShared: { [codeset_id]: concept_id[] } — each cset's members that are in
//   the union (no other members can be shared with any ref).
// rowSizes: { [codeset_id]: number } — each cset's member count.
// Returns { [codeset_id]: { [ref key]: overlapStats } }.
export function computeOverlaps(refs, rowShared, rowSizes) {
  const out = {};
  for (const [codeset_id, rowSize] of Object.entries(rowSizes)) {
    const shared = rowShared[codeset_id] || [];
    out[codeset_id] = Object.fromEntries(refs.map(({ key, members }) => [
      key,
      overlapStats(members.size, rowSize, shared.filter((c) => members.has(c)).length),
    ]));
  }
  return out;
}
