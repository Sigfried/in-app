// Media queries for where the comparison page's one layout has to differ.
// Desktop (wide, mouse) matches none of them.
import useMediaQuery from '@mui/material/useMediaQuery';

export const NARROW = '(max-width: 599.95px)';
// where a draggable panel doesn't fit: phones, either way up, and small tablets
export const SHEET = `${NARROW}, (pointer: coarse) and (max-width: 899.95px), (pointer: coarse) and (max-height: 500px)`;
export const TOUCH = '(pointer: coarse)';

export const useMedia = (query) => useMediaQuery(`@media ${query}`, {noSsr: true});
