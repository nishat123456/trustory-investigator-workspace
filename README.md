# TruStory Investigator Workspace

Local-first investigator workspace and presentation layer for the Mississippi AI Innovation Hub DPS/MBI TruStory project. The repository contains the connected browser demo end to end: command center, case library, evidence integrity, interview review, comparison, timeline, relationships, source coverage, review queue, reporting, audit and administration surfaces. It is a working synthetic/public-data prototype, not a validated investigative system. Deepfake detection is not part of the TruStory scope reviewed here.

## Run Locally

From this directory, run `npm start` or `node server.js`, then open `http://127.0.0.1:4174`. The scroll-driven presentation is at `http://127.0.0.1:4174/showcase.html`; the fallback slide deck is at `/presentation.html`. No dependency installation is required for the bundled website. The server binds to loopback only. Service-worker offline reload requires an initial successful cache installation; it passed the November 22 browser checks. Use `PORT=4175 npm start` if the default port is occupied.

## Current Functionality

- Four browser demo cases with statement text, source metadata and time cues: Riverside Incident, two synthetic comparison controls and a public NASA transcript control.
- Connected operational modules: Command Center, Cases, Evidence Library, Interview Workstation, Comparison Lab, Timeline Analysis, Relationship Explorer, Source Coverage, Review Center, Reports & Exports, Audit & Integrity and Administration.
- A mobile workspace selector keeps the module shell and case boundary reachable when the desktop sidebar collapses.
- Deterministic comparison of explicit, manually annotated event/property/value claims.
- Source-linked candidate differences, reviewer decisions, notes and local history.
- Validated JSON case import and review-bundle export; a maximum of 10 cases.
- Session-only local audio/video attachment and playback, not transcription.
- Branded responsive interface, actual product screenshots, scroll-driven showcase storytelling, illustrative value model, animated signals, transitions, reduced-motion support and pause control.
- Optional manual AWS SSO identity check from settings; cloud processing stays off.

November 22 verification: 23 unit/server tests, 79 product browser checks, 59 presentation checks and 25 showcase checks passed. Browser checks cover seven product viewport sizes, connected module navigation, legacy-panel isolation, mobile workspace selection, review persistence, source navigation, export/import error handling, keyboard tabs, offline reload, motion and AWS UI states. Showcase checks cover five responsive viewports, product handoffs, synthetic/advisory boundaries, the editable value model, scroll progress, workflow steps and proposed AWS labels. Presentation checks cover five deck viewport sizes, navigation, notes, timer, live-demo link, service-worker cache contents and keyboard control behavior. This is engineering QA, not investigator acceptance or AI accuracy validation.

## Data And Requirements

The UI dataset consists of two fictional cases and one public NASA transcript sample. A Whisper JFK audio fixture and official tiny.en weights were downloaded separately for future local ASR work; neither is integrated, transcribed or evaluated. No agency records, project training/fine-tuning or measured AI benchmark results are included. Earlier ASVspoof, FaceForensics++ and NIST reference links were not downloaded datasets or evaluation evidence.

- [Data inventory](docs/DATA.md)
- [Requirements and gaps](docs/REQUIREMENTS.md)
- [Delivery checklist](docs/DELIVERY.md)
- [AWS connection and cost boundaries](docs/AWS.md)
- [QA report](qa/REPORT.md)

Automatic audio extraction, transcription, diarization, natural-language claim extraction and model-based contradiction detection are not implemented. The transcription accuracy target, comparison precision/recall, complete chain of custody, DPS-only access and investigator acceptance have not been demonstrated.

Media attachments remain session-only; imported text and reviews can persist in browser storage. Browser history is editable and capped, not a certified chain-of-custody record. Use only public or synthetic data. No production/live-case integration is included.

## AWS And Tests

AWS CLI profile `trustory` is configured outside the repository using temporary IAM Identity Center credentials. To renew an expired session, run `aws sso login --profile trustory`, then select **Check connection** in the website's settings. No AWS credentials are exposed to browser code. The only AWS API invoked by the app is STS identity verification in `us-east-1`; no storage or AI service is connected.

Run `npm test` for unit/server tests and `npm run test:coverage` for their coverage. `npm run test:website` requires Playwright and Chrome, plus a running preview. Set `PLAYWRIGHT_MODULE` and `CHROME_PATH` when they differ from this workstation's configured paths; optionally set `TRUSTORY_URL`. Browser artifacts are saved under `qa/` and ignored by Git except the report. There are no npm runtime dependencies. Browser tests do not use the user's Chrome profile.
