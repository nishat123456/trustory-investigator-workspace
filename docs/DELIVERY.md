# Requested Work Versus Delivered Work

Status date: November 22, 2026. Overall: complete connected local-first product demo and presentation layer, with AWS identity verification only. This is not a complete or DPS-accepted AI pipeline.

The DPS scope, student proposal and Hub onboarding sources are listed in REQUIREMENTS.md. Administrative/showcase items come from the November 15 Outlook review recorded in `applications/fall-2027/preparation/ai-innovation-hub-current-status-2026-11-15.md` and subsequent HANDOFF entries. No new Outlook/Teams review was performed for this checklist; later instructions or completed forms may exist.

## Agency And Hub Deliverables

| Asked for | Delivered and verified | Outstanding |
| --- | --- | --- |
| Compare multiple accounts within a case | Connected case workspace and Comparison Lab with source-linked differences from manually annotated claims | NLP extraction and model-based contradiction/thematic comparison from ordinary text |
| Upload video and extract audio | Session-only local media attachment/playback with SHA-256 when browser crypto is available; Evidence Library registers local metadata without upload | Processing ingestion, extraction and format/error testing |
| Timestamped transcription and speaker labels where possible | Fixture transcripts, supplied cues and manual speaker names | Automatic ASR/speaker handling, timed references and recording alignment |
| At least 90% transcription accuracy | No measured ASR result | Agree scoring protocol, evaluate recording-backed held-out data |
| Structured attributed output for human review | Source navigation, review decisions, notes and JSON review export | Validate attribution against recordings; confirm DPS report format |
| Public/synthetic-only test cases, maximum 10 | Four browser demo cases; schema/import cap; Riverside plus two synthetic controls and one NASA excerpt case | Recording-backed development/test sets, source approval and independent labels |
| Audit upload, processing and reporting | Connected Reports & Exports and Audit & Integrity modules backed by browser-local review history capped at 200 entries per case | Durable gap-free audit and DPS handling protocol |
| Restricted access and no permanent retention | Loopback preview, session-only media and local clear action | DPS-only authentication/authorization, complete retention/deletion procedure |
| Approved AWS environment and cost discipline | Temporary SSO, lower-privilege assigned role choice, us-east-1, manual app identity check | Any approved cloud processing, verified alerts/limits; no spending cap demonstrated |
| Final documentation and repository handoff | Private repo creation/push recorded November 16; current local setup/data/requirements/AWS/QA docs; local 9-slide/15-minute presentation deck with speaker notes and offline cache | Current changes not pushed; final pipeline/evaluation, licensing, approved publication and rehearsal |
| Investigator usability and acceptance | Engineering QA: 23 unit/server tests, 79 product browser checks, 59 presentation checks and 25 showcase checks | DPS onboarding/usability session and sign-off |

No credibility, behavioral or polygraph scoring, deepfake detection, live-case use or external law-enforcement database connection is claimed. DeepTrace is a separate use case, not an extra TruStory deliverable.

## Your Showcase Direction

| Requested | Delivered | Remaining |
| --- | --- | --- |
| Build from scratch with polished HTML/CSS website and established-brand presentation | Local TruStory site, strong wordmark, actual product screenshots, restrained visual system, interactive review workspace, and separate scroll-driven showcase story | Your design review and showcase rehearsal |
| Responsive, smooth and lively, inspired by Apple's presentation | Tested 320-1920 px viewports; connected operational modules, mobile workspace selection, scroll progress, intersection-based reveals, workflow stage activation, transitions, reduced-motion support and the existing deck controls | Independent accessibility/performance audit; no claim of matching Apple's implementation |
| Offline-capable, no dependency on agency-provided data | Bundled cases and cached site reload work offline after initial cache installation | End-to-end local processing and an independent backup recording/demo package |
| Connect AWS without excessive cost | Live identity-verification path, proposed S3/Transcribe/Step Functions/Lambda/DynamoDB/KMS/CloudTrail/Budgets architecture in the showcase, no cloud jobs/resources/uploads or automatic polling | Renew expired SSO, inspect effective permissions and existing costs, then approve a narrow pilot before provisioning |

## Team And Event Actions

- Latest reviewed showcase notice: December 4, 2026, Jackson Convention Center; arrival 10:15 a.m., event 11:00 a.m.-3:30 p.m., a 15-minute presentation slot and staffed table. Reconfirm against newer event communications.
- Attendance form was requested by November 18, 2026. That date has passed. Submission is not verified here; do not infer non-submission or submit a duplicate without checking.
- November 18 Teams notification asked the team to respond to Ms. Richie and agree on a biweekly meeting date. Current response/schedule is unverified.
- Collaboration: Write invitations to Dikshant Aryal and Sujjal Chapagain were verified issued November 16. Acceptance/current remote state is not rechecked here.
- Final local slides and backup product screenshot are complete and QA-verified. Presentation rehearsal, table staffing, event confirmation and investigator sign-off are not verified complete.
- Required paperwork/training and final MIT publication obligations require final Hub confirmation and a rights-safe app-only handoff. Do not publish the surrounding workspace or private account material.

## Next Order Of Work

1. Implement local ingestion, audio extraction and timestamped ASR with explicit speaker uncertainty.
2. Build recording-backed public/synthetic references and labeled comparison data within the case cap; separate development from held-out evaluation.
3. Implement/evaluate natural-language comparison and source alignment, then close audit/access/retention gaps.
4. Obtain investigator feedback, finish final documentation and licensing, publish only approved app contents, and rehearse the showcase with an offline backup.
