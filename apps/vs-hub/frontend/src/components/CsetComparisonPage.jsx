import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from 'react';
import DataTable, {createTheme} from 'react-data-table-component';
import AddCircle from '@mui/icons-material/AddCircle';
import Download from '@mui/icons-material/Download';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import FormatListBulleted from '@mui/icons-material/FormatListBulleted';
import IndentedListIcon from '../assets/IndentedListIcon';
import Slider from '@mui/material/Slider';
// import Switch from '@mui/material/Switch';
import CloseIcon from '@mui/icons-material/Close';
import Button from '@mui/material/Button';
import {Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle} from '@mui/material';
import {
  flatten,
  fromPairs,
  intersection,
  union,
  differenceWith,
  isEmpty,
  max,
  throttle,
  uniq,
  uniqBy,
  sum,
  get,
} from 'lodash';

import {dfs, dfsFromNode} from 'graphology-traversal/dfs';

import {
  fmt,
  saveCsv,
  useWindowSize,
  RIGHT_ARROW,
  NO_BREAK_SPACE,
} from '../utils';
import {Info} from "@mui/icons-material";
import {iconStyle, setColDefDimensions} from './dataTableUtils';
import {ConceptSetCard} from './ConceptSetCard';
import {Tooltip} from './Tooltip';
import {
  cellContents,
  cellStyle,
  Legend,
  newCsetAtlasWidget,
  textCellForItem,
  expandCset,
  expansionChecks,
} from './NewCset';
import {FlexibleContainer} from './FlexibleContainer';
import {NARROW, SHEET, TOUCH, useMedia} from './mobileQueries';
import {refLetter} from './setOverlap';
import {useTour} from '@sigfried/in-app-tour';
import './comparisonMobile.css';
import {
  NEW_CSET_ID,
  urlWithSessionStorage, useCodesetIds,
  useGraphOptions, // useAppOptions,
  useNewCset, useCids, // useCompareOpt,
} from '../state/AppState';
import {GraphContainer, ExpandState} from '../state/GraphState';
import {getResearcherIdsFromCsets, useDataGetter} from '../state/DataGetter';
import {LI} from './AboutPage';
// import {AddConcepts} from "./AddConcepts";

// TODO: Find concepts w/ good overlap and save a good URL for that
// TODO: show table w/ hierarchical indent
// TODO: Color table: I guess would need to see if could pass extra values/props and see if table widget can use that
//  ...for coloration, since we want certain rows grouped together
export async function fetchGraphData(props) {
  let {dataGetter, codeset_ids=[], cids=[], newCset = {}} = props;
  let promises = [ // these can run immediately
    dataGetter.fetchAndCacheItems(dataGetter.apiCalls.cset_members_items, codeset_ids),
    dataGetter.fetchAndCacheItems(dataGetter.apiCalls.csets, codeset_ids),
  ];
  // have to get concept_ids before fetching concepts
  let newCsetCids = [];
  if (!isEmpty(newCset)) {
    newCsetCids = Object.keys(newCset.definitions).map(d => parseInt(d));
  }
  cids = union(cids, newCsetCids);
  const graphData = await dataGetter.fetchAndCacheItems(
      dataGetter.apiCalls.concept_graph_new, {codeset_ids, cids});
  let {concept_ids} = graphData;

  promises.push(
      dataGetter.fetchAndCacheItems(dataGetter.apiCalls.concepts, concept_ids));

  let [csmi, selected_csets, conceptLookup] = await Promise.all(promises);

  /*
  let comparison_rpt;
  if (codeset_ids.length === 2) {
    const pcids = codeset_ids.sort().join('-');
    let compareOpt = false;
    if (compareOpt === 'compare-precalculated') {
      comparison_rpt = dataGetter.axiosCall(
          `single-n3c-comparison-rpt?pair=${codeset_ids.join('-')}`,
          {sendAlert: false, skipApiGroup: true});
    } else if (compareOpt === 'real-time-comparison') {
      throw new Error("haven't implemented real-time-comparison yet");
    } else {
      // throw new Error(`invalid compareOpt: ${compareOpt}`);
    }

    if (comparison_rpt) {
      comparison_rpt = await comparison_rpt;
      specialConcepts.added = comparison_rpt.added.map(d => d.concept_id + '');
      specialConcepts.removed = comparison_rpt.removed.map(d => d.concept_id + '');
    }
  }
 */
  /*
  // just for screenshot
  let x = csmi[718894835][4153380];
  x.item = true;
  x.csm = false;
  x.flags = 'DX';
  x.item_flags = "includeDescendants,isExcluded";
  x.includeDescendants = true;
  x.isExcluded = true;
   */

  // a codeset_id from an old link or example may not be in vs-hub's data
  const missingCodesetIds = codeset_ids.filter(d => !selected_csets[d]);
  selected_csets = codeset_ids.map(d => selected_csets[d]).filter(Boolean); // to get them in the order asked for

  if (!isEmpty(newCset)) {
    selected_csets.push(newCset);
    csmi[newCset.codeset_id] = newCset.definitions;
    // these will be modified once the concept graph is constructed
  }

  const concepts = Object.values(conceptLookup);

  const definitionConcepts = uniq(flatten(
      Object.values(csmi).map(d => Object.values(d)),
  ).filter(d => d.item).map(d => d.concept_id));

  const nonDefinitionConcepts = uniq(flatten(
      Object.values(csmi).map(d => Object.values(d)),
  ).filter(d => !d.item).map(d => d.concept_id));

  const rxNormExtension = concepts.filter(d => d.vocabulary_id === 'RxNorm Extension').map(d => d.concept_id);

  let specialConcepts = {
    definitionConcepts: definitionConcepts.map(String),
    nonDefinitionConcepts: nonDefinitionConcepts.map(String),
    standard: uniq(Object.values(conceptLookup).
        filter(c => c.standard_concept).
        map(c => c.concept_id)),
    nonStandard: uniq(Object.values(conceptLookup).
        filter(c => !c.standard_concept).
        map(c => c.concept_id)),
    zeroRecord: uniq(Object.values(conceptLookup).
        filter(c => !c.total_cnt).
        map(c => c.concept_id)),
    addedCids: cids.map(String),
    rxNormExtension: rxNormExtension.map(String),
  };

  return {
    ...graphData,
    concept_ids,
    selected_csets,
    missingCodesetIds,
    conceptLookup,
    csmi,
    concepts,
    specialConcepts,
  };
}

export function CsetComparisonPage() {
  const [codeset_ids] = useCodesetIds();
  const [cids, cidsDispatch] = useCids();
  const [newCset, newCsetDispatch] = useNewCset();
  const [api_call_group_id, setApiCallGroupId] = useState();
  const [showRowInfo, setShowRowInfo] = useState();
  let [graphOptions, graphOptionsDispatch] = useGraphOptions();

  const editingCset = !isEmpty(newCset);
  // const { selected_csets = [], researchers, } = cset_data;
  const dataGetter = useDataGetter();
  const windowSize = useWindowSize();
  const infoPanelRef = useRef();
  const countRef = useRef({n: 1, z: 10});
  const [panelPosition, setPanelPosition] = useState({x: 0, y: 0});
  const [showCsetCodesetId, setShowCsetCodesetId] = useState(null); // when you click cset col heading, shows card for that cset
  const narrow = useMedia(NARROW);
  const compact = useMedia(SHEET);
  const touch = useMedia(TOUCH);
  // phones hide the secondary columns unless asked, or a tour may point at them
  const [wantAllColumns, setWantAllColumns] = useState(false);
  const touring = useTour().tourIndex !== null;
  const allColumns = !narrow || wantAllColumns || touring;
  const sizes = getSizes(/*squishTo*/ 1);
  const customStyles = styles(sizes);

  const [data, setData] = useState({});
  const {
    gc, displayedRows,
    concepts,
    concept_ids,
    conceptLookup,
    selected_csets,
    csmi,
    checks,
    researchers,
    // currentUserId,
    specialConcepts,
    missingCodesetIds = [],
  } = data;
  const missingNote = isEmpty(missingCodesetIds) ? null : (
      <p>Not in VS-Hub's data, so not shown: concept set{missingCodesetIds.length > 1 ? 's' : ''} {missingCodesetIds.join(', ')}.</p>
  );

  useEffect(() => {
    (async () => {
      const id = await dataGetter.getApiCallGroupId();
      setApiCallGroupId(id);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      if (typeof (api_call_group_id) === 'undefined') return;
      if (!graphOptions) return;

      // let whoami = dataGetter.fetchAndCacheItems(dataGetter.apiCalls.whoami, undefined);

      const graphData = await fetchGraphData({
        dataGetter,
        graphOptions,
        // compareOpt,
        codeset_ids,
        cids,
        newCset,
      });

      let {
        concept_ids,
        selected_csets,
        conceptLookup,
        csmi,
        concepts,
        specialConcepts,
        missingCodesetIds,
      } = graphData;

      // let _gc = new GraphContainer({ ...graphData, concepts, specialConcepts, csmi });
      //  that looks redundant, unneeded. fixing now but not testing. hopefully won't break anything:
      let _gc = new GraphContainer(graphData);
      if (newCset) {
        const expansion = await expandCset({newCset, graphContainer: _gc});
        csmi[newCset.codeset_id] = expansion;
      }
      const checks = expansionChecks(csmi, _gc);

      const {allRows, allRowsById} = _gc.setupAllRows(_gc.roots);
      _gc.allRows = allRows;  // for expandAllRowCount

      /* call setGraphDisplayConfig, then getDisplayedRows,
       * then setGraphDisplayConfig again, so
       *    1) get graphOptions from state if any are saved or create them
       *       from defaults
       *    2) figure out displayedRows accordingly
       *    3) set counts for StatsAndOptions table accordingly
       */
      let displayedRows = [];
      _gc.setGraphDisplayConfig(graphOptions, allRows, displayedRows);

      displayedRows = _gc.getDisplayedRows(graphOptions, allRows, allRowsById);

      _gc.setGraphDisplayConfig(graphOptions, allRows, displayedRows);

      // const currentUserId = (await whoami).id;
      const researcherIds = getResearcherIdsFromCsets(selected_csets);
      let researchers = await dataGetter.fetchAndCacheItems(
          dataGetter.apiCalls.researchers, researcherIds);

      setData(current => ({
        ...current,
        concept_ids,
        selected_csets,
        conceptLookup,
        csmi,
        checks,
        concepts,
        researchers,
        // currentUserId,
        specialConcepts,
        missingCodesetIds,
        gc: _gc,
        displayedRows,
      }));
    })();
    // codeset_ids: the selection can change while this page is showing (a
    // tour step adds concept sets; so does the browser's back button).
  }, [newCset, graphOptions, api_call_group_id, codeset_ids.join(',')]); // todo: why api_call_group_id here? still needed?

  useEffect(() => {
    // if (process.env.NODE_ENV === 'test') {
      window.getGraphOptions = () => graphOptions;
      window.dispatchGraphOptions = (action) => graphOptionsDispatch(action);
    // }
  }, [graphOptions, graphOptionsDispatch]);

  useEffect(() => {
    if (infoPanelRef.current) {
      // I think the purpose of this is to set y position of first displayed (open)
      //  panel (FlexibleContainer) to be a short distance below the bar that shows
      //  the buttons
      let margin_text = window.getComputedStyle(infoPanelRef.current).
          getPropertyValue('margin-bottom');
      margin_text = margin_text.substring(0, margin_text.length - 2);
      const margin = parseInt(margin_text);

      setPanelPosition({
        x: 0,
        y: infoPanelRef.current.clientHeight + 2 * margin,
      });
    }
  }, [
    infoPanelRef.current,
    (infoPanelRef.current ? infoPanelRef.current.offsetHeight : 0)]);

  const atlasWidget = useMemo(() =>
      !isEmpty(newCset) && !isEmpty(conceptLookup) &&
      newCsetAtlasWidget(newCset, conceptLookup), [newCset, conceptLookup]);

  if (missingNote && isEmpty(selected_csets) && isEmpty(newCset)) {
    return <div style={{margin: 10}}>{missingNote}</div>;
  }
  if (!gc || isEmpty(graphOptions) || isEmpty(displayedRows) ||
      isEmpty(concepts)) {
    // sometimes selected_csets and some other data disappears when the page is reloaded
    return <p>Downloading...</p>;
  }

  const colDefs = getColDefs({
    gc,
    selected_csets,
    concepts,
    cids,
    sizes,
    windowSize,
    // hidden,
    displayedRows,
    graphOptions,
    graphOptionsDispatch,
    csmi,
    checks,
    newCset, newCsetDispatch,
    setShowCsetCodesetId,
    narrow, touch, allColumns,
  });

  let csetCard = null;
  if (showCsetCodesetId) {
    const cset = selected_csets.find(d => d.codeset_id == showCsetCodesetId);
    csetCard = (
        <FlexibleContainer id="csetCard" key="csetCard" openOnly={true}
                           title={cset.concept_set_version_title}
                           position={panelPosition} countRef={countRef}
                           closeAction={() => setShowCsetCodesetId(undefined)}>
          <ConceptSetCard
              cset={selected_csets.find(d => d.codeset_id == showCsetCodesetId)}
              researchers={researchers}
              hideTitle
              // context="show new cset info"
          />
        </FlexibleContainer>
    );
  }

  const graphDisplayOptionsWidth = compact
      ? Math.min(825, windowSize[0] || window.innerWidth) : 825;
  const graphDisplayOptionsHeight = gc.graphDisplayConfigList.length *
      31 + 40;
  let infoPanels = [
    <IconButton
        key="toggle-nested"
        data-tour-id="toggle-nested"
        aria-label={graphOptions.nested ? 'Switch to unindented list' : 'Switch to indented list'}
        sx={{ bgcolor: 'primary.main', '&:hover': { bgcolor: 'primary.dark' },
           cursor: 'pointer', marginRight: '4px', color: 'white', borderRadius: 1,
           ...(narrow && {width: 44, height: 44, flex: '0 0 auto', marginRight: 0}), }}
        onClick={() => {
          graphOptionsDispatch({type: 'toggle-nested'});
          if (!graphOptions.nested) {
            // trying to force the table back to unsorted after toggling nesting back on
            window.location.reload();
            /* setData(current => ({  // this didn't work
              ...current,
              displayedRows: [...current.displayedRows.slice(1)]
            })) */
          }
        }}
        title= { graphOptions.nested
            ? "Switch display to unindented list. Allows sorting whole list."
            : "Switch display to indented list. Each level sorted by record count descending."
        }
    >
      { graphOptions.nested
          // was hidden below 900px, which left a blank sliver of a button
          ? <FormatListBulleted sx={{ color: 'white', mr: { xs: 0, md: 1 } }} />
          : <IndentedListIcon size={24} color="white" /> }
    </IconButton>,

    <FlexibleContainer id="stats-options" key="stats-options" title="Stats and options"
                       position={panelPosition} countRef={countRef}
                       shortTitle="Stats"
                       style={{
                         minWidth: graphDisplayOptionsWidth + 'px',
                         resize: 'both',
                         minHeight: graphDisplayOptionsHeight + 'px',
                       }}
    >
      <StatsAndOptions {...{
        gc,
        graphOptions,
        graphOptionsDispatch,
        graphDisplayOptionsWidth,
        customStyles,
        narrow,
      }} />
    </FlexibleContainer>,

    /*
    <FlexibleContainer key="add-concept" title="Add concepts"
                       position={panelPosition} countRef={countRef}
                       style={{width: "90%", resize: "both", }}
    >
        {/*<AddConcepts {...{gc, customStyles}} />* /}
    </FlexibleContainer>,
    */

    /*
    <Button key="distinct"
            disabled={!nested}
            onClick={() => graphOptionsDispatch({type:'nested', nested: false})}
            sx={{
              marginRight: '4px',
              display: "flex",
              flexDirection: "row",
            }}
    >
      {distinctRows.length} distinct concepts
    </Button>,
    */
    /*
    <Button key="download-distinct-tsv"
            variant="contained"
            onClick={ () => downloadCSV({codeset_ids, displayedRows, selected_csets, csmi}, true) }
            sx={{
              cursor: 'pointer',
              marginRight: '4px',
            }}
    >
      TSV <Download></Download>
    </Button>,
    */

    <Button key="download-distinct-csv"
            variant="contained"
            onClick={() => downloadCSV({
              codeset_ids,
              displayedRows: gc.wholeHierarchy(),
              selected_csets,
              csmi,
            })}
            sx={{
              cursor: 'pointer',
              marginRight: '4px',
              ...(narrow && compactButton),
            }}
    >
      CSV <Download></Download>
    </Button>,

    <Button key="add-cset"
            variant="contained"
            aria-label={narrow ? 'Create new concept set or version' : undefined}
            onClick={() => {
              newCsetDispatch({type: 'createNewCset'});
            }}
            sx={{
              cursor: 'pointer',
              marginRight: '4px',
              display: editingCset ? 'none' : 'flex',
              ...(narrow && compactButton),
            }}
    >
      {narrow ? 'New set' : 'Create new concept set or version'}
    </Button>,

    narrow && <Button key="all-columns"
            variant={wantAllColumns ? 'contained' : 'outlined'}
            aria-pressed={wantAllColumns}
            onClick={() => setWantAllColumns(on => !on)}
            sx={compactButton}
    >
      {wantAllColumns ? 'Fewer columns' : 'More columns'}
    </Button>,
  ];

  let edited_cset;
  if (editingCset) {
    infoPanels.push(
        <FlexibleContainer id="cset" key="cset" title="New concept set"
                           startHidden={true}
                           hideShowPrefix={true}
                           shortTitle="Draft set"
                           style={{width: '80%', resize: 'both'}}
                           position={panelPosition}
                           countRef={countRef}>
          <ConceptSetCard
              cset={newCset}
              selected_csets={selected_csets}
              csmi={csmi}
              conceptLookup={conceptLookup}
              newCsetDispatch={newCsetDispatch}
              researchers={researchers}
              editing={true}
              hideTitle
              context="show new cset info"
              styles={{position: 'absolute'}}
          />
        </FlexibleContainer>,
    );

    infoPanels.push(
        <FlexibleContainer id="instructions" key="instructions"
                           title="Instructions to save new concept set"
                           shortTitle="How to save"
                           style={{width: '600px', resize: 'both'}}
                           position={panelPosition} countRef={countRef}>
          {howToSaveStagedChanges({newCset, atlasWidget})}
        </FlexibleContainer>,
    );
  }

  infoPanels.push(
      <FlexibleContainer id="legend" key="legend" title="Legend" position={panelPosition}
                         countRef={countRef} shortTitle="Legend">
        {compact && <CsetKey selected_csets={selected_csets}/>}
        <Legend editing={editingCset}/>
      </FlexibleContainer>,
  );

  if (showRowInfo) {
    const row = showRowInfo;
    console.log(row);
    const concept = conceptLookup[row.concept_id];

    // paths = all paths to concept in displayedRows
    let conceptPaths = displayedRows
      .filter(d => d.concept_id == row.concept_id)
        // remove initial /, split into concept_ids
      .map(d => d.rowPath.slice(1).split('/'));

    let paths = conceptPaths
        // replace concept_ids with names, join with →
      .map(path => path.map(c => conceptLookup[c]?.concept_name || c).join(RIGHT_ARROW))
      // add spaces at end so window border doesn't touch text
      .map(path => path + NO_BREAK_SPACE + NO_BREAK_SPACE);

    console.log(selected_csets);
    let items = selected_csets.map(
        cset => {
          let item = csmi[cset.codeset_id][row.concept_id];
          if (!item) return;
          item = {
            ...item,
            codesetName: cset.concept_set_version_title,
          };
          console.log(item);
          if (item.descendantOf) {
            if (Number.isInteger(item.descendantOf)) {
              let ancestor = csmi[cset.codeset_id][item.descendantOf];
              if (ancestor?.includeDescendants) {
                item.descendantOf = {...ancestor, ...conceptLookup[ancestor.concept_id] };
              }
            } else {
              throw new Error("wasn't expecting this");
            }
          } else {
            // let's try to find definition this item descended from
            for (const path of conceptPaths) {
              for (const concept_id of path.reverse()) {
                let ancestor = csmi[cset.codeset_id][concept_id];
                if (ancestor?.includeDescendants) {
                  item.descendantOf = ancestor;
                  break;
                }
              }
              if (item.descendantOf) break;
            }
          }
          return item;
        }).filter(d => d);

    infoPanels.push(
        <FlexibleContainer id="rowInfo" key="rowInfo" title={concept.concept_name}
                           closeAction={() => setShowRowInfo(undefined)}
                           startHidden={false}
                           hideShowPrefix={true}
                           style={{midWidth: '500px', minHeight: '200px', resize: 'both'}}
                           position={panelPosition}
                           countRef={countRef}>
          {compact && <ConceptDetails row={row} concept={concept}/>}
          <ul>
            <li>Concept <strong>{concept.concept_id}</strong> appears at these paths</li>
            <ul>
              {paths.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
            {items.filter(d => d).map((item, i) => (
                <li key={i}>
                  In {item.codesetName} this concept is
                  <ul style={{paddingLeft: '2em'}}>
                    <li>{textCellForItem(item, true)}</li>
                    {
                      item.descendantOf
                        ? <li>Descended from{' '}
                            <strong>{item.descendantOf.concept_id} {item.descendantOf.concept_name}</strong>
                            {' '}<em>{textCellForItem(item.descendantOf, true, true)}</em>
                          </li>
                          : null
                    }
                  </ul>
                </li>
            ))}
          </ul>
        </FlexibleContainer>
    );
  }

  const tableProps = {
    rowData: displayedRows,
    columns: colDefs,
    selected_csets,
    customStyles,
    setShowRowInfo,
    narrow,
  };
  return (
      <div style={{margin: 10}}>
        <span data-testid="comp-page-loading"></span>
        {missingNote}
        {csetCard}
        <Box
            ref={infoPanelRef}
            sx={{
              width: '96%',
              margin: '9px',
              display: 'flex',
              flexDirection: 'row',
              ...(narrow && {width: 'auto', margin: '8px 0', flexWrap: 'wrap',
                             alignItems: 'center', gap: '6px'}),
            }}
        >
          {infoPanels}
        </Box>
        {narrow && <CsetKey selected_csets={selected_csets}/>}
        <ComparisonDataTable /*squishTo={squishTo}*/ {...tableProps} />
        <span data-testid="comp-page-loaded"></span>
      </div>
  );
}

const compactButton = {
  minWidth: 44, minHeight: 44, flex: '0 0 auto', marginRight: 0, px: 1.25,
};

// Which letter is which concept set, where column headers are only letters.
function CsetKey({selected_csets}) {
  return (
      <Box data-testid="cset-key" sx={{fontSize: 13, lineHeight: '19px', margin: '0 4px 6px'}}>
        {selected_csets.map((cset, i) => (
            <Box key={cset.codeset_id} sx={{display: 'flex', gap: '6px'}}>
              <strong>{refLetter(i)}</strong>
              <Box component="span" sx={{overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis'}}>
                {cset.codeset_id === NEW_CSET_ID ? 'New concept set' : cset.concept_set_name}
              </Box>
            </Box>
        ))}
      </Box>
  );
}

// What the columns a phone hides would say about a row, and its links.
function ConceptDetails({row, concept}) {
  const patients = row.distinct_person_cnt === undefined ? ''
      : fmt(max(String(row.distinct_person_cnt).split(',').map(n => parseInt(n))));
  const details = [
    ['Concept ID', row.concept_id < 0 ? '' : row.concept_id],
    ['Patients', patients],
    ['Records', fmt(row.total_cnt || 0)],
    ['Descendant records', fmt(row.drc || 0)],
    ['Levels below', row.levelsBelow || 0],
    ['Children / descendants', `${fmt(row.childCount)} / ${fmt(row.descendantCount)}`],
    ['Vocabulary', concept.vocabulary_id],
    ['Domain', concept.domain_id],
    ['Class', concept.concept_class_id],
    ['Standard', concept.standard_concept || 'no'],
  ];
  return (
      <Box sx={{margin: '8px 12px'}}>
        <Box component="dl" sx={{display: 'grid', gridTemplateColumns: 'max-content 1fr',
                                 columnGap: '12px', margin: 0, fontSize: 14}}>
          {details.map(([label, value]) => (
              <React.Fragment key={label}>
                <dt>{label}</dt>
                <dd style={{margin: 0}}>{value}</dd>
              </React.Fragment>
          ))}
        </Box>
        <Box sx={{display: 'flex', gap: 1, mt: 1}}>
          {[['ATLAS', `https://atlas-demo.ohdsi.org/#/concept/${row.concept_id}`],
            ['Athena', `https://athena.ohdsi.org/search-terms/terms/${row.concept_id}`]].map(([name, href]) => (
              <Button key={name} variant="outlined" href={href} target="_blank" rel="noreferrer"
                      sx={{minHeight: 44}}>
                Open in {name}
              </Button>
          ))}
        </Box>
      </Box>
  );
}

function StatsAndOptions(props) {
  const {
    gc,
    graphOptions,
    graphOptionsDispatch,
    graphDisplayOptionsWidth,
    customStyles,
    narrow,
  } = props;
  const infoPanelRef = useRef();
  const [expandWarning, setExpandWarning] = useState(null);  // row count, when open
  let coldefs = [
    {
      name: 'Concept group',
      selector: (row) => row.name,
      style: {paddingLeft: 4},
    },
      // columns: Visible, Hidden -- concepts
      // columns: Visible, Hidden -- rows, but not now
    {
      name: 'Total',
      selector: (row) => row.total,
      format: (row) => fmt(row.total),
      width: 80,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: 'Visible',
      selector: (row) => row.displayedConceptCnt,
      format: (row) => fmt(row.displayedConceptCnt),
      width: 80,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: 'Hidden',
      selector: (row) => row.hiddenConceptCnt,
      format: (row) => fmt(row.hiddenConceptCnt),
      width: 80,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: 'State',
      selector: (row) => (graphOptions.specialConceptTreatment[row.type] || '').toString(),
      width: 80,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: 'Action',
      selector: (row) => row.specialTreatment,
      format: (row) => {
        let text = '';
        let tttext = '';

        let onClick = () => graphOptionsDispatch({gc, type: 'TOGGLE_OPTION', specialConceptType: row.type});

        if (row.type === 'concepts') {
          onClick = () => {
            if (!graphOptions.expandAll) {
              const rows = gc.expandAllRowCount(graphOptions);
              if (rows > EXPAND_ALL_WARNING_ROWS) {
                setExpandWarning(rows);
                return;
              }
            }
            graphOptionsDispatch({gc, type: 'TOGGLE_EXPAND_ALL'});
          };
          text = get(graphOptions, 'expandAll') ? 'Collapse all' : 'Expand all';
          tttext = 'Does not affect rows hidden or shown by other options';
        } else if (graphOptions.specialConceptTreatment[row.type] === 'hidden') {
          text = 'unhide';
        } else if (graphOptions.specialConceptTreatment[row.type] === 'shown') {
          text = 'hide';
        } else {
          throw new Error('shouldn\'t be here');
        }
        let button = (
            <Button key="stats"
                    onClick={onClick}
                    sx={{
                      marginRight: '4px',
                      display: 'flex',
                      flexDirection: 'row',
                    }}
            >
              {text}
            </Button>
        );
        // return button;
        if (tttext) {
          return (
              <Tooltip label={tttext} onClick={onClick}>
                {button}
              </Tooltip>);
        }
        return button;
      },
      width: 120,
      style: {justifyContent: 'center'},
    },
  ];
  if (narrow) {
    // State repeats what the Action button says
    coldefs = coldefs.filter(d => d.name !== 'State');
    const widths = {Total: 40, Visible: 50, Hidden: 50, Action: 112};
    coldefs.forEach(d => {
      if (widths[d.name]) d.width = widths[d.name];
    });
    coldefs[0].wrap = true;
  }
  const totalWidthOfOthers = sum(coldefs.map(d => d.width));
  coldefs[0].width = graphDisplayOptionsWidth - totalWidthOfOthers - 15;
  for (let def of coldefs) {
    def.width = def.width + 'px';
  }

  return (
      <>
        <DataTable
            className="stats-and-options"
            customStyles={customStyles}
            columns={coldefs}
            data={gc.graphDisplayConfigList}
            dense
        />
        {expandWarning !== null && <ExpandAllWarning {...{
          gc, graphOptions, graphOptionsDispatch, rows: expandWarning,
          onClose: () => setExpandWarning(null),
        }}/>}
      </>
  );
}

// Above this many rows, Expand all asks first: the table puts every row in
// the page, and the browser can stall or crash above a few thousand.
const EXPAND_ALL_WARNING_ROWS = 5000;

const HIDEABLE = [
  {type: 'zeroRecord', label: 'zero-record concepts'},
  {type: 'allButFirstOccurrence', label: 'repeat occurrences'},
];

function ExpandAllWarning({gc, graphOptions, graphOptionsDispatch, rows, onClose}) {
  const treatment = graphOptions.specialConceptTreatment;
  // options not already hidden, each with the row count it would give
  const options = HIDEABLE
      .filter(({type}) => treatment[type] !== 'hidden')
      .map(o => ({...o, rows: gc.expandAllRowCount(graphOptions, {[o.type]: 'hidden'})}));
  if (options.length > 1) {
    options.push({
      types: options.map(o => o.type),
      label: options.map(o => o.label).join(' and '),
      rows: gc.expandAllRowCount(graphOptions,
          Object.fromEntries(options.map(o => [o.type, 'hidden']))),
    });
  }
  const expand = (types = []) => {
    types.forEach(t => graphOptionsDispatch({gc, type: 'TOGGLE_OPTION', specialConceptType: t}));
    graphOptionsDispatch({gc, type: 'TOGGLE_EXPAND_ALL'});
    onClose();
  };
  return (
      <Dialog open onClose={onClose} maxWidth="sm">
        <DialogTitle>Expand all {fmt(rows)} rows?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Browsers can become unresponsive or crash showing more than a few
            thousand rows.
            {options.length ? ' Hiding some concepts first makes it smaller:' : null}
          </DialogContentText>
          <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1, mt: 2}}>
            {options.map(o => (
                <Button key={o.label} variant="outlined" sx={{textTransform: 'none'}}
                        onClick={() => expand(o.types || [o.type])}>
                  Hide {o.label}, then expand: {fmt(o.rows)} rows
                </Button>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button color="warning" onClick={() => expand()}>
            Expand all {fmt(rows)} anyway
          </Button>
        </DialogActions>
      </Dialog>
  );
}

function nodeToTree(node) { // Not using
  // a flat tree
  const subTrees = node.childIds().map(n => nodeToTree(n));
  return [node, ...subTrees];
}

function getCollapseIconAndName(
    row, name, sizes, graphOptions, graphOptionsDispatch, gc) {
  let Component;
  let direction;
  if (graphOptions.specificPaths[row.rowPath] === ExpandState.COLLAPSE) {
    // show (+) if this row is collapsed
    Component = AddCircle;
    direction = ExpandState.EXPAND;
  } else if ( // show (-) if
      // expandAll and not collapsed
      ( graphOptions.expandAll &&
        graphOptions.specificPaths[row.rowPath] !== ExpandState.COLLAPSE
      )
      // or expanded
      || graphOptions.specificPaths[row.rowPath] === ExpandState.EXPAND
      // or expand all
      || graphOptions.specificPaths[row.rowPath] === ExpandState.EXPAND_ALL
      // or child of expand all
      || row.display.showReasons.childOfExpandAll
  ) {
    Component = RemoveCircleOutline;
    direction = ExpandState.COLLAPSE;
  } else {
    // otherwise (+)
    Component = AddCircle;
    direction = ExpandState.EXPAND;
  }

  // Click handling variables
  let clickTimeout = null;

  const handleClick = (evt) => {
    graphOptionsDispatch({
      gc,
      type: 'TOGGLE_NODE_EXPANDED',
      rowPath: row.rowPath,
      direction,
    });
    return;
    // code for double clicking commented out. some weird edge cases and slight lag
    if (clickTimeout) {
      // If we get here, it's a double click
      clearTimeout(clickTimeout);
      clickTimeout = null;

      // Handle double click - expand descendants
      graphOptionsDispatch({
        type: "TOGGLE_NODE_EXPANDED",
        rowPath: row.rowPath,
        direction: direction === ExpandState.EXPAND ? ExpandState.EXPAND_ALL : ExpandState.COLLAPSE,
        gc
      });
    } else {
      // Single click - wait to see if double click comes
      clickTimeout = setTimeout(() => {
        // If we get here, it was a single click
        clickTimeout = null;
        graphOptionsDispatch({
          gc,
          type: 'TOGGLE_NODE_EXPANDED',
          rowPath: row.rowPath,
          direction,
        });
      }, 200);
    }
  };

  return (
      <span
          className="toggle-collapse concept-name-row"
          onClick={handleClick}
          // Remove onDoubleClick since we're handling it in onClick
      >
                <Component
                    sx={{
                      fontSize: sizes.collapseIcon,
                      display: 'inline-flex',
                      marginRight: '0.15rem',
                      marginTop: '0.05rem',
                      verticalAlign: 'top',
                    }}
                />
        <span className="concept-name-text" data-tour-id={`concept:${row.concept_id}`}>{name}</span>
      </span>
  );
}

const touchLink = {width: 44, height: 44, boxSizing: 'border-box', justifyContent: 'center'};

function getColDefs(props) {
  let {
    gc,
    selected_csets,
    concepts,
    cids,
    sizes,
    windowSize,
    hidden,
    displayedRows,
    graphOptions,
    graphOptionsDispatch,
    csmi,
    checks,
    newCset, newCsetDispatch,
    setShowCsetCodesetId,
    narrow, touch, allColumns,
  } = props;
  const {nested, } = graphOptions;

  let coldefs = [
    {
      name: 'Concept name',
      tourId: 'column:concept-name',
      selector: (row) => row.concept_name,
      format: (row) => {
        let name = row.concept_name;
        // debugging show/hide:
        // name += ` --- ${Object.keys(row.display.hideReasons).join(', ')}; ${Object.keys(row.display.showReasons).join(', ')} ${row.display.result}`;
        let content = nested ? (
            row.hasChildren
                ? getCollapseIconAndName(row, name, sizes, graphOptions,
                    graphOptionsDispatch, gc)
                : (
                    <span className="concept-name-row">
                                {/*<RemoveCircleOutline
                                    // this is just here so it indents the same distance as the collapse icons
                                    sx={{fontSize: sizes.collapseIcon, visibility: "hidden"}} /> */}
                      <span className="concept-name-text" data-tour-id={`concept:${row.concept_id}`}>{name}</span>
                            </span>)
        ) : (
            <span className="concept-name-text" data-tour-id={`concept:${row.concept_id}`}>{name}</span>
        );
        return content;
      },
      sortable: !nested,
      // minWidth: 100,
      // remainingPct: .60,
      // WIDTH IS CALCULATED BELOW coldefs ASSIGNMENT BELOW AND IS
      //  WINDOW WIDTH MINUS WIDTHS OF ALL OTHER COLUMNS
      wrap: true,
      compact: true,
      conditionalCellStyles: [
        {
          when: (row) => true,
          style: (row) => ({
            padding: '0px 3px 0px ' +
                (nested
                    ? (narrow
                        ? 3 + row.depth * 8 + (row.hasChildren ? 0 : 8)
                        : 9 + row.depth * 19 + (row.hasChildren ? 0 : 8))
                    : (narrow ? 6 : 19)) +
                'px',
            // the name column is sticky on touch screens, so it can't be see-through
            ...((narrow || touch) && {
              backgroundColor: row.removed ? '#ffd6d6' : row.added ? '#eaffea' : '#fff',
            }),
          }),
        },
      ],
    },
    {
      name: 'Levels below',
      tourId: 'column:levels-below',
      headerProps: {
        tooltipContent: 'Levels of descendants below.',
      },
      selector: (row) => row.levelsBelow,
      format: (row) => {
        return fmt(row.levelsBelow || '');
      },
      sortable: false,
      right: true,
      width: 63,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: 'Child / descendant concepts',
      tourId: 'column:descendants',
      headerProps: {
        tooltipContent: 'Counts of direct child and descendant concepts.',
      },
      selector: (row) => row.descendantCount,
      format: (row) => {
        let text = fmt(row.childCount) + ' / ' + fmt(row.descendantCount);
        return text;
      },
      sortable: false,
      width: 80,
      style: {justifyContent: 'center'},
    },
    {
      name: 'Patients',
      tourId: 'column:patients',
      headerProps: {
        tooltipContent: 'Approximate distinct person count. Small counts rounded up to 20.',
        /*
        headerContent: (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <Tooltip
              label="Approximate distinct person count. Small counts rounded up to 20.">
              <div>Patients</div>
            </Tooltip>
            {
              hidden          // not currently being used
                ? <Tooltip
                  label={`Toggle hiding of ${hidden.zeroCount} concepts with 0 patients`}>
                  <Switch sx={{ margin: '-8px 0px' }} checked={!hideZeroCounts}
                          onClick={() => graphOptionsDispatch({          // not currently being used
                            type: 'hideZeroCounts',
                            hideZeroCounts: !hideZeroCounts,
                          })}
                  />
                </Tooltip>
                : ''
            }
          </div>
        ), */
        // headerContentProps: { onClick: editCodesetFunc, codeset_id: cset_col.codeset_id, },
      },
      selector: (row) => {
        // can be comma=separated list if pt cnts in more than one domain
        const cnts = row.distinct_person_cnt.split(',').map(n => parseInt(n));
        return max(cnts);
      },
      format: (row) => {
        if (typeof (row.distinct_person_cnt) === 'undefined') {
          return '';
        }
        const cnts = row.distinct_person_cnt.split(',').map(n => parseInt(n));
        return fmt(max(cnts));
      },
      sortable: !nested,
      right: true,
      width: 80,
      // minWidth: 80,
      // remainingPct: .10,
      style: {justifyContent: 'center'},
    },
    {
      // name: "Records",
      tourId: 'column:records',
      headerProps: {
        tooltipContent: 'Record count. Small counts rounded up to 20. Click to toggle hiding of zero counts.',
        headerContent: (
            <span onClick={() => graphOptionsDispatch(       // is still active, at least on dev
                {
                  gc,
                  type: 'TOGGLE_OPTION',
                  specialConceptType: 'zeroRecord',
                })}
                  style={{cursor: 'pointer'}}
            >
                      Records
                    </span>
        ),
      },
      /* name:   <Tooltip label="Record count. Small counts rounded up to 20.">
                <span>Records</span>
            </Tooltip>, */
      selector: (row) => row.total_cnt,
      format: (row) => {
        return fmt(row.total_cnt || '');
      },
      sortable: !nested,
      right: true,
      width: 80,
      // minWidth: 80,
      // remainingPct: .10,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: 'DRC',
      tourId: 'column:drc',
      headerProps: {
        tooltipContent: 'Sum of descendant concept record counts.',
      },
      selector: (row) => row.drc,
      format: (row) => {
        return fmt(row.drc || '');
      },
      sortable: false,
      right: true,
      width: 80,
      style: {justifyContent: 'right', paddingRight: 4},
    },
    {
      name: "Vocabulary",
      selector: (row) => row.vocabulary_id,
      sortable: !nested,
      width: 100,
      style: {justifyContent: 'center'},
    },
    {
      name: 'Domain',
      selector: (row) => row.domain_id,
      sortable: !nested,
      width: 90,
      style: {justifyContent: 'center'},
    },
    {
      name: 'Class',
      selector: (row) => row.concept_class_id,
      sortable: !nested,
      width: 90,
      style: {justifyContent: 'center'},
    },
    {
      name: 'Std',
      selector: (row) => row.standard_concept,
      sortable: !nested,
      width: 30,
      style: {justifyContent: 'center'},
    },
    {
      name: 'Concept ID',
      selector: (row) => row.concept_id < 0 ? '' : row.concept_id,
      format: (row) => cids.includes(row.concept_id) ?
          <em>{row.concept_id < 0 ? '' : row.concept_id}</em> :
          row.concept_id < 0 ? '' : row.concept_id,
      sortable: !nested,
      width: 80,
      style: {justifyContent: 'center'},
    },
    {
      name: 'Links',
      selector: (row) => row.concept_id,
      headerProps: {
        tooltipContent: (
            <span>Click icons to open the concept in ATLAS or Athena</span>
        ),
      },
      // TODO: @fabiofdez: after widening this column so (i) icon would display, the cells should be centered. can you figure out how to do that?
      format: (row) => (
          <span
              style={{
                height: touch ? '44px' : sizes.linkHeight,
                display: 'flex',
                flex: 1,
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
          >
                    <a
                        href={`https://atlas-demo.ohdsi.org/#/concept/${row.concept_id}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'flex',
                          aspectRatio: 1,
                          alignItems: 'center',
                          padding: '3px',
                          ...(touch && touchLink),
                        }}
                    >
                    <img
                        height={sizes.atlasHeight}
                        src="atlas.ico"
                        alt="Link to this concept in ATLAS"
                    />
                    </a>
            &nbsp;
            <a
                href={`https://athena.ohdsi.org/search-terms/terms/${row.concept_id}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex',
                  aspectRatio: 1,
                  alignItems: 'center',
                  padding: '3px',
                  ...(touch && touchLink),
                }}
            >
                        <img
                            height={sizes.athenaHeight}
                            src="athena.ico"
                            alt="Link to this concept in Athena"
                        />
                    </a>
                </span>
      ),
      sortable: !nested,
      width: 60,
      style: {
        backgroundColor: 'lightgray',
        paddingRight: '0px',
        display: 'flex',
        flex: 1,
        justifyContent: 'center',
      },
    },
    // ...cset_cols,
  ];
  let cset_cols = selected_csets.map((cset_col) => {
    const {codeset_id} = cset_col;
    const letter = refLetter(selected_csets.indexOf(cset_col));
    let def = {
      cset_col,
      codeset_id,
      tourId: `cset-column:${codeset_id}`,
      headerProps: {
        //tooltipContent: "Click to create and edit new draft of this concept set",
        // on a phone a tap opens the card, which says all this
        tooltipContent: narrow ? undefined : `${cset_col.codeset_id} ${cset_col.concept_set_version_title}.
                            ${nested ? 'Click for details' : 'Click to sort.'}`,

        // headerContent: cset_col.concept_set_name,
        headerContent: (
            <span onClick={() => setShowCsetCodesetId(cset_col.codeset_id)}
                // not working for ellipsis; TODO: fix this later
                  style={{
                    cursor: 'pointer',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    ...(narrow && {width: '100%', minHeight: 44, display: 'flex',
                                   flexDirection: 'column', justifyContent: 'flex-end',
                                   alignItems: 'center'}),
                  }}
                  aria-label={narrow ? `${letter}: ${cset_col.concept_set_name}. Show details` : undefined}
                  {...(narrow && {role: 'button', tabIndex: 0,
                    onKeyDown: e => e.key === 'Enter' && setShowCsetCodesetId(cset_col.codeset_id)})}
            >
                      {narrow ? letter : cset_col.concept_set_name}
                      {checks?.unexpanded.includes(codeset_id) &&
                          <><br/><i style={{fontSize: '.8em'}}>{narrow ? 'not exp.' : 'not expanded'}</i></>}
                    </span>
        ),
        headerContentProps: {
          codeset_id: cset_col.codeset_id,
        },
      },
      selector: row => {
        const item = get(csmi, [cset_col.codeset_id, row.concept_id]) || {};
        return !(item.item || item.csm);  // why?
      },
      format: (row) => {
        return cellContents({
          ...props,
          row,
          cset_col,
        });
      },
      conditionalCellStyles: [
        {
          when: (row) => true, //csmiLookup[codeset_id][row.concept_id],
          // when: row => row.checkboxes && row.checkboxes[codeset_id],
          style: (row) => cellStyle({...props, cset_col, row}),
        },
      ],
      sortable: !nested,
      // compact: true,
      width: 97,
      // center: true,
    };
    if (narrow || touch) {
      // room for one 44px flag button, or more where a row has more
      const flagCount = max(Object.values(csmi[codeset_id] || {}).map(item =>
          item.item ? !!item.includeDescendants + !!item.isExcluded : 0)) || 0;
      const buttons = codeset_id === NEW_CSET_ID ? 3 : flagCount;  // drafts: remove, D, X
      def.width = Math.max(narrow ? 48 : 97, touch ? 8 + 44 * buttons : 0);
      if (touch && codeset_id === NEW_CSET_ID) def.width = 156;
    }

    if (codeset_id === NEW_CSET_ID) {
      def.headerProps.headerContent = (
          <div style={{display: 'flex', flexDirection: 'column'}}>
            {/*<Tooltip label={def.headerProps.tooltipContent}>*/}
            {/*  <div>{def.headerProps.headerContent}</div>*/}
            {/*</Tooltip>*/}
            New concept set
            <Tooltip label="Discard">
              <IconButton
                  onClick={() => {
                    newCsetDispatch({type: 'reset'});
                  }}
              >
                <CloseIcon/>
              </IconButton>
            </Tooltip>
          </div>);
      delete def.headerProps.tooltipContent;
    }

    return def;
  });

  if (narrow) {
    // set columns right after the name; the rest only if asked for
    const [nameCol, ...others] = coldefs;
    const usage = others.filter(d => ['column:patients', 'column:records'].includes(d.tourId));
    // a draft being edited comes first, where it's on screen
    const drafts = cset_cols.filter(d => d.codeset_id === NEW_CSET_ID);
    const sets = cset_cols.filter(d => d.codeset_id !== NEW_CSET_ID);
    coldefs = [nameCol, ...drafts, ...sets, ...usage,
      ...(allColumns ? others.filter(d => !usage.includes(d)) : [])];
  } else {
    coldefs = [...coldefs, ...cset_cols];
  }
  if (touch) {
    // two 44px link targets
    coldefs.forEach(d => {
      if (d.name === 'Links') d.width = 100;
    });
  }

  // add pointer style to everything so users know they can click anywhere
  //  on row for row info
  coldefs = coldefs.map(d => ({
    ...d, style: {...(d.style ?? {}), cursor: 'pointer' }
  }));

  // concept name takes up remaining window width after all other columns
  const totalWidthOfOthers = sum(coldefs.map(d => d.width));

  /*
  coldefs[0].width = Math.min((620 + selected_csets.length * 80) * 1.5, // this part makes no sense, why was it like this?
      window.innerWidth - 620 - selected_csets.length * 80) - 36;
   */
  coldefs[0].width = // Math.min(totalWidthOfOthers * 1.5,
      window.innerWidth - totalWidthOfOthers - 60;
  if (narrow) {
    coldefs[0].width = 150;
  } else if (touch) {
    coldefs[0].width = Math.max(coldefs[0].width, 220);
  }
  // coldefs.forEach(d => {delete d.width; d.flexGrow=1;})
  // coldefs[0].grow = 5;
  // delete coldefs[0].width;
  coldefs = setColDefDimensions({coldefs, windowSize});
  if (narrow || touch) {
    // exact widths, so columns don't stretch or fall back to the 100px minimum
    coldefs.forEach(d => Object.assign(d, {grow: 0, minWidth: d.width, maxWidth: d.width}));
  }
  // console.log(coldefs);
  /*
  if (!nested) {
    delete coldefs[0].conditionalCellStyles;
  }
   */
  return coldefs;
}

function ComparisonDataTable(props) {
  const {
    columns,
    newCset = {},
    customStyles,
    rowData,
    setShowRowInfo,
    narrow,
    /* squishTo = 1, cset_data, displayedRows, selected_csets */
  } = props;
  const infoPanelRef = useRef();
  // on a phone, fit the table between what's above it and the bottom of the screen
  const wrapperRef = useRef();
  const [top, setTop] = useState(0);
  useEffect(() => {
    if (!narrow || !wrapperRef.current) return;
    const y = Math.round(wrapperRef.current.getBoundingClientRect().top + window.scrollY);
    if (y !== top) setTop(y);
  });

  useEffect(() => {
    for (let i = 0; i < columns.length; i++) {
      const el = document.querySelector(
          '.comparison-data-table .rdt_TableHeadRow ' +
          `> .rdt_TableCol[data-column-id=\"${i + 1}\"]`,
      );
      if (el) {
        el.style.width = columns[i].width + 'px';
      }
    }
  });

  const conditionalRowStyles = [
    {
      when: () => true,
      style: (row) => ({
        backgroundColor:
            row.removed && '#F662' ||
            row.added && '#00FF0016' ||
            '#FFF', // row.isItem && '#33F2' || '#FFF',
        opacity: row.nodeOccurrence > 0 ? .4 : 1,
        // backgroundColor: row.concept_id in definitions ? "#F662" : "#FFF",
      }),
    },
  ];

  const table = (
      <DataTable
          customStyles={customStyles}
          conditionalRowStyles={conditionalRowStyles}
          className="comparison-data-table"
          theme="custom-theme" // theme="light"
          columns={columns}
          data={rowData}
          onRowClicked={row => {
            setShowRowInfo(row);
          }}
          dense
          fixedHeader
          fixedHeaderScrollHeight={narrow ? `max(320px, calc(100dvh - ${top + 8}px))` : () => {
            // console.log(infoPanelRef.current);
            const MuiAppBar = document.querySelector('.Mui-app-bar');
            let headerMenuHeight = 64;
            if (MuiAppBar) {
              headerMenuHeight = MuiAppBar.clientHeight;
            }
            const {offsetTop = 0, offsetHeight = 0} = infoPanelRef.current ??
            {};
            return (
                window.innerHeight -
                (headerMenuHeight + offsetTop + offsetHeight) +
                'px'
            );
            // return "400px";
          }}

          /*
           */
          // highlightOnHover
          // responsive
          // subHeaderAlign="right"
          // subHeaderWrap
          //striped //pagination //selectableRowsComponent={Checkbox}
          //selectableRowsComponentProps={selectProps} //sortIcon={sortIcon}
          // expandOnRowClicked // expandableRows // {...props}
      />
  );
  return narrow ? <div ref={wrapperRef}>{table}</div> : table;
}

function getSizes(squishTo) {
  let sizes = {
    rowFontSize: 13 * squishTo + 'px',
    // rowPadding:   ( 1 * squishTo) + 'px', // do these do anything?
    // rowPaddingTop:   ( 4 * squishTo) + 'px',
    // rowPaddingBottom:   ( 0 * squishTo) + 'px',
    collapseIcon: 13 * squishTo + 'px',
    linkHeight: 20 * squishTo + 'px',
    atlasHeight: 14 * squishTo + 'px',
    athenaHeight: 12 * squishTo + 'px',
  };
  return sizes;
}

function downloadCSV(props, tsv = false) {
  const {displayedRows, codeset_ids, selected_csets, csmi,
          separateLevels = false, includeNotesColumns = false, } = props;
  const filename = 'thdownload-' + codeset_ids.join('-') +
      (tsv ? '.tsv' : '.csv');
  const maxLevel = max(displayedRows.map(r => r.depth));
  const key_convert = {
    'depth': 'Level',
    'concept_name': 'Concept name',
    'concept_code': 'Concept code',
    'concept_id': 'Concept ID',
    'domain_id': 'Concept domain',
    'domain': 'Domain tables with concept',
    'domain_cnt': 'Domain count',
    'standard_concept': 'OMOP standard',
    'invalid_reason': 'Invalid reason',
    'distinct_person_cnt': 'Patients',
    'total_cnt': 'Records',
    'vocabulary_id': 'Vocabulary',
    'concept_class_id': 'Concept class',
    'added': 'Added',
    'removed': 'Removed',
    'childCount': 'Child count',
    'descendantCount': 'Descendant count',
    'drc': 'Descendant record count',
    'levelsBelow': 'Descendant levels',
  };
  // const first_keys = ['Patients', 'Records', 'Vocabulary', 'Concept code'];
  // first_keys things wasn't working. just commented out in case want to fix it later
  let addedEmptyColumns = [];
  if (includeNotesColumns)  addedEmptyColumns.push('Include', 'Exclude', 'Notes');
  const cset_keys = codeset_ids.map(
      id => selected_csets.find(
          cset => cset.codeset_id === id).concept_set_name);
  /*
      output columns will be:
        level (of indentation)
        level1, level2, ...   for indented concept names
        ...first_keys
        ...other keys (not first or last)
        ...selected concept set keys
        Concept name
        ...addedEmptyColumns
   */
  const excluded_keys = [
      'pathToRoot', 'hasChildren', 'childIds', 'descendants', 'domain_cnt',
      'levelsBelow', 'descendantCount', 'childCount',
  ];
  /* let keys = [ // as of 2024-03-07
    'concept_id', 'concept_name', 'domain_id', 'vocabulary_id', 'concept_class_id',
    'standard_concept', 'concept_code', 'invalid_reason', 'domain_cnt', 'domain',
    'total_cnt', 'distinct_person_cnt', 'isItem', 'status', 'levelsBelow',
    'descendantCount', 'childCount', 'drc', 'hasChildren', 'descendants', 'childIds',
    'depth', 'added', 'removed', 'not_a_concept', ]; */

  // specify the order of columns in csv
  let columns = [];
  if (separateLevels) {
    columns.push('Level');
    for (let i = 0; i <= maxLevel; i++) {
      columns.push('level' + i);
    }
  } else {
    columns.push('Concept name');
  }
  // columns.push(...first_keys);
  // get columns from what's actually in displayedRows[0]
  Object.keys(displayedRows[0]).forEach(k => {
    if (excluded_keys.includes(k) || k === 'concept_name') {
      return;
    }
    // if (!first_keys.includes(k) && k !== 'depth') {
    columns.push(key_convert[k]);
    // }
  });
  columns.push(...cset_keys);
  if (separateLevels) columns.push('Concept name');
  columns.push(...addedEmptyColumns);

  let rows = displayedRows.map(r => {
    let row = {};
    // adds indented concept names to rows
    if (separateLevels) {
      for (let i = 0; i <= maxLevel; i++) {
        row['level' + i] = (r.depth === i ? r.concept_name : '');
      }
    }
    // renames row properties to column names
    for (let k in r) {
      if (!excluded_keys.includes(k)) {
        row[key_convert[k]] = r[k];
      }
    }
    for (let j = 0; j < addedEmptyColumns.length; j++) {
      row[addedEmptyColumns[j]] = '';
    }
    codeset_ids.forEach((codeset_id, i) => {
      const item = csmi[codeset_id][r.concept_id];
      row[cset_keys[i]] = item ? textCellForItem(item) : '';
    });
    return row;
  });

  rows = uniqBy(rows, d => Object.values(d).join('|'));
  saveCsv(rows, columns, filename);
}

// createTheme creates a new theme named solarized that overrides the build in dark theme
// https://github.com/jbetancur/react-data-table-component/blob/master/src/DataTable/themes.ts
createTheme(
    'custom-theme',
    {
      text: {
        primary: '#268bd2',
        secondary: '#2aa198',
      },
      context: {
        background: '#cb4b16',
        text: '#FFFFFF',
      },
    },
    'light',
);

export function styles(sizes) {
  return {
    /*
          tableWrapper: {
            style: {
              display: 'table',
            },
          },
        denseStyle: {
            minHeight: '2px',
        },
        */
    table: {
      style: {
        // maxWidth: '85%',
        // marginLeft: '20px',
        // maxWidth: '400px', doesn't work ?
      },
    },
    headCells: {
      style: {
        // transform: 'translate(10px,-15px) rotate(-45deg)',
        // transform: 'translate(0px,30px)',
        // height: '100%',
        // position: 'absolute',
        fontSize: '120%',
        overflow: 'visible',
        // verticalAlign: 'bottom !important', // doesn't work
        marginTop: 'auto',
        /*
                zIndex: 200,
                webkitAlignItems: 'end !important',
                alignItems: 'end !important',
                alignItemsFlexStart: 'end !important',
                display: 'inline !important',
                // textAlign: 'left',
                 */
        // setting height in .rdt_TableHeadRow works, but setting height here
        //  makes the header content align vertically in the center which is terrible
        // height: '180px',        // TODO: FIX!!!!
        padding: 0,
        // border: '3px solid green',
        // paddingLeft: '8px', // override the cell padding for head cells
        // paddingRight: '8px',
      },
    },
    rows: {
      style: {
        color: 'black',
        minHeight: '0px', // override the row height    -- doesn't work, can only seem to do it from css
        padding: sizes.rowPadding,
        fontSize: sizes.rowFontSize,
        // height: '2px',
        // fontSize: '2px',
        // height: '3px',
        borderBottom: '1px solid #BBB',
      },
    },
    cells: {
      style: {
        minHeight: '0px', // override the row height
        // paddingLeft: '8px', // override the cell padding for data cells
        // paddingRight: '8px',
        padding: 0, //'0px 5px 0px 5px',
        borderRight: '1px solid #BBB',
      },
    },
  };
}

// const expandIcon    = <svg fill="currentColor" height="20" viewBox="0 -6 24 24" width="24" xmlns="http://www.w3.org/2000/svg"><path d="M8.59 16.34l4.58-4.59-4.58-4.59L10 5.75l6 6-6 6z"></path><path d="M0-.25h24v24H0z" fill="none"></path></svg>
// const collapseIcon  = <svg fill="currentColor" height="20" viewBox="0 -6 24 24" width="24" xmlns="http://www.w3.org/2000/svg"><path d="M7.41 7.84L12 12.42l4.59-4.58L18 9.25l-6 6-6-6z"></path><path d="M0-.75h24v24H0z" fill="none"></path></svg>
// const blankIcon     = <svg fill="currentColor" height="20" viewBox="0 -6 24 24" width="24" xmlns="http://www.w3.org/2000/svg" />
function SquishStuff() {
  // not using right now. wasn't fully working
  const [squishTo, setSquishTo] = useState(1);
  const tsquish = throttle((val) => {
    // console.log(`squish: ${squishTo} -> ${val}`);
    setSquishTo(val);
  }, 200);
  const squishChange = useCallback(tsquish, [squishTo, tsquish]);
}

function SquishSlider({setSquish}) {
  // not refreshing... work on later
  function preventHorizontalKeyboardNavigation(event) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
    }
  }

  function onChange(e, val) {
    // console.log('val: ', val);
    setSquish(val);
  }

  return (
      <Box /* sx={{ height: 300 }} */>
        <Slider
            // key={`slider-${squish}`}
            sx={{
              width: '60%',
              marginLeft: '15%',
              marginTop: '15px',
              // '& input[type="range"]': { WebkitAppearance: 'slider-vertical', },
            }}
            onChange={onChange}
            // onChangeCommitted={onChange}
            // orientation="vertical"
            min={0.01}
            max={2}
            step={0.1}
            // value={squish}
            defaultValue={1}
            aria-label="Squish factor"
            valueLabelDisplay="auto"
            onKeyDown={preventHorizontalKeyboardNavigation}
        />
      </Box>
  );
}

export function howToSaveStagedChanges(params) {
  return (
      <>
        <ol>
          <LI>
            {params.atlasWidget}
            {/*<PRE>{atlasJson}</PRE>*/}
          </LI>
          <LI>
            Create a new concept set or new version of an existing concept in
            the{' '}
            <a
                href="https://unite.nih.gov/workspace/module/view/latest/ri.workshop.main.module.5a6c64c0-e82b-4cf8-ba5b-645cd77a1dbf"
                target="_blank" rel="noreferrer">
              enclave concept set editor
            </a>.
          </LI>
          <LI>
            When you get to the screen for editing the new draft version, you
            will
            see
            a blue button labelled "Add Concepts" on the upper right.
            Click the down arrow, then select "Import ATLAS Concept Set
            Expression
            JSON" from the menu.
          </LI>
          <LI>
            Paste the JSON copied into your clipboard from VS-Hub earlier into
            the
            box, and
            click "Import Atlas JSON".
          </LI>
          <LI>Click the version on the left again.</LI>
          <LI>On the right, click the green "Done" button.</LI>
        </ol>
        <p>
          Return to this work later by saving or bookmarking <a
            href={urlWithSessionStorage()}
            target="_blank" rel="noreferrer">this link</a> (
          <Button
              onClick={() => {
                navigator.clipboard.writeText(
                    urlWithSessionStorage());
              }}
          >
            Copy to clipboard
          </Button>.)
          <br/>
          Best practice is to paste this URL in your lab notebook and annotate
          your work there as well.
        </p>
      </>
  );
}
