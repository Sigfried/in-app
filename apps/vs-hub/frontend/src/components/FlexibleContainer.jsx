import React, {useState, useRef, useEffect, useContext} from "react";
import {once} from "lodash";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import Draggable from "react-draggable";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { setPanelShown, useShownPanels } from "../state/panelStore";
import { TourContext } from "@sigfried/in-app-tour";
import { SHEET, useMedia } from "./mobileQueries";
// import zIndex from "@mui/material/styles/zIndex";

export function ErrorAlert(props) {
  const {msg, err} = props;
}

const itemContent = once(() => {
  let stackTop = 0;
  let stack = [];
  const STARTING_ZINDEX = 1000;     // FlexibleContainers will increment from here

  function stackAdd(props) {
    if (stackTop < 0) {
      // not sure why this was getting negative
      stackTop = 0; // 2 is the minimum number of items in a stack
    }
    let stackPosition = stack.findIndex(d => d === props.id);
    if (stackPosition > -1) {
      // console.warn(`${id} already at stack [${stack.join()}][${stackPosition}]`);
    } else {
      stack.push(props.id);
      stackTop++;
      stackPosition = stackTop;
    }
    return stackPosition;
  }
  function stackPutOnTop(props) {
    stack = stack.filter(d => d !== props.id);
    stack.push(props.id);
    stackTop++;
    return stackTop;
  }
  function showButton(props) {
    let { title, position, children, countRef, hideShowPrefix=false, closeAction=()=>{},
      setDisplay, startHidden=true, hideTitle, style, buttonStyle, openOnly=false,
      compact=false, shortTitle} = props;

    style = { ...buttonStyle, display: "inline-block", };
    return (
        <Button
            data-tour-id={`show:${props.id}`}
            sx={compact
              ? { ...style, minWidth: 44, minHeight: 44, flex: "0 0 auto", px: 1.25, mr: { xs: 0, sm: "4px" } }
              : { ...style, marginRight: "4px" }}
            aria-label={compact && shortTitle ? `Show ${title}` : undefined}
            variant="contained"
            color="primary"
            onClick={() => {
              countRef.current.n++;
              countRef.current.z++;
              setDisplay("shown");
            }}
        >
          {compact && shortTitle ? shortTitle
              : <>{hideShowPrefix ? '' : 'Show '}{title}</>}
        </Button>
    );
  }
  function showContent(props) {
    let { title, position, children, countRef, closeAction=()=>{}, zIndex, setZIndex,
      stackPosition, draggableRef, setDisplay, hideTitle, style, } = props;

    const closeFunc = (() => {
      countRef.current.n--;
      stack = stack.filter(d => d !== props.id);
      stackTop--;
      stackPosition = stackTop;
      setDisplay("hidden");
      closeAction();
      // Remove event listener on cleanup
      document.removeEventListener('keydown', handleKeyDown);
    });
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        // console.log({stack, stackTop, stackPosition, zIndex})
        closeFunc();
        // console.log({stack, stackTop, stackPosition, zIndex})
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    const getZIndex = (stackPos = stackPosition) => {
      // console.log(stackPos, zIndex);
      return STARTING_ZINDEX + stackPos + (zIndex || 0);
    }

    style = {
      // zIndex: countRef.current.z,
      zIndex: getZIndex(), // zIndex can get updated by stackPutOnTop
      position: "absolute",
      backgroundColor: "#EEE",
      border: "2px solid green",
      minWidth: "200px",
      minHeight: "300px",
      maxWidth: "95%",
      // display: "flex",
      // flexDirection: "column",
      overflow: "scroll!important",
      ...style,
    };
    const displayedContent = (
        <Box
            ref={draggableRef}
            data-tour-id={`panel:${props.id}`}
            sx={style}
        >
          <div className="handle" data-testid={`flexcontainer-${props.id}`} style={{display: 'flex', flexDirection: 'row', cursor: "move", }}>
            {/*[{stack.join(', ')}][{stackPosition}]*/}
            {
              hideTitle ? null : <span style={{padding: '10px 3px 3px 10px'}}><strong>{title}</strong></span>
            }
            <IconButton onClick={closeFunc} sx={{
              marginLeft: 'auto',
              // position: "absolute", right: 0
            }}>
              <CloseIcon />
            </IconButton>
          </div>
          {children}
        </Box>
    );
    return (
        <Draggable
            onStart={(evt) => {
              // console.log(evt.target.tagName, evt, draggableRef.current);
              if (evt.target.tagName === 'DIV') {
                // if tagName is path or svg, they're just trying to close the container, so don't do anything.
                const stackPos = stackPutOnTop(props);
                setZIndex(z => {
                  // let zIndexNew = (z || 0) + (stackPos || 0); // (z || 0) + (stack||([1,2,3,4,5].length)));
                  let zIndexNew = getZIndex(stackPos);
                  draggableRef.current.style.zIndex = zIndexNew;
                  // console.log(z, stackPos, zIndexNew);
                })
              }
              return null;
            }}
            nodeRef={draggableRef}
            handle=".handle"
            defaultPosition={{
              x: position.x + (stackPosition) * 50,
              y: position.y + (stackPosition) * 50
            }}
        >
          {displayedContent}
        </Draggable>
    );
  }
  return [showButton, showContent, stackAdd, ];
});

/*
 * The small-screen form of a panel: a full-width sheet at the bottom of the
 * screen, with a title bar that stays put and a 44px close button. Not
 * draggable. Tapping outside it closes it, so only one is open at a time.
 */
function PanelSheet({id, title, stackPosition, onClose, children}) {
  // the tour points at sheets and drives them: no backdrop, and leave it room
  const touring = (useContext(TourContext)?.tourIndex ?? null) !== null;
  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });
  // above the app bar (1100); MUI dialogs opened from a sheet still cover it
  const zIndex = 1200 + stackPosition;
  // Rendered in place, not portaled to body: the tour's CSS anchor positioning
  // needs the panel to come before the tour card in the document.
  return (
      <>
        {!touring && <Box data-testid="panel-sheet-backdrop" onClick={onClose}
                          sx={{position: 'fixed', inset: 0, zIndex, bgcolor: 'rgba(0,0,0,.35)'}}/>}
        <Box
            className="panel-sheet"
            data-tour-id={`panel:${id}`}
            role="dialog"
            aria-label={typeof title === 'string' ? title : undefined}
            sx={{
              position: 'fixed', left: 0, right: 0, zIndex,
              // in a tour, leave the bottom of a phone screen to the tour card
              ...(touring ? {top: 64, maxHeight: '45dvh'} : {bottom: 0, maxHeight: '80dvh'}),
              width: '100%', boxSizing: 'border-box',
              overflow: 'auto', overscrollBehavior: 'contain',
              backgroundColor: '#EEE', borderTop: '2px solid green',
              borderRadius: touring ? '0 0 12px 12px' : '12px 12px 0 0',
              boxShadow: '0 -4px 16px rgba(0,0,0,.25)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
        >
          <Box data-testid={`flexcontainer-${id}`}
               sx={{
                 position: 'sticky', top: 0, zIndex: 2, bgcolor: '#EEE',
                 display: 'flex', alignItems: 'center', gap: 1,
                 minHeight: 48, pl: 1.5, pr: 0.5, borderBottom: '1px solid #ccc',
               }}>
            <strong>{title}</strong>
            <IconButton onClick={onClose} aria-label="Close"
                        sx={{marginLeft: 'auto', width: 44, height: 44, flex: '0 0 auto'}}>
              <CloseIcon />
            </IconButton>
          </Box>
          {children}
        </Box>
      </>
  );
}

export function FlexibleContainer(props) {
  let { startHidden=true, openOnly=false, id, } = props;
  if (typeof(id) === 'undefined') {
    throw new Error("all containers need an ID");
  }
  // Open/closed lives in panelStore so the tour can open a panel too. Opened
  // on mount if it starts shown; closed on unmount, as with local state.
  // `mounted` covers the first render, before the effect has opened it.
  const mounted = useRef(false);
  const display = (useShownPanels().includes(id) || (!startHidden && !mounted.current))
    ? "shown" : "hidden";
  const setDisplay = (d) => setPanelShown(id, d === "shown");
  useEffect(() => {
    mounted.current = true;
    if (!startHidden || openOnly) setPanelShown(id, true);
    return () => setPanelShown(id, false);
  }, [id]);
  const draggableRef = useRef(null);
  const [zIndex, setZIndex] = useState(); // this is just to force render on zindex change

  const [showButton, showContent, stackAdd, ] = itemContent();
  const compact = useMedia(SHEET);

  if (compact) {
    const shown = display === "shown" || openOnly;
    const close = () => {
      setDisplay("hidden");
      props.closeAction?.();
    };
    // the button stays while the sheet is open, so the toolbar doesn't reflow
    return (
        <>
          {!openOnly && showButton({...props, compact, setDisplay, setZIndex})}
          {shown && (
              <PanelSheet id={id} title={props.title} onClose={close}
                          stackPosition={stackAdd(props)}>
                {props.children}
              </PanelSheet>
          )}
        </>
    );
  }

  if (display === "hidden" && !openOnly) {
    return showButton({...props, setDisplay, setZIndex});
  } else if (display === "shown" || openOnly) {
    const stackPosition = stackAdd(props);
    return showContent({...props, draggableRef, setDisplay, stackPosition, zIndex, setZIndex,})
  }
}