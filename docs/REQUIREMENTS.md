# Requirements Check

Audit date: November 22, 2026. Overall status: complete connected local-first product demo and presentation layer; not a completed or accepted DPS PoC.

## Sources Reviewed

1. `DPS Interrogation Statement Analysis Tool PoC TruStory.docx`, scope creation date June 9, 2025, sections 2.1-2.6 and 3.1. Local file: `/Users/mmnishat/Downloads/Outside Project/AI Innovation Hub Fall 2026/AI Innovation Hub Fall Use Cases (so far)/DPS Interrogation Statement Analysis Tool PoC TruStory.docx`.
2. `TruStory - Student Project Proposal.docx`, dated September 8, 2026, solution, evaluation, timeline and team responsibilities. Local file: `/Users/mmnishat/Downloads/Outside Project/AI Innovation Hub Fall 2026/TruStory - Student Project Proposal.docx`.
3. `MS Innovation Hub Onboarding and Best Practices Guide v2.0.docx`, May 2026 version, environment, data and documentation guidance. Local file: `/Users/mmnishat/Downloads/Outside Project/AI Innovation Hub Fall 2026/MS Innovation Hub Onboarding and Best Practices Guide v2.0.docx`.

These are the available local scope documents, not proof that no later amendment exists. Older notes that combine TruStory with DeepTrace/manipulation detection are superseded for this checklist. TruStory concerns cross-statement comparison, not deepfake detection or credibility scoring.

## Implementation Mapping

Statuses below incorporate November 22 engineering verification: 23 unit/server tests, 79 product browser checks, 59 presentation checks and 25 showcase checks passed. Browser verification is not DPS acceptance, source approval or scientific validation. See `../qa/REPORT.md` for the exact checks and limitations.

| Requirement | Current status | Remaining work |
| --- | --- | --- |
| Public/synthetic data only; up to 10 PoC test cases | Four browser demo cases bundled; 10-case import cap in source | Confirm source approval; create recording-backed cases and a genuine test set |
| Upload video and extract audio | Local media attachment/playback only | Implement processing ingestion and audio extraction; test MP4/MOV inputs |
| Speech-to-text with timestamps | Missing; bundled text and cues are supplied in advance | Integrate local ASR and validate timestamps against recordings |
| Speaker labels where determinable | Labels are supplied manually | Implement/evaluate speaker handling and explicitly mark uncertainty |
| Multiple transcripts, written statements and notes per case | Structured JSON model and local multi-statement review workflow tested | Support or document PDF/Word ingestion expected by the data table |
| NLP inconsistency/contradiction/thematic comparison | Missing; exact annotated event/property comparisons only | Extract claims from raw text and evaluate model-based comparison with human-reviewed labels |
| Structured source-linked comparison report | Candidate links and JSON export tested | Verify correctness against original recordings; confirm investigator-facing report format with DPS |
| Case management and human review interface | Connected Command Center, case library, evidence, interview, comparison, timeline, relationship, coverage, review, reporting, audit and administration modules; case selection, notes, decisions, persistence, keyboard tabs, offline reload and seven responsive sizes tested | Complete independent accessibility/performance audit and investigator feedback |
| Advisory only; no credibility, behavioral or polygraph scoring | Current UI/engine follows this boundary | Preserve through future model integration; verify all output paths |
| Audit all uploads, processing and report generation | Partial editable browser history, capped at 200 entries per case | Establish DPS handling protocol and complete durable event coverage; demonstrate no gaps |
| Access limited to designated DPS staff | Not implemented; localhost demo has no user authentication | Define authorized showcase access separately; implement and test access controls for DPS use |
| No permanent recording/transcript retention | Media is session-only; browser text/reviews persist until cleared | Document/enforce closeout deletion, including downloads and other copies |
| No production/live-case or external law-enforcement database integration | Current build stays outside those integrations | Keep the PoC boundary explicit |
| AWS sandbox setup | Temporary SSO and app identity check verified in us-east-1; cloud processing off | Approve any paid services, verify budget controls and IAM boundaries before deployment; see AWS.md |
| Closeout documentation/repository finalization | Private repo recorded created November 16; setup, data, requirements, AWS/cost and QA documentation present locally | Push current source using isolated app-only checkout; finish pipeline/evaluation/license/handoff and Hub publication requirements |

## Success Metrics: Target Versus Evidence

| Scope target | Observed evidence | Status |
| --- | --- | --- |
| Uploaded-video extraction/transcription with at least 90% transcription accuracy on labeled recordings | No pipeline or recording/reference evaluation | Not measured; cannot claim achieved |
| Correctly identify known inconsistencies in a structured test set | Two authored conflicts produce one candidate pair each; NASA sequence produces none | Narrow fixture smoke check only, not general NLP validation |
| 100% source attribution: statement ID, timestamp, speaker where determinable | Both current candidate pairs contain all reference fields | Metadata presence checked; recording alignment and correctness not established |
| Gap-free upload-to-report audit trail | Editable/capped local history; full processing pipeline absent | Not demonstrated |
| DPS investigators can navigate/use outputs after one onboarding session | No acceptance session or sign-off verified | Not demonstrated |

The current comparison engine reads manual `claims` annotations. It does not infer claims or contradictions from ordinary transcript text. The observed 1/0/1 candidate counts therefore must not be advertised as an AI accuracy result. Define the transcription metric explicitly with DPS before evaluation; document WER and scoring normalization rather than assuming that the scope's "90% accuracy" wording alone defines a complete protocol.

## Next Completion Gates

1. Confirm any later scope/rubric, approved public/synthetic sources and DPS chain-of-custody guidance.
2. Build recording-backed cases with reference transcripts and independent comparison labels.
3. Implement local ingestion/audio extraction, ASR, speaker handling and natural-language comparison.
4. Run a reproducible held-out evaluation of transcription, comparison, attribution and audit coverage.
5. Complete responsive/offline workflow QA, investigator usability review, retention/access controls and closeout documentation.

AWS identity access is now verified, not a deployed transcription or comparison pipeline. Website polish and animations support the showcase but do not substitute for these pipeline and acceptance requirements. See DELIVERY.md for the separate showcase, team and administrative obligations.
