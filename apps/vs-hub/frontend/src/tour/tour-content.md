# VS-Hub tours

The content for VS-Hub's tours. The format is in-app-tour's `FORMAT.md` (in
the in-app monorepo, `packages/in-app-tour/`); what a `Change:` may say is in
`tourState.js` beside this file, and every `Anchor:` names a `data-tour-id`
written in the app.

## Comparing concept sets
- **TourMetadata:**
- **TourAbbr:** Comparing
- **Description:** Two concept sets from the N3C Recommended bundle, side by side: what they share, and why

### welcome

- **Title:** Comparing concept sets
- **Tour:** Comparing concept sets
- **Anchor:** none
- **Highlight:** none
- **Width:** 560
- **Description:**
  A **concept set** is the list of OMOP concepts (the codes for a drug, a
  condition or a measurement) that a study uses to find its patients. Two
  concept sets meant for the same thing often differ, and VS-Hub shows them
  side by side so you can see how.

  This tour compares two from N3C's **Recommended** bundle: *Casirivimab* and
  *Imdevimab*, the two antibodies given together as REGEN-COV for COVID-19.
  When you leave the tour, your own selection comes back.

### picking-sets

- **Title:** Choosing concept sets
- **Tour:** Comparing concept sets
- **Only:** page=OMOPConceptSets&codeset_ids=1000069182,1000020578
- **Action:** Selected Casirivimab (v2) and Imdevimab (v2) for you.
- **Anchor:** cset-picker
- **Description:**
  You choose concept sets here: type part of a name or a version ID, or open
  the list. Each one you pick joins the selection. The selection is part of
  the page's address, so a link to the page shows the same sets.

### selected-sets

- **Title:** The selection
- **Tour:** Comparing concept sets
- **Anchor:** selected-csets
- **Description:**
  Both sets are defined the same way: one **definition concept**, the drug's
  ingredient, with its descendants included. That one definition expands to
  43 concepts. Clicking a row here removes the set from the selection.

### related-sets

- **Title:** Related concept sets
- **Tour:** Comparing concept sets
- **Anchor:** related-csets
- **Description:**
  These are other concept sets that contain at least one of the same
  concepts: older versions of these two, and narrower sets written for one
  dose or route. Clicking a row adds it to the selection.

### cset-cards

- **Title:** What the author says
- **Tour:** Comparing concept sets
- **Anchor:** cset-card:1000069182
- **Description:**
  Each selected set has a card with its author's notes. Casirivimab's
  *Limitations* say that it "contains drug alone and in combination
  (primarily with imdevimab)". That is why the two sets overlap, as the
  comparison will show.

### comparison

- **Title:** Side by side
- **Tour:** Comparing concept sets
- **Change:** page=cset-comparison
- **Action:** Opened the comparison.
- **Anchor:** cset-column:1000069182
- **Description:**
  The comparison has a row for every concept in either set and a column for
  each set. A ✓ means the concept is in that set.
- **Beats:**
  1. definition
     - Description:
       An orange cell marked **D** is a definition concept: the one the author
       actually chose. Here it is the casirivimab ingredient. Everything
       nested under it is in the set as one of its descendants.
     - Anchor: concept:37003288
  2. shared
     - Description:
       A row checked in both columns is in both sets. These are the
       combination products, casirivimab with imdevimab: 18 of each set's 43
       concepts.
     - Anchor: concept:1537071
  3. only one
     - Description:
       A row checked in one column only is a single-drug product. Casirivimab
       120 mg/ml on its own is in Casirivimab's set and not in Imdevimab's.
     - Anchor: concept:37003289

### hierarchy

- **Title:** The hierarchy
- **Tour:** Comparing concept sets
- **Anchor:** column:concept-name
- **Spotlight:** column:levels-below, column:descendants
- **Description:**
  Rows are nested: each concept's descendants are indented under it, and
  the circle beside a name opens or closes them. **Levels below** and
  **Child / descendant concepts** say how much is underneath a row.

### counts

- **Title:** How much each concept is used
- **Tour:** Comparing concept sets
- **Anchor:** column:patients
- **Spotlight:** column:patients, column:records, column:drc
- **Description:**
  **Patients** and **Records** count use in N3C's data; small counts are
  rounded up to 20. **DRC** adds up the records of a concept and everything
  under it, so a row with no records of its own can still have a large DRC.

### hide-zero

- **Title:** Hiding unused concepts
- **Tour:** Comparing concept sets
- **Change:** hide=zeroRecord
- **Action:** Hid the concepts that have no records.
- **Anchor:** column:records
- **Description:**
  Some concepts here have no records at all: products that were never coded
  in N3C's data. Clicking the **Records** heading hides or shows them.

### options

- **Title:** Stats and options
- **Tour:** Comparing concept sets
- **Anchor:** show:stats-options
- **Description:**
  **Show stats and options** opens a table of concept groups (definition
  concepts, non-standard concepts, zero-record concepts and others) with how
  many of each are visible and hidden, and a button to hide or show each
  group.

### legend

- **Title:** The legend
- **Tour:** Comparing concept sets
- **Anchor:** show:legend
- **Description:**
  **Show legend** explains the symbols and colors in the concept set
  columns.

### second-pair

- **Title:** More than two
- **Tour:** Comparing concept sets
- **Change:** codeset_ids=534723944,1000038002
- **Action:** Added Cilgavimab and Tixagevimab to the comparison.
- **Anchor:** cset-column:534723944
- **Spotlight:** cset-column:534723944, cset-column:1000038002
- **Description:**
  You can compare any number of sets. These two, also from N3C Recommended,
  are the antibodies combined as Evusheld, and they share their combination
  products in the same way.
