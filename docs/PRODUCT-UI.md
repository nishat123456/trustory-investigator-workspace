# Investigator workspace redesign (December 2, 2026)

The 12 module workspaces were rebuilt on one shared design system and one state model. The case workspace (Statements / Comparison / Timeline / Sources & audit tabs) was restyled, not rebuilt. The presentation at `/experience` uses the same colour tokens.

Before and after screenshots of every module at 1440×900 are in `qa/ui-redesign/before/` and `qa/ui-redesign/after/`.

## Architecture change: one state model

Before, `modules.js` re-read `localStorage` with a hard-coded key and kept its own copy of the state. That caused three problems:

- The isolated demo workspace (`?workspace=demo`) showed the wrong data in every module.
- A decision made in one view could be overwritten by the other.
- Evidence registered in the Evidence Library was dropped the next time the case workspace saved. This was a real data-loss bug.

`app.js` now exposes the live state, and every module writes through the same validated, audited path:

| API | Purpose |
|---|---|
| `TruStory.state()` | Cases, reviews, active case, local evidence, persistence status |
| `TruStory.decide(caseId, findingId, decision)` | Records a decision and writes an audit entry |
| `TruStory.setRationale(...)` / `TruStory.setNote(...)` | Record the rationale or note; audited when committed |
| `TruStory.media(...)` / `TruStory.attachMedia(...)` | Session-only media, hash-checked against the transcription input |
| `TruStory.addEvidence(record)` | Registers local evidence; it now persists with the reviews |
| `TruStory.exportCase(id)` / `TruStory.openReport(id)` / `TruStory.selectCase(id)` | Existing export, report and case-selection paths |

The comparison logic in `core.js` is unchanged, and so is the decision schema (`unreviewed`, `needs-context`, `confirmed-difference`, `dismissed`).

## Design system

- **Tokens:** `design/tokens.css`, shared with the presentation.
  - Background `#F4F5F7`, workspace `#FFFFFF`, secondary surface `#F8F9FA`.
  - Navigation `#17212B`, hover `#222E3A`, selected `#2B3947`.
  - Primary text `#18212B`. Secondary text darkened to `#4F5B68`.
  - Metadata grey darkened from `#75808D` to `#6A7581`, because the original measures about 3.9:1 on the background, below AA for small text.
  - Borders `#DCE1E6` and `#C5CDD5`. Primary action `#285A8E`.
  - State colours: confirmed `#287052`, attention `#936B24`, discrepancy `#A34343`.
- **Type:**
  - Inter (variable, bundled locally) for the interface: 13.5px body, 24px workspace titles, 15px section headings, 15.5px transcript text.
  - IBM Plex Mono for IDs, timestamps and hashes, with tabular numerals throughout.
- **Components** (`design/product.css`, prefix `p-`):
  - Layout: workspace header, toolbar, search, field, section, summary strip, table (sticky header, selectable rows), split view with sticky inspector, metadata list.
  - Content: note, empty state, status mark, decision group, transcript segment, comparison pane, report document.
  - Controls: buttons (primary, secondary, quiet, danger).
- **Status is never conveyed by colour alone.** Each state has its own shape:
  - Not reviewed: a hollow ring.
  - Needs context: an amber triangle.
  - Difference confirmed: a red square.
  - Dismissed: a grey dash.

  Coverage uses a filled square for addressed, a diamond for differs and a ring for not addressed.
- **Geometry:** 4px base spacing, 4px radii, 1px borders. Shadows are used only on dialogs and the report page.
- **Motion:**
  - Hover transitions run in 140ms, and the navigation and dialog transitions in 220ms.
  - Nothing animates continuously.
  - All motion respects `prefers-reduced-motion` and the motion switch in settings.

## Module notes

| Module | What changed |
|---|---|
| Command Center | Compact summary strip; awaiting-review table; active-case summary; next actions derived from real state; recent activity. Every number is computed. |
| Cases | Searchable, sortable registry with review progress and last activity; case inspector; import and create. Fixed "Create case", which opened its dialog twice and logged the wrong audit text. |
| Evidence Library | Table-first registry with an inspector. Origin is labelled (fixture record, Transcribe input, extracted source, local file). Fixture placeholder IDs are shown as "not a file hash". The SHA-256 appears only when real. |
| Interview Workstation | Source list; media player with segment and word sync; transcript search; adjustable confidence threshold; source metadata (engine, job ID, input hash); reviewer notes. Waveform and confidence appear only when the data exists. |
| Comparison Lab | Findings list with status filter; aligned property table; side-by-side quotations with only the differing words highlighted and surrounding context; decision group with explanations; rationale; per-finding history; j/k navigation. Decisions save here. |
| Timeline Analysis | Explicit clock times plotted by source lane; table of all events with precision. Relative and unknown times are listed, not plotted. Recording offsets are kept separate. |
| Relationship Explorer | The decorative node graph is removed. Records are grouped by type, and relationships are shown in a table, each with its basis (annotated metadata, a finding's quotation, or a source reference). A statement says that links do not imply association. |
| Source Coverage | Topic-by-statement matrix distinguishing addressed, differs and not addressed. A note says that "not addressed" is not a contradiction. |
| Review Center | Status counts; queue table filterable by status, case and text; rationale column; rows open the finding in the Comparison Lab. |
| Reports & Exports | Formal document preview (summary, source inventory, findings with quotations and decisions, methodology, limitations, review history); section navigation; print layout that prints only the document; JSON export; export history. Formats that aren't implemented are not offered. |
| Audit & Integrity | Event ledger with type, case and text filters and a detail inspector. The fabricated "Investigator 01" actor is removed; events are attributed to "this browser session · no user identity is captured". What the log does and does not provide is listed explicitly. |
| Administration | Connections (AWS identity check only), local storage, a processing-capability table showing what is implemented and what is not, data retention, project information. No credentials are displayed. |

## Verification (December 2, 2026)

- `npm test`: 37/37.
- `tests/product.cjs` (new): 15/15. Covers:
  - All 12 modules render.
  - A Lab decision is shared with the case workspace and the audit log.
  - The rationale survives a reload.
  - The Review Center reflects the decision.
  - j/k navigation.
  - Registered evidence survives a later save (the data-loss fix).
  - The report contains the decision, rationale and limitations.
  - JSON export.
  - The audit log has no fabricated actor.
  - The navigation collapse persists.
  - No console errors or CSP violations.
  - In the demo workspace, media is hash-verified and words are flagged.
- `tests/website.cjs`: 85/85. Six assertions were updated. Five matched the removed uppercase kicker text and now match the module heading. One matched the old toast wording, which now says more precisely that fixture IDs are placeholders.
- `tests/showcase.cjs`: 37/37.
- `tests/experience.cjs`: 27/27.
- Responsive checks at 1920×1080, 1440×900, 1024×768, 390×844 and 320 width: no horizontal page overflow in any module. Dense tables scroll inside their own container on phones.

## Accessibility findings

- **Done:**
  - Visible focus rings.
  - Table headers with `scope`.
  - Selectable rows are focusable and open with Enter or Space.
  - Inspectors and lists have labels.
  - The decision control is a native radio group inside a `fieldset`.
  - Status marks combine shape and text.
  - Metadata contrast raised to AA.
  - Reduced-motion support.
- **Not done:** an automated accessibility audit (axe or similar) or a screen-reader pass. Treat WCAG 2.2 AA conformance as unverified.

## Known limitations and remaining work

- Transcript correction (confirm, correct or mark a word inaudible without overwriting the original) is not built. Notes are the only correction path.
- There is no authentication or role-based access. The audit log is browser-local and editable.
- The case workspace tabs (`app.js`) were restyled, not rebuilt. They still use the older component markup alongside the new module components.
- Some `styles.css` rules for the case workspace remain and overlap with the token layer. Consolidating them is follow-up work.
- Lucide icons are loaded from the vendored script and drawn at runtime.
