/*
 * todo's
 *  todo: 1. Siggie was going to add some sort of Table here
 * */
import React, {useCallback, useEffect, useState, useRef} from 'react';
import {Autocomplete, TextField} from '@mui/material';
import {useNavigate} from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import {Link, useLocation} from 'react-router-dom';
import {NEW_ISSUE_URL, SUPPORT_EMAIL} from '../env';
import {useDataCache} from '../state/DataCache';
import {useDataGetter} from '../state/DataGetter';
import {
  useSearchParamsState,
  useSessionStorage,
} from '../state/StorageProvider';
import {useCodesetIds, resetReducers} from '../state/AppState';
import {isEmpty} from 'lodash';
import {CLICK, IS_TOUCH} from '../utils';

export function BundleSelector({bundles}) {
  const navigate = useNavigate();
  const [selectedBundle, setSelectedBundle] = useState(null);

  if (isEmpty(bundles)) {
    return null;
  }

  const handleOptionSelect = (event, selectedOption) => {
    setSelectedBundle(selectedOption?.value || null);
  };

  return (
      <div>
        <Autocomplete
            style={{width: '100%', maxWidth: 400, marginBottom: '10px'}}
            options={bundles.map(b => ({label: b, value: b}))}
            renderInput={(params) => <TextField {...params}
                                                label="Choose a bundle"/>}
            onChange={handleOptionSelect}
        />
        {selectedBundle && (
            <div style={{display: 'flex', gap: '10px'}}>
              <Button
                  variant={'contained'}
                  onClick={() => navigate(`/BundleReport?bundle=${encodeURIComponent(selectedBundle)}`)}
              >
                View report
              </Button>
            </div>
        )}
      </div>
  );
};

export function AboutPage() {
  // const {codeset_ids=[], all_csets=[], cset_data={}} = props;
  // const {data_counts=[], } = cset_data;
  //
  // const rowData = data_counts.map(
  //     line => {
  //       line = line.map(d => cfmt(d));
  //       const [Message, ConceptSetNames, CodesetIds, Concepts] = line;
  //       return {Message, ConceptSetNames, CodesetIds, Concepts};
  //     }
  // )
  const dataCache = useDataCache();
  const dataGetter = useDataGetter();
  const ss = useSessionStorage();
  const sp = useSearchParamsState();
  const loadCSetsRef = useRef(null);
  const location = useLocation();
  const {search} = location;  // querystring for passing along to page links
  const [bundles, setBundles] = useState(null);

  useEffect(() => {
    (async () => {
      if (bundles) {
        return;
      }
      try {
        const _bundles = await dataGetter.axiosCall('get-bundle-names',
            {sendAlert: false});
        setBundles(_bundles);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    })();
  });

  console.log(loadCSetsRef);
  return (
      <div className="about-page" style={{margin: '15px 30px 15px 40px'}}>
        <TextH1>About VS-Hub</TextH1>
        <TextBody><VsHubDescription/></TextBody>
        <TextBody>
          This <a href="https://youtu.be/EAwBZUiNUUk?t=2130">demo video</a> from
          the October 31, 2022 N3C Forum introduces TermHub. The app has
          changed since the video was made.
        </TextBody>

        <TextH1>Bug reports & feature requests</TextH1>
        <TextBody>
          If you encounter a bug or a poor user experience issue, or have a
          feature request in mind, I would love to hear from you: open a GitHub
          issue or write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </TextBody>
        <TextBody>
          {/*<p><Button variant={"outlined"}>*/}
          <Button variant={'contained'}
                  href={NEW_ISSUE_URL}
                  target="_blank" rel="noreferrer"
          >
            Create an issue
          </Button>
        </TextBody>

        <TextH1>View / download N3C recommended concept sets</TextH1>
        <TextBody>
          <Button to="/BundleReport?bundle=N3C Recommended"
              // to="/N3CRecommended"
                  variant={'contained'}
                  component={Link}
                  style={{margin: '7px', textTransform: 'none'}}
          >
            N3C Recommended
          </Button>
          <Button to="/N3CComparisonRpt"
                  variant={'contained'}
                  component={Link}
                  style={{margin: '7px', textTransform: 'none'}}
          >
            N3C Recommended comparison after vocab changes
          </Button>
        </TextBody>

        <BundleSelector bundles={bundles}/>

        <TextH1>How to's</TextH1>
        <TextH2>How to: Fix the app if it's acting weird</TextH2>
        <ol>
          <LI>Try: Refreshing the page</LI>
          <LI>
            Try purging application state (by {IS_TOUCH ? 'tapping' : 'clicking'} here, or if you can't get
            to this page, open chrome(or
            other browser console, and
            enter <code>localStorage.clear()</code> and <code>sessionStorage.clear()</code>): <Button
              variant={'contained'}
              // onClick={() => queryClient.removeQueries()}
              onClick={() => {
                dataCache.clear();
                localStorage.clear(); // mostly redundant with above, which only clears dataCache items
                if (loadCSetsRef.current) loadCSetsRef.current.value = '';
                sessionStorage.clear();
                resetReducers();  // will reset sessionStorage reducers to initial state
              }}
          >
            Clear application state
          </Button>
          </LI>
          <LI>File a report: <a href={NEW_ISSUE_URL} target="_blank"
              rel="noopener noreferrer">GitHub issue</a> or <a
              href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></LI>
        </ol>
        <TextH2>How to: Load a set of concept sets</TextH2>
        <LoadCodesetIds loadCsetsRef={loadCSetsRef}/>

        <TextH1>Debug / explore application data</TextH1>
        <TextBody>
          <Button
              to={`/view-state${search ? search : ''}`}
              variant={'contained'}
              component={Link}
              style={{margin: '7px', textTransform: 'none'}}
          >
            View state
          </Button>

          {/* not keeping usage logs now, I don't think
          <Button
              to={`/usage${search ? search : ''}`}
              variant={'contained'}
              component={Link}
              style={{margin: '7px', textTransform: 'none'}}
          >
            Usage report
          </Button>
          */}
        </TextBody>

      </div>
  );
}

function LoadCodesetIds(props) {
  let {containingPage, loadCsetsRef} = props;
  const didntGetRef = useRef(null);
  loadCsetsRef = loadCsetsRef || didntGetRef;
  let [codeset_ids, codesetIdsDispatch] = useCodesetIds();
  const navigate = useNavigate();
  const [localCodesetIds, setLocalCodesetIds] = useState(codeset_ids);
  // [VSAC] Acute Myocardial Infarction (AMI), [VSAC] Myocardial Infarction,
  //  MYOCARDIAL INFARCTION (N3C Recommended), [HCUP] Acute myocardial
  //  infarction: three outside sources against N3C's, partly overlapping
  const testCodesetIds = [369143650, 673422393, 944073846, 952598834];
  if (isEmpty(codeset_ids)) {
    codeset_ids = localCodesetIds;
  }

  const handleCodesetIdsTextChange = useCallback((evt) => {
    const val = evt.target.value;
    const cset_ids = val.split(/[,\s]+/).filter(d => d.length);
    setLocalCodesetIds(cset_ids);
  }, []);

  return (
      <div className="load-codeset-ids" style={{margin: '15px 30px 15px 40px'}}>
        <TextBody>
          You can add concept sets one at a time
          {containingPage === 'OMOPConceptSets'
              ? ' in the dropdown above, '
              : <> on the <Link to="/OMOPConceptSets">Select value sets</Link> page, </>}
          or paste several IDs here.
          <Button style={{display: 'inline-block'}} variant="text"
                  className="example-csets-button"
                  onClick={(evt) => {
                    setLocalCodesetIds(testCodesetIds);
                    if (loadCsetsRef.current) {
                      loadCsetsRef.current.value = testCodesetIds.join(' ') +
                          ' ';
                    }
                  }}
          >
            Use myocardial infarction example concept sets.
          </Button>
        </TextBody>
        <TextField fullWidth multiline
                   label={codeset_ids.length
                       ? ''
                       : 'Enter concept set IDs separated by spaces, commas, or newlines and ' + CLICK.toLowerCase() + ' the button below'}
                   onChange={handleCodesetIdsTextChange}
                   defaultValue={codeset_ids.join(', ')}
                   inputRef={loadCsetsRef}
        >
        </TextField>
        {
          codeset_ids.length
              ? <Button
                  style={{margin: '7px', textTransform: 'none'}}
                  variant={'contained'}
                  onClick={(evt) => {
                    codesetIdsDispatch({
                      type: 'set_all',
                      codeset_ids: localCodesetIds,
                    });
                    // the dispatch has already put codeset_ids in the query string.
                    // Lands on the selection page (a no-op move from the home page)
                    navigate({pathname: '/OMOPConceptSets', search: window.location.search});
                  }}
              >
                Load concept sets {localCodesetIds.join(', ')}
              </Button>
              : null
        }
      </div>
  );
}

/*
function HelpWidget(props) {
  const {doc} = props;
  if (doc === 'legend') {
    return <Legend />;
  }

}
const WINDOW_OPEN_OPTIONS = {
  spec: {
    width: 100, /* window width * /
    height: 900, /* window height * /
  },
  // transform: 'scale(0.8)',
  top: 20,
  left: window.innerWidth - 250,
};
function HelpButton(props) {
  const {doc, windowOptions} = props;
  // const options = windowOptions ?? WINDOW_OPEN_OPTIONS;
  const options = WINDOW_OPEN_OPTIONS;
  const url = `/help?doc=${doc}`;
  const [handleWindowOpen, newWindowHandle] = useOpenInWindow(url, options);
  console.log({newWindowHandle});
  if (doc === 'legend') {
    return <Button onClick={handleWindowOpen}>Show legend</Button>;
  }
}
*/

/*
function LegendButton(props) {
return (
    <po.Popover>
      <po.PopoverTrigger sx={{float:'right'}}>Display legend</po.PopoverTrigger>
      <po.PopoverContent className="Popover legend" >
        <po.PopoverHeading>Legend</po.PopoverHeading>
        <Legend/>
        <po.PopoverClose>Close</po.PopoverClose>
      </po.PopoverContent>
    </po.Popover>)
}
function TestPop(startOpen=false) {
  const [open, setOpen] = useState(startOpen);
  return (
      <div className="App">
        <h1>Floating UI — Popover</h1>
        <po.Popover open={open} onOpenChange={setOpen}>
          <po.PopoverTrigger onClick={() => setOpen((v) => !v)}>
            My trigger
          </po.PopoverTrigger>
          <po.PopoverContent className="Popover">
            <po.PopoverHeading>My popover heading</po.PopoverHeading>
            <po.PopoverDescription>My popover description</po.PopoverDescription>
            <po.PopoverClose>Close</po.PopoverClose>
          </po.PopoverContent>
        </po.Popover>
      </div>
  );
}
*/
export const TextBody = (props) => (
    <Typography variant="body2" color="text.primary" gutterBottom>
      {props.children}
    </Typography>
);
export const TextBold = (props) => (
    <Typography
        sx={{fontWeight: 'bold'}}
        variant="body2"
        color="text.primary"
        gutterBottom
    >
      {props.children}
    </Typography>
);
export const TextH1 = (props) => (
    <Typography
        variant="h5"
        color="text.primary"
        style={{marginTop: '30px'}}
        gutterBottom
    >
      {props.children}
    </Typography>
);
export const TextH2 = (props) => (
    <Typography
        variant="h6"
        color="text.primary"
        style={{marginTop: '5px'}}
        gutterBottom
    >
      {props.children}
    </Typography>
);
export const LI = (props) => (
    <li>
      <Typography
          variant="body2"
          color="text.primary"
          style={{marginTop: '5px'}}
          gutterBottom
      >
        {props.children}
      </Typography>
    </li>
);
export const PRE = (props) => (
    <Typography
        variant="pre"
        color="text.primary"
        style={{
          marginTop: '5px',
          display: 'block',
          unicodeBidi: 'embed',
          fontFamily: 'monospace',
          whiteSpace: 'pre',
        }}
        gutterBottom
    >
      {props.children}
    </Typography>
);

export function VsHubDescription() {
  return (
      <>
        VS-Hub is a serverless demo of <a
          href="https://github.com/jhu-bids/TermHub">TermHub</a>, a tool for
        comparing, analyzing, and authoring concept sets in the N3C Enclave. It
        runs entirely in your browser, over a partial export of N3C data: the
        475 concept sets in N3C's curated bundles (N3C Recommended, drug
        classes, COVID measures, and others), up to three versions each, with
        their concepts and aggregate patient counts. The data contain no PHI.
        Nothing here writes back to the Enclave. TermHub itself is no longer
        online; its README explains why.
      </>
  );
}

export function BlankSearchIntro() {
  return (
      <div className="home-intro">
        <div style={{paddingBottom: '20px', paddingLeft: '20px'}}>
          <h1>Welcome to VS-Hub</h1>
          <p style={{paddingLeft: '12px', paddingRight: '130px'}}>
            <VsHubDescription/>
          </p>
          <h2>Within VS-Hub you can:</h2>

          <div style={{paddingLeft: '12px', paddingRight: '130px'}}>
            <p>
              <strong>SELECT VALUE SETS</strong>
            </p>
            <ul>
              <LI>
                Find concept sets by name or ID and select them for comparison.
              </LI>
              <LI>
                See related concept sets that share concepts with your
                selection, and how much each one overlaps it.
              </LI>
              <LI>
                Then go to <strong>Compare / author</strong> to see the
                selected sets side by side.
              </LI>
            </ul>
            <LoadCodesetIds containingPage="OMOPConceptSets"/>

            <p>
              <strong>COMPARE / AUTHOR</strong>
            </p>
            <ul>
              <LI>
                Compare the selected concept sets concept by concept, laid out
                in the vocabulary hierarchy, with each set's definition
                (descendants, exclusions) and expansion.
              </LI>
              <LI>
                Add and remove concepts to make a new version of a concept set,
                and copy it as ATLAS JSON.
              </LI>
              <LI>Download the comparison as CSV or TSV.</LI>
            </ul>

            <p>
              <strong>ADD CONCEPTS</strong>
            </p>
            <ul>
              <LI>
                Search concepts by name, or paste concept IDs, and add them to
                the comparison alongside the selected sets.
              </LI>
            </ul>

            <p>
              <strong>HELP / ABOUT</strong>
            </p>
            <ul>
              <LI>
                Learn more about VS-Hub, see the <Link to="/about">how-to
                section</Link>, and browse reports on N3C Recommended and other
                bundles.
              </LI>
              <LI>
                Report a bug or a poor user experience, or request a feature,
                with a <a href={NEW_ISSUE_URL} target="_blank"
                          rel="noopener noreferrer">GitHub issue</a> or
                at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
              </LI>
            </ul>
          </div>
          {/* Copyright notice */}
          {/* in the flow, not fixed: a fixed footer covered the page
              once its text wrapped on narrow screens */}
          <footer style={{
            marginTop: '30px',
            padding: '10px 0',
            borderTop: '1px solid #eee'
          }}>
            VS-Hub demo &#169; 2026 Sigfried Gold.
            Based on <a href="https://github.com/jhu-bids/TermHub">TermHub</a>{' '}
            &#169; 2023&ndash;2024 Johns Hopkins University.
          </footer>
        </div>
      </div>
  )
}
