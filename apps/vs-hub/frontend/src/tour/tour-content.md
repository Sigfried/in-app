# VS-Hub tours

The content for VS-Hub's tours. The format is in-app-tour's `FORMAT.md` (in
the in-app monorepo, `packages/in-app-tour/`); what a `Change:` may say is in
`tourState.js` beside this file, and every `Anchor:` names a `data-tour-id`
written in the app.

The tour uses the home page's example: four myocardial infarction concept
sets, lettered A–D in the order selected. Its counts come from
`cset_members_items` and `concepts_with_counts` (probed 2026-12-01): A has 63
concepts, B 48, C 137, D 106; 139 in all, 71 of them with no records.

## Comparing concept sets
- **TourMetadata:**
- **TourAbbr:** Comparing
- **Description:** Four myocardial infarction concept sets, side by side: what they share, where they differ, and why

### welcome

- **Title:** Welcome to VS-Hub
- **Tour:** Comparing concept sets
- **Anchor:** none
- **Highlight:** none
- **Width:** 560
- **Description:**
  A **concept set** is the list of OMOP concepts (the codes for a condition,
  a drug or a measurement) that a study uses to find its patients. Concept
  sets meant for the same thing often differ, and VS-Hub shows them side by
  side so you can see how.

  This tour compares four concept sets for **myocardial infarction**, the
  same four as the example on the home page. When you leave the tour, your
  own selection comes back.
- **Interactions:**
  - **next →** and **← back**, or the → and ← keys, move through the tour.
  - **⊞** beside the step counter lists every step; click one to jump there.
  - **✕** or **Esc** leaves the tour.

### picking-sets

- **Title:** Choosing concept sets
- **Tour:** Comparing concept sets
- **Only:** page=OMOPConceptSets&codeset_ids=369143650,673422393,944073846,952598834
- **Action:** Selected the four myocardial infarction concept sets for you.
- **Anchor:** cset-picker
- **Description:**
  You choose concept sets here: type part of a name or a version ID, or open
  the list. Each one you pick joins the selection. The selection is part of
  the page's address, so a link to the page shows the same sets.

### selected-sets

- **Title:** Selected concept sets table
- **Tour:** Comparing concept sets
- **Anchor:** selected-csets
- **Description:**
  Each selected concept set has a row here and is assigned a letter label
  (**A**, **B**, **C**, …) for as long as it stays selected. The letters are
  used for comparisons between each selected set and every set in this table
  and the one below; a later step explains them. Here A and B are VSAC's *Acute Myocardial Infarction*
  and *Myocardial Infarction*, C is N3C's *MYOCARDIAL INFARCTION*, and D is
  HCUP's *Acute myocardial infarction*.

  **Definition concepts** are those included explicitly in the concept set
  definition, and can have *include descendants* and *exclude* flags. They
  are the rules by which a concept set is expanded into the concept codes
  used in queries and phenotypes, counted in **Expansion concepts**. A lists
  all 63 of its concepts one by one. C lists three, each with everything
  under it in the hierarchy, and ends up with 137.
- **Interactions:**
  - Click a row to remove that set from the selection.

### related-sets

- **Title:** Related concept sets
- **Tour:** Comparing concept sets
- **Anchor:** related-csets
- **Description:**
  Every other concept set that shares at least one concept with the
  selection, many of them written for a narrower or broader idea of a heart
  attack.
- **Interactions:**
  - Click a row to add that set to the selection.

### similarity

- **Title:** How alike two sets are
- **Tour:** Comparing concept sets
- **Anchor:** similarity:A
- **Spotlight:** similarity:A, similarity:B, similarity:C, similarity:D, similarity:∪
- **Position:** block-end span-inline-start
- **Description:**
  Column **A** compares each row's concept set with set A, and so on to
  **D**; **∪** compares it with all four selected sets together. In each glyph the top bar is the row's set
  (red hatching) and the bottom bar the column's (blue); where they overlap,
  in the concepts both share, the hatching crosses on purple. Click a letter
  to sort the related sets with the most similar first.
- **Beats:**
  1. A against C
     - Description:
       Row A against column C: A's bar lies entirely inside C's, since all 63
       of A's concepts are in C, and C has 74 more. Hover over a glyph for the
       numbers.
     - Anchor: overlap:369143650:C
     - Spotlight: overlap:369143650:C

### cset-cards

- **Title:** What the authors say
- **Tour:** Comparing concept sets
- **Anchor:** cset-card:369143650
- **Description:**
  Below the tables, each selected set has a card with its letter and its
  author's notes. A's *Limitations*: it "excludes concepts that identify
  complications or chronic conditions". It is about the heart attack itself.
- **Beats:**
  1. C's card
     - Description:
       C's *Version intention* says the opposite: it follows the Charlson
       Comorbidity Index and takes in "old, current, and subsequent MIs". The
       comparison will show what that adds.
     - Anchor: cset-card:944073846

### click-to-compare

- **Title:** Opening the comparison
- **Tour:** Comparing concept sets
- **Anchor:** nav:cset-comparison
- **Description:**
  **Compare / author** lines up the selected sets concept by concept. The
  tour opens it next.

### comparison

- **Title:** Side by side
- **Tour:** Comparing concept sets
- **Change:** page=cset-comparison&expandAll=1
- **Action:** Opened the comparison, with every row expanded.
- **Anchor:** cset-column:369143650
- **Description:**
  The comparison has a row for each of the 139 concepts in any of the four
  sets, and a column for each set. A ✓ means the concept is in that set's
  expansion.
- **Beats:**
  1. a definition with descendants
     - Description:
       *Myocardial infarction* is one of C's three definition concepts, and
       one of D's. The **D** after the ✓ means *include descendants*:
       everything nested under this row is in the set too. B lists the same
       concept without **D**, and A leaves it out.
     - Anchor: concept:4329847
  2. listed one by one
     - Description:
       *Acute myocardial infarction* is in all four, for different reasons.
       A and B list it themselves, without **D**; D lists it with **D**; C
       has it only as a descendant of *Myocardial infarction*, so its cell
       is colored differently.
     - Anchor: concept:312327
  3. where the sets part
     - Description:
       *Old myocardial infarction* is in C and D only. A's card said it
       leaves out chronic conditions; C's said it includes old MIs. It is the
       most used concept here, recorded for about 579,000 patients.
     - Anchor: concept:314666
  4. a contradiction
     - Description:
       B lists this concept with **D**, but B's recorded expansion doesn't
       contain it, and its cell is marked to say so. Many sets, VSAC's among
       them, were imported or expanded with older vocabularies under rules
       that differ from VS-Hub's. The legend, next, explains each kind of
       cell.
     - Anchor: concept:604425

### legend

- **Title:** The legend
- **Tour:** Comparing concept sets
- **Change:** open=legend
- **Action:** Opened the legend.
- **Anchor:** panel:legend
- **Description:**
  The legend shows each kind of cell. The ✓ says whether a concept is in a
  set's expansion, the color whether its author listed it, and the letters
  after the ✓ are the author's flags: **D** to include descendants, **X** to
  exclude. ✕ closes it, and the legend button opens it again. On a wide screen
  you can also drag it by its title.

### hierarchy

- **Title:** The hierarchy
- **Tour:** Comparing concept sets
- **Change:** close=legend
- **Action:** Closed the legend.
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
  rounded up to 20. **DRC**, the descendant record count, adds up the
  records of a concept and everything under it, so a row with no records of
  its own can still have a large DRC.

### hide-zero

- **Title:** Hiding unused concepts
- **Tour:** Comparing concept sets
- **Change:** hide=zeroRecord
- **Action:** Hid the concepts that have no records.
- **Anchor:** column:records
- **Description:**
  71 of the 139 concepts have no records at all: codes never used in N3C's
  data, so differences among the sets there change nothing in that data.
  Clicking the **Records** heading hides or shows them.

### options

- **Title:** Stats and options
- **Tour:** Comparing concept sets
- **Anchor:** show:stats-options
- **Description:**
  **Show stats and options** opens a table of concept groups (definition
  concepts, non-standard concepts, zero-record concepts and others) with how
  many of each are visible and hidden, and a button to hide or show each
  group.
