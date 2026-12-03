# Investigation workflow reorganization

Delivered December 2, 2026. Baseline: `256d2c5` on `showcase-ready`. This changes information architecture and workflow wiring. Shared palette, typography, branding, presentation sources and analytical comparison rules are retained.

## Audit and architecture

Before: twelve peer destinations (Command Center, Cases, Evidence Library, Interview Workstation, Comparison Lab, Timeline Analysis, Relationship Explorer, Source Coverage, Review Center, Reports & Exports, Audit & Integrity, Administration), plus a second casework screen with its own statements, comparison, timeline and sources/audit tabs. Evidence registration saved file metadata but had no contextual processing step. The separate cloud dialog generated a new case rather than processing the current evidence. A comparison source link opened legacy casework and lost the review queue context. Create case cloned Riverside's supplied sources/findings.

After:

| Level | Destinations |
| --- | --- |
| Global workspace | Home, All Cases |
| Active investigation | Case Overview, Evidence, Statements & Interviews, Analysis, Review Findings, Reports |
| Analysis perspectives | Statement Comparison (default), Timeline, Relationships, Source Coverage |
| System & governance | Audit & Integrity, Administration |

The sidebar has ten destinations. Analysis tools remain available through local secondary navigation and the command palette. Legacy DOM remains hidden as compatibility infrastructure for the existing validated state/report/export code; investigators no longer navigate to a competing casework interface. Presentation `showTab`/`showStatement` hooks target the consolidated screens.

## Consolidated workflows

- Home: recent investigations, resume/open/create, outstanding review and actual registered/processing/failed evidence counts.
- All Cases: search and sort the registry; status, evidence counts, review progress and activity; create/import/open actions.
- Case Overview: identification, description, inventory, statements, discrepancy/review counts, report readiness, activity and the next relevant action. Evidence → Processing → Analysis → Review → Reporting links are freely navigable. Labels derive from counts and recorded state; there are no invented completion percentages.
- Evidence: multiple file selection, drag/drop, typed notes, registration, preview/original-source access, individual/batch extraction, status and retry. Expandable options preserve anonymous speaker-label controls, forced PDF OCR and the original AWS recording sample. Registration stays local. Explicit processing uploads supported media/scans or extracts text through existing services and appends statements to the same case. Original files remain session-only; reattach after reload. A matching hash restores the existing evidence record rather than registering a duplicate.
- Statements & Interviews: source selection, playback, transcript, speaker uncertainty, timestamps, word confidence, notes, original links and expandable claims/processing metadata. Relevant comparisons are contextual; absent comparisons produce an explanation.
- Analysis: secondary navigation retains case, statement/finding selection and per-case screen positions where practical. Comparison inspection routes into Review Findings for decisions instead of maintaining two decision interfaces.
- Review Findings: case-scoped queue, all/reviewed/pending/context/confirmed/dismissed filters, paired quotations, decision, rationale, history, previous/next and next-pending actions. Opening a source records the originating case/view/finding and offers a return to it.
- Reports: readiness and outstanding work remain visible without blocking export; source inventory, quotations, decisions, rationale, statement notes, methodology, limitations and history. Print/PDF, HTML and JSON remain available.

## State and recovery

`workflow.js` contains the pure routing/progress and imported-evidence validation helpers. `app.js` remains the single source of case/review/evidence state. Navigation stores case and per-case selections separately under the normal or isolated demo workspace key. Updates to bundled samples preserve IDs and persist as validated overlays. Importing a different case with an existing ID restores a separate investigation instead of overwriting it. Evidence registries are validated and rebound to the restored case ID.

Processing captures its target case. Switching cases while it runs cannot redirect the result or steal active context. Removing/resetting the target safely discards its local result and releases the lock; it does not cancel an already submitted AWS job. Replacing or reprocessing sources invalidates the previous Bedrock comparison. Matching media is retained by source hash. Errors remain visible and failed inputs can be reattached/retried.

## Verification

| Suite / journey | Result |
| --- | --- |
| Node unit and HTTP regressions | 41 passed |
| Retained local ASR parser unit tests | 5 passed |
| Website regression | 62 checks passed |
| Product shared-state regression | 15 checks passed |
| A: create, register, process, inspect, real Bedrock compare, review, report export | Passed with two synthetic TXT sources and live processing endpoints |
| B: existing investigation resumes after reload | Passed |
| C: discrepancy → source → same finding/rationale | Passed |
| D: all four analysis perspectives retain investigation | Passed |
| E: evidence and review do not leak across investigations | Passed |
| F: product embedded in `/experience`, isolated review and JSON export | Passed in 27-check cinematic suite |
| G: cached offline review, decision, report | Passed |
| New workflow suite (A–E, G and responsive checks) | 24 checks passed |
| Recovery suite | 6 checks passed: bundled ID/background context, persisted overlay, clean-browser restore collision, evidence registry restore, reset unlock, typed-note preview |
| Recording workflow | Import, wrong-media rejection, matching attachment, review/source return, report/export passed |
| Slide deck | 59 checks passed |
| Standalone showcase | 37 checks passed |

No horizontal page overflow in the tested workflow at 1920, 1440, 1024, 390 and 320 pixels; website shell also tested at 768 and 375. Existing test selectors were migrated from removed legacy navigation to the consolidated screens; preserved state, provenance, playback, persistence, export, responsive, offline and presentation assertions remain covered.

Node coverage: `core.js` and new `workflow.js` 100% lines. Overall Node-only line coverage is 68.61% because live AWS/CLI paths are not instrumented by that unit run; browser tests are separate. No claim of 80% overall coverage is made.

## Screenshots

Actual baseline screenshots were captured from a clean archive of `256d2c5`; after screenshots use the completed build. All are under `qa/workflow/`.

- [Before Home](../qa/workflow/before-command.png) → [After Home](../qa/workflow/after-command.png)
- [Before Evidence](../qa/workflow/before-evidence.png) → [After Evidence](../qa/workflow/after-evidence.png)
- [Before Comparison](../qa/workflow/before-comparison.png) → [Analysis](../qa/workflow/after-analysis.png) / [Review Findings](../qa/workflow/after-reviews.png)
- [Case Overview](../qa/workflow/after-overview.png), [Statements](../qa/workflow/after-interviews.png), [Reports](../qa/workflow/after-reports.png)
- Journeys: `journey-a-report.png`, `journey-b-resume.png`, `journey-c-source.png`, `journey-d-analysis.png`, `journey-e-other-case.png`, `journey-f-embedded.png`, `after-offline-report.png`.

## Practical limits

- AWS extraction/comparison requires a running local server, network and valid Hub SSO permissions. Offline mode supports cached material, review and exports, not new AWS jobs.
- Browser evidence bytes are session-only. After reload, registered metadata/text/reviews remain; processing or original-file playback may require reattachment. PDF/Word originals download for inspection; media, images and TXT have in-app previews.
- This remains a local proof of concept with ten cases, ten statements per case, 25 MiB processing inputs and 100 registered evidence records. Existing browser audit history is editable and capped; this is not certified custody or multi-user DPS authentication.
- Timeline, relationships and coverage preserve their existing annotated data requirements. Their empty states do not invent events, entities or topics for raw transcripts.
- No independent accuracy acceptance claim, new evaluation dataset, model-tuning result, or transcript word-correction feature is part of this navigation delivery.
- Reset cannot recall an AWS job already submitted; the local result is discarded if its case/evidence was removed. Check the job before retrying an interrupted paid operation.

Re-run with Node and a Playwright installation: `npm test`, `python3 -m unittest discover -s tests -p 'test_local_asr.py'`, then set `PLAYWRIGHT_MODULE`, `CHROME_PATH` and `TRUSTORY_URL` for the browser scripts. `test:workflow` makes a small live Bedrock call; recovery tests use deterministic test responses. Screenshot baseline defaults to localhost:4194, after build uses `TRUSTORY_URL`.
