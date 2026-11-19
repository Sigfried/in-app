// misnamed file (was misnamed when it was editCset.js also) because
//  it includes a bunch of stuff used for cell contents when not editing
//  new cset also

import BlockIcon from "@mui/icons-material/Block";
import {Add, AddCircle, Info, RemoveCircleOutline} from "@mui/icons-material";
import {iconStyle} from './dataTableUtils';
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
// import Paper from "@mui/material/Paper";
// import TextareaAutosize from "@mui/base/TextareaAutosize";
// import CardContent from '@mui/material/CardContent';
import {get, set, isEmpty, sortBy, mapValues} from "lodash"; // set, map, omit, pick, uniq, reduce, cloneDeepWith, isEqual, uniqWith, groupBy,
import IconButton from "@mui/material/IconButton";
import {Tooltip} from "./Tooltip";
import {NEW_CSET_ID, newCsetAtlasJson} from '../state/AppState';
import Button from "@mui/material/Button";
import React from "react";
import {CHECKMARK} from '../utils';

export function expandCset({ newCset, graphContainer, }) {
  let expansion = {...newCset.definitions};
  for (let def of Object.values(newCset.definitions || {}).filter(d => !d.isExcluded)) {
    expansion[def.concept_id] = {
      ...def,
      csm: true
    };
    if (def.includeMapped) {
      console.warn("don't know how to handle includeMapped in expansion yet");
    }
    def.csm = true;
    expansion[def.concept_id] = def;

    if (def.includeDescendants) {
      let descendants = graphContainer.getDescendants(def.concept_id);
      for (const descendantId of descendants) {
        if (!expansion[descendantId]) {
          expansion[descendantId] = {
            codeset_id: NEW_CSET_ID,
            concept_id: parseInt(descendantId),
            item: false,  // Not an original item
            csm: true,
            descendantOf: def.concept_id,
          };
        }
      }
    }
  }
  for (let def of Object.values(expansion).filter(d => d.isExcluded)) {
    def.csm = false;
    if (def.includeDescendants) {
      let descendants = graphContainer.getDescendants(def.concept_id);
      for (const descendantId of descendants) {
        if (expansion[descendantId]) {
          expansion[descendantId].csm = false;
          expansion[descendantId].descendantOf = def.concept_id;
        }
      }
    }
  }
  for (let def of Object.values(expansion).filter(d => d.concept_id === d.descendantOf)) {
    delete def.descendantOf;
  }
  return expansion;
}

/* What the definitions say about the recorded expansions, for cell styling:
 *  - excludedBy: per set, the concepts under an excluded definition concept
 *    with D, as {codeset_id: {concept_id: excluding concept_id}}. Inclusions
 *    are applied before exclusions (circe-be's conceptSetExclude.sql), so
 *    these can't be put back by adding them as definition concepts.
 *  - unexpanded: codeset_ids with no expansion at all (mostly drafts).
 * Only definition concepts are checked against the recorded expansion (see
 * `mismatch` in cellInfo): checking descendants would need the hierarchy the
 * expansion was made with, which isn't ours. */
export function expansionChecks(csmi, graphContainer) {
  const excludedBy = mapValues(csmi, defs => {
    const excluded = {};
    Object.values(defs)
      .filter(d => d.item && d.isExcluded && d.includeDescendants &&
          graphContainer.graph.hasNode(d.concept_id))
      .forEach(def => {
        for (const id of graphContainer.getDescendants(def.concept_id)) {
          excluded[id] = def.concept_id;
        }
      });
    return excluded;
  });
  const unexpanded = Object.keys(csmi)
    .filter(codeset_id => !Object.values(csmi[codeset_id]).some(d => d.csm))
    .map(Number);
  return { excludedBy, unexpanded };
}

const FLAGS = {
  // includeMapped: {component: TranslateIcon, sz:12, tt: 'Include Mapped'},
  // includeDescendants: {component: TreeIcon, sz:12, tt: 'Include descendants'},
  // isExcluded: {component: BlockIcon, sz:12, tt: 'Exclude'},
  includeDescendants: { symbol: "D", tt: "Include descendants" },
  // includeMapped (M) isn't shown or editable: expandCset can't apply it. The Legend explains.
  isExcluded: { symbol: "X", tt: "Exclude" },
};
export function textCellForItem(item, includeFlags = false, surroundInParens = false) {
  // for use in csv download
  //    and now also in showInfoAbout panel
  let textPieces = [];
  let flags = [];
  let text = '';
  if (item.item) {
    text = 'In definition';
    textPieces.push('In definition')
    if (!isEmpty(item.item_flags)) {
      text += `: ${item.item_flags}`; // for csv
      // textPieces.push(': ');
      // textPieces.push(item.item_flags);
    }
  }
  if (item.csm) {
    text += (text.length ? '; ' : '');
    text += 'In expansion';
    textPieces.push('In expansion');
    // textPieces.push("\u2713");
  }
  let ret;
  if (includeFlags) {
    for (let flag in FLAGS) {
      if (item[flag]) {
        textPieces.push(FLAGS[flag].symbol);
      }
    }
    ret = textPieces.join(', ');
  } else {
    ret = text;
  }
  if (surroundInParens && ret.length) {
    ret = '(' + ret + ')';
  }
  return ret
}
const ICONS = {
  block: {
    symbol: (
      <BlockIcon
        sx={{
          width: "12px",
          height: "12px",
          margin: 0,
          padding: 0,
          fontWeight: "bolder",
        }}
      />
    ),
    tt: "Cancel / Remove",
  },
  ...FLAGS,
};
function OptionIcon(props) {
  const {
    item,
    flag,
    editing,
    cset_col: { codeset_id },
    row: { concept_id },
    onClick,
  } = props;
  const icon = ICONS[flag];
  if (flag == "block") {
    return <Tooltip label={icon.tt}>{icon.symbol}</Tooltip>;
  }
  const on = item[flag];
  // const icon = FLAGS[flag];
  // const OptIcon = icon.component;
  return (
    <Tooltip label={icon.tt + " =" + (on ? "True" : "False")}>
      <IconButton
        onClick={onClick}
        size="9px"
        // color={on ? 'primary' : 'secondary'}
        sx={{
          // width:icon.sz+'px', height:icon.sz+'px',
          cursor: editing ? "pointer" : "default",
          fontWeight: on ? "bolder" : "regular",
          fontSize: ".7rem",
          margin: 0,
          padding: 0,
          opacity: on ? 1 : 0.6,
          // backgroundColor: on ? 'lightblue' : '',
          // border: on ? '1px solid white' : '',
          // border: '2px solid white',
        }}
      >
        {icon.symbol}
      </IconButton>
    </Tooltip>
  );
}
function cellInfo(props) {
  if ("fakeItem" in props) {
    const { editing, fakeItem, excluded, mismatch, listedOnly } = props;
    return { editing, item: fakeItem, excluded, mismatch, listedOnly };
  }
  const {
    cset_col: { codeset_id },
    row: { concept_id },
    newCset,
    csmi,
    checks: { excludedBy, unexpanded } = {},
  } = props;
  const item = get(csmi, [codeset_id, concept_id]);
  const editing = codeset_id === get(newCset, ['codeset_id']);
  const underExcluded = !!get(excludedBy, [codeset_id, concept_id]);
  // not in the definition or expansion, because an excluded concept's D removed it
  const excluded = underExcluded && !item?.item && !item?.csm;
  // a definition concept whose recorded expansion status contradicts its flags
  const ruledOut = item?.isExcluded || underExcluded;
  const notExpanded = !!unexpanded?.includes(codeset_id);
  const mismatch = !!item?.item && !notExpanded &&
      (ruledOut ? !!item.csm : !item.csm);
  // in a set never expanded, a definition concept nothing excludes: orange, no ✓
  const listedOnly = !!item?.item && notExpanded && !ruledOut;

  return { editing, item, excluded, mismatch, listedOnly, codeset_id, concept_id };
}
export const defaultCellStyle = {
  // https://stackoverflow.com/questions/19461521/how-to-center-an-element-horizontally-and-vertically
  padding: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
export function cellStyle(props) {
  const { editing, item, excluded, mismatch, listedOnly } = cellInfo(props);
  return _cellStyle(item, editing, excluded, mismatch, listedOnly);
}
// lighter than plum (definition only): removed by an excluded concept with D
const EXCLUDED_DESCENDANT_COLOR = "#f3dff3";
const MISMATCH_COLOR = "#fff176";
function _cellStyle(item, editing, excluded, mismatch, listedOnly) {
  let style = { ...defaultCellStyle };
  if (listedOnly) {
    style.backgroundColor = "orange";
    return style;
  }
  if (mismatch) {
    style.backgroundColor = MISMATCH_COLOR;
    return style;
  }
  if (excluded) {
    style.backgroundColor = EXCLUDED_DESCENDANT_COLOR;
    return style;
  }
  if (!item) {
    return style; // no styling
  }
  if (item.csm && item.item) {
    style.backgroundColor = "orange";
  } else if (item.csm) {
    style.backgroundColor = "lightgray";
  } else if (item.item) {
    style.backgroundColor = "plum";
  }
  return style;
}

/*
function iconset(subset) {
  let icons = ICONS;
  if (subset) {
    icons = pick(icons, subset);
  }
  return Object.entries(icons).map(([k,v]) => {
    return <OptionIcon key={k} {...fakeOptProps([], [k])} />;
    // return <OptionIcon {...props} {...{item, flag, editing}} key={flag} />
    return  <IconButton size='9px' key={k}
                        sx={{ alignItems: 'stretch', fontSize: '.7rem',
                          margin: '0px 2px 2px 2px', padding: '0px', }} >
      {v.symbol}
    </IconButton>
  });
}
 */
function fakeOptProps(itemProps = [], flag) {
  // so that we can use real (excessively complicated) logic to show different
  //  kinds of items in the Legend
  let item = { fakeItem: true };
  itemProps.forEach((f) => (item[f] = true));
  let props = { item, cset_col: {}, row: {}, flag };
  return props;
}
const FLAG_ABBREV = {
  D: "includeDescendants",
  M: "includeMapped",
  X: "isExcluded",
  c: "csm",
  i: "item",
};
function flagAbbrev(letter) {
  return FLAG_ABBREV[letter];
}
function fakeCell(props) {
  let { editing, flags = "DX", excluded = false, mismatch = false, listedOnly = false } = props;
  let item = { fakeItem: true, };
  flags.split("").forEach((f) => {
    item[flagAbbrev(f)] = true;
  });
  if (!(item.csm || item.item)) {
    item = null;
  }

  const style = _cellStyle(item, editing, excluded, mismatch, listedOnly);
  let cellProps = {
    csmi: {},
    editing,
    excluded,
    mismatch,
    listedOnly,
    fakeItem: item,
    cset_col: {},
    row: {},
  };
  // return <CellContents {...cellProps} />;
  let content = cellContents({ ...cellProps });
  return (
    <Box
      sx={{
        width: "100px",
        height: "100%",
        border: "1px solid gray",
        ...style,
      }}
    >
      {content}
    </Box>
  );
}
// Legend samples for things outside the concept set columns
const legendGlyph = (glyph) => (
  <Box sx={{display: "flex", alignItems: "center", justifyContent: "center", height: "100%", gap: "6px"}}>
    {glyph}
  </Box>
);
const collapseIconStyle = {fontSize: "1rem"};

export function Legend({editing=false}) {
  const sections = [
    {
      intro: <>
        The rules governing concept set definition and expansion come from OHDSI's ATLAS concept
        set manager. Each set is a collection of definition rows, each consisting of an OMOP concept_id
        and any combination of the true/false flags described below. You can copy sets from here into ATLAS.
      </>,
      items: [],
    },
    {
      title: "Reading a concept set cell",
      intro: <>
        Each concept set has a column on the right. A concept's <b>definition</b> is the list
        of concepts its author chose, each with flags; its <b>expansion</b> is
        the full list of concepts the definition produces. A {CHECKMARK} means
        the concept is in the expansion; the color says whether it is also in
        the definition.
      </>,
      items: [
        { sample: fakeCell({flags: "ci"}),
          label: <><b>In the definition and the expansion.</b> The author listed this concept.</> },
        { sample: fakeCell({flags: "i", listedOnly: true}),
          label: <><b>In the definition, set not expanded.</b> Sets marked <i>not expanded</i> under their name (mostly drafts) have no expansion to check against.</> },
        { sample: fakeCell({flags: "c"}),
          label: <><b>In the expansion only.</b> The author didn't list it; a definition concept's flags brought it in, usually as a descendant.</> },
        { sample: fakeCell({flags: "i"}),
          label: <><b>In the definition but not the expansion.</b> Excluded (X, below), or under an excluded concept with D.</> },
        { sample: fakeCell({flags: "iD", mismatch: true}),
          label: <><b>Expansion contradicts the definition.</b> A definition concept missing from the set's recorded expansion though nothing excludes it, or present though excluded. Many sets were imported (VSAC) or expanded with older vocabularies, under rules that differ from these.</> },
        { sample: fakeCell({flags: "", excluded: true}),
          label: <><b>Excluded from the expansion</b> by an excluded concept above it with D. Adding it to the definition wouldn't bring it back.</> },
        { sample: fakeCell({flags: ""}),
          label: <><b>Not in the set.</b> Neither listed nor produced.</> },
      ],
    },
    {
      title: "Definition flags",
      intro: <>
        Flags appear after the {CHECKMARK} on definition concepts, and only when
        they are on. Hover over one for its name.
      </>,
      items: [
        { sample: fakeCell({flags: "ciD"}),
          label: <><b>D, include descendants.</b> The expansion also gets every concept below this one in the hierarchy.</> },
        { sample: fakeCell({flags: "iX"}),
          label: <><b>X, exclude.</b> Removes this concept from the expansion. With D, its descendants are removed too.</> },
      ],
      note: <>
        ATLAS has a third flag, <b>include mapped</b>: the expansion also gets concepts that map
        to this one, usually non-standard source codes. VS-Hub doesn't show it or apply it to
        sets you draft here, though expansions of existing sets include those concepts. Few
        phenotype concept sets use it, and it won't change results for OMOP studies based on standard
        concepts.
      </>,
    },
    editing && {
      title: "Editing a new concept set",
      intro: <>Clicking CREATE NEW CONCEPT SET creates an empty definition column.
               While editing, the NEW CONCEPT SET button shows the definition (assuming any concepts
               have been added) and allows you to copy in the definitions of other concepts sets currently shown.
             </>,
      items: [
        { inert: true, sample: fakeCell({editing: true, flags: ""}),
          label: <><b>+</b> adds the concept to the definition.</> },
        { inert: true, sample: fakeCell({editing: true, flags: "c"}),
          label: <>Already in the expansion; <b>+</b> adds it to the definition too.</> },
        { inert: true, sample: fakeCell({editing: true, flags: "ciD"}),
          label: <><BlockIcon sx={{width: 12, height: 12}}/> removes the concept from the definition.
            Click <b>D</b> or <b>X</b> to turn a flag on or off: dark is on, faded is off.</> },
      ],
    },
    {
      title: "Elsewhere in the table",
      items: [
        { sample: legendGlyph(<><RemoveCircleOutline sx={collapseIconStyle}/><AddCircle sx={collapseIconStyle}/></>),
          label: <><b>Collapse or expand</b> a concept's children.</> },
        { sample: legendGlyph(<span style={{opacity: .4}}>Concept</span>),
          label: <><b>Faded row:</b> a concept that already appeared above under another parent.
                   These only appear if you unhide "All but first occurrence" in the STATS AND OPTIONS dialog.</> },
        { sample: legendGlyph(<Info sx={iconStyle}/>),
          label: <>On a column header: hover for what the column shows.</> },
        { sample: legendGlyph(<><img height={14} src="atlas.ico" alt="ATLAS"/><img height={14} src="athena.ico" alt="Athena"/></>),
          label: <>Open the concept in ATLAS or Athena.</> },
        { sample: null,
          label: <>Click a concept's row for its details, including every place it appears in the table.</> },
      ],
    },
  ].filter(Boolean);
  return (
    <Box sx={{maxWidth: 560}}>
      {sections.map(({title, intro, items, note}) => (
        <Box key={title} sx={{marginBottom: "10px"}}>
          <Box sx={{fontWeight: "bolder", margin: "4px"}}>{title}</Box>
          {intro && <Box sx={{margin: "4px 4px 6px", fontSize: ".9em"}}>{intro}</Box>}
          {items.map((item, i) => <LegendItem key={i} {...item} />)}
          {note && <Box sx={{margin: "6px 4px 4px", fontSize: ".8em", fontStyle: "italic"}}>{note}</Box>}
        </Box>
      ))}
    </Box>
  );
}
function LegendItem({ label, sample, inert = false }) {
  return (
    <Box sx={{ display: "flex", alignItems: "stretch", gap: "8px", margin: "4px" }}>
      {/* editing samples are pictures, not controls: a click would dispatch to no cset */}
      <Box inert={inert} sx={{ flex: "0 0 100px", minHeight: "1.6rem" }}>
        {sample}
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", fontSize: ".9em" }}>
        <span>{label}</span>
      </Box>
    </Box>
  );
}
export function cellContents(props) {
  /*
      Populates cell with appropriate icons.
      If not editing, show (nothing is clickable):
        - Blank if concept is neither an item nor a member
        - Checkmark if item is member but not item
        - Flags that are true if it is an item
      If editing, show (everything is clickable):
        - Add icon if concept is neither an item nor a member
        - Add icon with lightgray background if member but not item (see cellStyle)
        - Three icons if item is existing concept_set_version_item with no staged edits:
          - Remove (to remove it as an item from the codeset)
          - Two flags (D, X), bold if true, light if not; clicking toggles
        - Three icons if staged for add or update:
          - Cancel (to unstage edits)
          - Two flags (D, X), bold if true, light if not; clicking toggles
        - If staged for deletion:
          - Just the word 'Deleted', clicking cancels deletion
   */
  const { newCset, newCsetDispatch, } = props;
  const { item, editing, excluded, codeset_id, concept_id } = cellInfo(props);
  let removeIcon, clickAction, contents;
  let flags = Object.keys(FLAGS);
  if (excluded) {
    // nothing to add: an excluded concept's D wins over any inclusion
    contents = "";
  } else if (!editing) {
    if (item && item.item) {
      flags = Object.keys(FLAGS).filter((key) => item[key]);
      contents = flags.map((flag) => {
        return (
          <OptionIcon {...props} {...{ item, flag, editing }} key={flag} />
        );
      });
    } else if (item && item.csm) {
      // contents = CHECKMARK;
      //  adding checkmark later now
    } else if (item) {
      throw new Error("Impossible: item has neither csm nor item set to true");
    } else {
      contents = "";
    }
  } else {
    // editing
    if (!item || !item.item) {
      contents = (
        <Add
          style={{ cursor: "pointer" }}
          onClick={(evt) => {
            let definition = {
              codeset_id,
              concept_id,
              csm: true,
              item: true,
            };
            Object.keys(FLAGS).forEach((flag) => {
              definition[flag] = false;
            });
            newCsetDispatch({type: 'addDefinition', definition});
          }}
        />
      );
    } else {
      clickAction = "Remove";
      removeIcon = (
          <Tooltip label={clickAction}>
            <BlockIcon
                onClick={(evt) => newCsetDispatch({type: 'deleteDefinition', concept_id: item.concept_id})}
                sx={{
                  width: "12px",
                  height: "12px",
                  marginBottom: "1px",
                  padding: 0,
                }}
            />
          </Tooltip>
      );
      const flagButtons = flags.map((flag) => (
            <OptionIcon {...props} {...{ item, flag, editing }} key={flag}
              onClick={(evt) => {
                console.log("clicking flag");
                newCsetDispatch({type: 'toggleFlag', concept_id: item.concept_id, flag})
              }}
            />));
      contents = <span>{removeIcon}{flagButtons}</span>;
    }
  }
  if (item?.csm) {
    contents = <span>{CHECKMARK}{contents}</span>;
  }
  let cellStuff = (
    <div style={{display: "flex", alignItems: "center", gap: "4px", marginTop: "1px"}} >
      {contents}
    </div>
  );
  return cellStuff;
}

export function copyConceptsFromWidget(cset, selected_csets, csmi, newCsetDispatch) {
  console.log({cset, selected_csets, csmi});
  selected_csets = [...selected_csets];
  selected_csets.pop();
  function addDefinitions(selcset) {
    const definitions = csmi[selcset.codeset_id];
    let newDefs = {};
    Object.entries(definitions).forEach(([concept_id, def]) => {
      if (!def.item) {
        return;
      }
      let newDef = {...def};
      newDef.codeset_id = cset.codeset_id;
      newDefs[concept_id] = newDef;
    });
    newCsetDispatch({type: 'addDefinitions', definitions: newDefs})
  }
  return (
      <div>
        <Typography variant="body2" color="text.secondary" sx={{ overflow: "clip" }} >
          <strong>Copy definition items from: </strong>
          {selected_csets.map((selcset,i) => {
            return (
                <Button key={i} variant="outlined" onClick={() => addDefinitions(selcset)}>
                  {selcset.concept_set_name}{' '}
                </Button>);
          })}
        </Typography>
      </div>
  );
}
export function newCsetAtlasWidget(newCset, conceptLookup) {
  const atlasJson = newCsetAtlasJson(newCset, conceptLookup);
  if (!atlasJson) {
    return null;
  }
  return <>
    <Button
        onClick={() => {
          navigator.clipboard.writeText(atlasJson);
        }}
    >
      Copy ATLAS JSON to clipboard
    </Button><br/>
    <textarea style={{width: 500, height:300, }} value={atlasJson} readOnly/>
  </>;
}