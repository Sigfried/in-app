# LinkML symposium talk: BDCHM Explorer (2026-12-03)

10-minute talk, given mostly off the cuff. The abstract was titled "LinkML Explorer" and promised a general LinkML schema explorer. The talk showed BDCHM only. Below is the outline that was prepared, kept for reuse.

Live app: https://sigfried.github.io/dynamic-model-var-docs/ (tours: `?tour=ownership`, `?tour=inheritance`)

## Argument

- **Why containment matters.** Inheritance tells you what kinds of things a model has. Containment tells you how they fit together: what a record *is*, what's inside it, and what it hangs off of. Knowing that Condition and Procedure are both clinical records doesn't tell you where a Condition lives. It hangs off a Participant and a Visit, and that's what you need to load data, query it, or harmonize a study into it.
- **Why docs miss it.** Docs and diagrams handle inheritance well, because is-a is explicit in the schema and forms a tree. A class-ranged slot says two classes are connected, not which one contains the other. `Visit.associated_participant` and `Visit.year_range` look the same in the schema, but one points up and one points down.
- **What the generated docs show.** On the Visit page in the [generated BDCHM docs](https://rtiinternational.github.io/NHLBI-BDC-DMC-HM/), you can't tell that Visit belongs to Participant while TimePeriod is a fact about the Visit. The Usages section lists what refers to Visit, but not which direction the containment runs (ResearchStudy is an example).

## Demo sequence (by hand)

1. Draw Visit. Use its relation bar to add Participant (← left) and TimePeriod (→ right), then Condition.
   - Owners go on the left and what they own on the right. Every line starts at its slot row.
2. Help → Legend → Ownership rules. BDCHM doesn't use LinkML's has-part/part-of, so the direction comes from one default rule (a slot owns what it points at) and two hand-curated exception lists.
3. ⊞ Admin / Study, then ⊞ Clinical. These draw whole categories, and the shape of the model shows up with no manual placement.
4. ⊞ Observations / Measurements, for inheritance without losing containment.
   - Subclasses are drawn *inside* the parent's box: shared slots appear once, and each subclass's own slots sit under its colored header.
   - A line from a subclass's row takes that subclass's color.
   - A narrowed slot lands on the subclass header.
5. Copy link: every view is a URL.

## Gaps against the abstract (open work)

- **has-part/part-of isn't read from the schema** ([TASKS `schema-defined-ownership`](../TASKS.md)). The abstract says direction can come from has-part/part-of specifications. Today it comes only from the rules in [ownershipRules.ts](../../src/models/ownershipRules.ts). Next step: read has-part/part-of or `relational_role`.
- **Not yet general** ([TASKS `generalize-explorer`](../TASKS.md)). OMOP as a second schema was planned but not done. Another schema would need its own exception lists.

## Prior art, for Q&A

- **UML** has composition and aggregation diamonds, but someone has to write them in, and tools rarely use them to drive layout. Generated class diagrams, LinkML's included, are laid out by inheritance or by an automatic spread-out layout.
- **ER diagrams** show cardinality, not ownership.
- **EMF/Ecore** marks references with `containment: true`, and its tree editors show it. This is the closest prior art, but it's a tree view of instances, not a class diagram you can navigate.
- **XML Schema / JSON Schema** show containment through nesting, and lose anything that points across the tree.
- **LinkML `inlined` / `inlined_as_list`** is a hint about how data gets written out that often matches containment, so it's a possible second input to the rules. It hasn't been checked against BDCHM.
