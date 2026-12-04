# TruStory

**A source-linked workspace for comparing statements without turning a difference into a verdict.**

TruStory is a local proof of concept for the Mississippi AI Innovation Hub's DPS / MBI statement-analysis use case. It brings recordings, written statements, notes and scans into one investigation, suggests cross-source differences, and lets a reviewer inspect the supporting words, record a decision and export a report.

Built by **WeThree** at **The University of Southern Mississippi**: **M M Nishat, Dikshant Aryal and Sujjal Chapagain**.

The application is advisory. It does not determine truth, credibility, deception or guilt. Use synthetic or explicitly approved public material; no live agency evidence is bundled.

## Quick start

Requires **Node.js 20 or newer**. The application has no runtime npm dependencies; browser scripts, fonts and presentation libraries are bundled locally.

```sh
git clone --branch showcase-ready https://github.com/nishat123456/trustory-investigator-workspace.git
cd trustory-investigator-workspace
npm start
```

Open **http://127.0.0.1:4174**. Keep the server running while using the app.

```sh
# Optional alternate port
PORT=4195 npm start
```

The server binds to `127.0.0.1`. This is a local application, not a hosted multi-user service. Use the HTTP server rather than opening `index.html` directly: absolute asset paths, the service worker and processing endpoints depend on it.

| Route | Purpose |
| --- | --- |
| `/` | Investigation workspace |
| `/experience` | Current 12-scene, 15-minute cinematic showcase |
| `/index.html?workspace=demo` | Isolated demonstration workspace with captured synthetic evidence |
| `/experience?mode=replay` | Recorded AWS results; no fresh processing |
| `/experience?mode=offline` | Bundled evidence and captured results |
| `/experience?mode=live` | Optional explicit live extraction from the presentation |
| `/presentation.html` | Older nine-slide backup deck; some narrative and cost content is historical |
| `/showcase.html` | Older standalone showcase and planning model |

**Start with `/experience` for the current showcase.** The older pages remain available, but their counts, prices and workflow descriptions should not be copied as current claims without checking the implementation.

## Product interface

The product uses a white Swiss-style grid with thin rules, precise typography and mostly outlined green action/red review controls. Home and Case Overview include source-format bars, a finding-review donut and a recognition-confidence histogram. Counts come from current statements and review decisions; confidence is not measured transcription accuracy. Empty data is shown explicitly.

Evidence exposes video transcription (MP4/MOV/WebM), audio transcription and handwriting/scan extraction (PNG/JPEG/TIFF/scanned PDF). Existing captures verify video/audio Transcribe output and font-rendered handwriting-style Textract output against source hashes. Genuine handwritten photos use the same extraction path, but real-handwriting accuracy has not been validated. Fresh AWS processing still requires an active Hub SSO session.

## Investigation workflow

The product is organized around an active investigation rather than twelve independent modules.

| Navigation group | Workspaces |
| --- | --- |
| Global workspace | Home, All Cases |
| Active investigation | Case Overview, Evidence, Statements & Interviews, Analysis, Review Findings, Reports |
| Analysis perspectives | Statement Comparison, Timeline, Relationships, Source Coverage |
| System & governance | Audit & Integrity, Administration |

1. **Create or import a case.** New investigations start empty. All Cases provides search, status, evidence counts, review progress and activity.
2. **Add evidence.** Select or drop supported files in Evidence, or register a typed note. Registration records metadata and hashes locally; it does not itself submit the source for cloud processing.
3. **Process explicitly.** Process one item or the pending batch. Extractions become statements in the same investigation. Expand the processing options for anonymous speaker labels, forced PDF OCR or the prerecorded AWS sample. Failed items show recovery instructions and can be reattached/retried.
4. **Inspect statements.** Review source text, playback, recording offsets, recognition confidence, speaker information and notes. Source metadata and processing details are expandable.
5. **Analyze.** Statement Comparison is the default analysis perspective. Bedrock can compare raw extracted text; timeline, relationships and coverage retain their existing annotated-data requirements and show empty states when that information is absent.
6. **Review findings.** Inspect paired excerpts and original sources, then record Not reviewed, Needs context, Difference confirmed or Dismissed, with a rationale. Source inspection offers a return to the same finding. Previous/next and next-pending actions keep the queue moving.
7. **Prepare a report.** Reports includes source inventory, quotations, decisions, rationale, statement notes, methodology, limitations and history. Outstanding review work is visible but does not block export.

Case context and per-case selections persist across navigation and reloads. Processing captures its target case, so switching investigations cannot redirect a result. Updates to bundled examples persist as validated overlays. Importing different content with an existing case ID restores a separate investigation instead of overwriting it.

See the [workflow delivery report](docs/WORKFLOW-REORGANIZATION.md) for architecture changes, screenshots, acceptance journeys and practical limits.

## Extraction, models and source attribution

| Input / operation | Implemented path | Output |
| --- | --- | --- |
| MP4, WAV, MP3, M4A, AMR, FLAC, OGG, WebM | Local server → S3 → Amazon Transcribe | English transcript, segment/word offsets, word confidence and optional anonymous speaker labels |
| MOV | FFmpeg converts audio to WAV, then S3 → Transcribe | Same transcription path |
| Typed notes / TXT | Direct text extraction | Text sections |
| DOCX | Python standard-library ZIP/XML extraction | Paragraph-group references |
| PDF with selectable text | Poppler `pdftotext` | Page references |
| PNG / JPEG | Amazon Textract | OCR lines, confidence and review flags |
| Scanned PDF / TIFF; forced PDF OCR | Asynchronous Amazon Textract | Paginated OCR results |
| Cross-source comparison | Amazon Bedrock Converse; default `us.amazon.nova-lite-v1:0` | Conflict candidates and agreements with cited excerpts |

PDFs that cannot be fully extracted as selectable text fall back to Textract. Bedrock Data Automation is not required by this implementation.

**Timestamps are available for recordings.** Amazon Transcribe's word start/end offsets, recognition confidence and speaker changes are retained and grouped into segments. Playback can seek to source offsets. Document page/paragraph references are not audio timestamps, and recording offsets do not synchronize different recordings.

The model receives source text with source/segment identifiers. It does not need the demo's hand-authored claim labels to suggest comparisons. Each returned finding is checked for valid, distinct source references and an exact nonempty quotation in the referenced segment. Invalid findings are excluded and recorded under `rejected`; identical citation pairs are deduplicated. Agreements remain in comparison metadata; conflict candidates enter human review.

These are **citation-presence checks**, not proof of a genuine contradiction or semantically correct attribution. Speaker labels are not identities. Recognition confidence is not truthfulness or a calibrated guarantee of transcription accuracy.

Some bundled development cases and the two-recording builder use human-supplied claims. The app records whether a case uses those annotations or Bedrock suggestions. The current shipped build supports confidence highlighting and reviewer notes; direct word correction / marking a word inaudible is not part of this branch.

## Ten real AMI meeting test cases

**Use `/index.html?workspace=ami-tests` for the human-recording test set.** Ten distinct meetings: EN2002a, EN2002b, EN2002c and ES2002a through ES2008a. The set contains **20 real human audio recordings and one real meeting video**, with source hashes, corpus references and playable media. No robot voices are used in this workspace.

The first three meetings retain six previously captured AWS audio transcripts; EN2002a video and the seven additional meetings use explicitly labelled human corpus reference text. Fresh AWS processing has not yet been run on those new sources. New audio excerpts use fixed original meeting windows60–120 and180–240seconds, including overlap where present. Dates, provenance, original source hashes and annotation IDs are recorded in `assets/ami/*-provenance.json`.

The ten-case workspace is full by design. **Prepare fresh AMI transcription** opens a separate, empty processing workspace and attaches only the original recordings. No reference text is included, and no cloud job starts until Process is selected. This preserves all ten test cases and their review notes. Fresh processing still requires Hub SSO. Invalid processing links register nothing.

These are ten distinct meeting sessions, not ten independent participant groups or ten cases with known contradictions. The seven new meetings have not been scored. AMI supports transcription/source-review testing; discrepancy accuracy requires separately adjudicated expected findings. See [the AMI test inventory](assets/ami/TEN-CASES.md).

## Ten-case test workspace

Open **`/index.html?workspace=tests`**, or select **Open the 10-case synthetic test workspace** in All Cases. Ten distinct fictional scenarios include **33 actual source files and 20 synthetic-speech recordings**: fire alarm, parking incident, supply inventory, a consistent library-delivery control, missing package, disabled vehicle call, office-door negation, meeting duration, gate log and a five-source community-center incident.

Each case includes captured AWS extraction and Nova Lite suggestions, source hashes, downloadable originals and separate authored reference facts. Matching audio attaches automatically for review. Opening the workspace does not submit paid jobs. Test decisions use a separate storage key, preserving normal investigations and AMI reviews. The workspace contains ten cases by design; use the normal workspace for fresh investigations.

These are development fixtures written and labelled by the same author, not ten independently validated acceptance cases. AMI remains a separate human-speech transcription test. Handwriting-style samples are font-rendered. See [test-set provenance and boundaries](assets/test-cases/README.md).

## AMI human-speech demonstration

A human-only demonstration is available at **`/index.html?workspace=human&case=ami-EN2002a`**. It has real people and human speech, with no synthetic voices. Three public AMI meeting cases load automatically into **All Cases** when there is room in the ten-case library. Each contains headset and distant-microphone WAV recordings, captured Amazon Transcribe text, word times/confidence and separate human reference text. EN2002a also includes a continuous 60-second official meeting video with matching original human audio. The video uses the AMI human reference, not AWS output; fresh video transcription awaits Hub sign-in. Matching audio attaches automatically after SHA-256 verification. Open `/?case=ami-EN2002a` for a direct demonstration.

In Statements & Interviews, **Prepare fresh AMI transcription** creates a new empty case and registers the meeting media (EN2002a: one MP4 and two WAVs). Select **Process** in Evidence to submit new paid AWS work. Opening a sample or preparing a fresh case never submits cloud jobs. Existing captured output remains available for playback without AWS access.

These are edited utterances from three meetings, not six independent cases or interrogation footage. Times refer to edited clips. The two microphone conditions record the same speech and are not labelled conflicting accounts. Clips were already used in preliminary evaluation, so do not treat them as unseen acceptance data. See [AMI attribution and limitations](assets/ami/README.md).

## AWS setup and configuration

Existing-case review and captured replay do not require an AWS login. New AWS jobs require:

- AWS CLI v2 and an authorized Hub SSO profile.
- The expected AWS account and a dedicated processing bucket.
- Permissions for the relevant S3, Transcribe, Textract and Bedrock operations.
- Python 3 for DOCX extraction, Poppler for selectable PDFs, and FFmpeg/ffprobe for MOV conversion and recording CLI work.

```sh
aws sso login --profile trustory

# Once, when the authorized dedicated processing bucket needs configuration:
npm run aws:setup

npm start
```

`aws:setup` configures only the dedicated bucket: public access blocked, AES256 server-side encryption and a one-day lifecycle expiration rule for `jobs/` objects. AWS expiration is asynchronous. It does not change shared IAM policies or grant model access.

| Environment variable | Default / purpose |
| --- | --- |
| `PORT` | `4174` |
| `TRUSTORY_AWS_PROFILE` | `trustory` |
| `TRUSTORY_AWS_ACCOUNT` | Expected Hub account `833068513438`; identity is checked before cloud work |
| `TRUSTORY_AWS_BUCKET` | `trustory-processing-833068513438-us-east-1` |
| `TRUSTORY_BEDROCK_MODEL` | `us.amazon.nova-lite-v1:0` |

AWS calls use **`us-east-1`**, currently fixed in the implementation. Export variables in the launching shell; the app does not automatically load a `.env` file.

```sh
# Example: select an account-approved, Converse-compatible alternative
TRUSTORY_BEDROCK_MODEL=us.anthropic.claude-haiku-4-5-20251001-v1:0 npm start
```

Availability is account-specific. Request models through the Hub Storefront / administrator when needed; changing the model variable does not bypass permissions. **Nova Lite successfully processed the captured December 2 showcase.** Earlier documentation describing a blanket Bedrock denial is historical. No automatic fallback model is configured.

AWS credentials remain in the CLI's SSO cache and are not sent to the browser. Local processing endpoints check the Host, exact Origin and a process-local request token. New processing and model calls incur service charges; file/concurrency limits are not a total spending cap.

## Showcase, replay and offline use

The current showcase uses **one fictional delivery case with ten evidence items**: two recorded interviews, a radio log, dispatch call, driver memo, investigator note, supervisor statement, receipt PDF, handwriting-style image and scanned sign-in sheet.

- [Original synthetic evidence](assets/demo/evidence/manifest.json)
- [Captured AWS results and case](assets/demo/replay.json)
- [Current Case Overview screenshot](qa/workflow/after-overview.png)
- [Current review screenshot](qa/workflow/after-reviews.png)
- [Current report screenshot](qa/workflow/after-reports.png)

The five recordings use synthetic speech. The handwriting-style note is rendered with a handwriting font; it is not a real handwriting benchmark.

The December 2 Nova Lite capture returned 30 candidate pairs: 19 duplicates collapsed, one citation was rejected and ten candidates remained. These are **ten suggestions for review, not ten proven contradictions**. Some candidates are compatible or uncertain on inspection. The replay retains the actual AWS results, hashes, service jobs and capture time.

### Presenter controls

| Key | Action |
| --- | --- |
| ↓ / ↑, PageDown / PageUp | Next / previous narrative stage |
| Space / Shift+Space | Next / previous scene |
| `1`–`9`, `0`, `-`, `=` | Chapters 01–12 |
| `D` / Esc | Enter / leave the embedded product |
| `F` | Fullscreen |
| `N` / `C` | Speaker notes / citations |
| `M` | Toggle sound; muted initially |
| `T` | Start / pause the rehearsal timer |
| `H` or `?` | Presenter controls |
| `R` / `E` | Replay scene / emergency recovery |

Replay is the default and is visibly labelled as captured. In Live mode, the explicit scene-05 button processes the bundled E06 and E09 inputs. Scrolling does not submit jobs.

The embedded product uses a separate demo storage key. Reviews made in it do not modify the normal workspace. Bundled recordings are attached only after their hashes match the recorded transcription inputs.

For an offline rehearsal, run the server, open `/experience` once, wait for loading/caching to finish, then disable the network and reload in the same browser profile. Cached evidence, playback, review, reports and exports remain available. **New AWS processing is not available offline.** Service-worker support depends on localhost/secure-origin browser support; do not assume an unvisited page has been cached.

The [presenter guide](docs/EXPERIENCE.md) has the full controls and narrative. Its earlier branch/cache references, some workflow descriptions and model/evaluation status predate later changes; use this README and the workflow delivery report for current product behavior.

## Recording builder and recapture tools

The two-recording fallback is committed under [assets/aws-demo](assets/aws-demo/case.json). Load it from Evidence's advanced options; attach its matching MP4s when needed.

To regenerate it using the authorized AWS profile:

```sh
sh pipeline/make-showcase-media.sh showcase-demo
cp pipeline/showcase.manifest.json showcase-demo/manifest.json
node pipeline/build-case.cjs showcase-demo/manifest.json > showcase-demo/case.tmp && \
  mv showcase-demo/case.tmp showcase-demo/case.json
```

Generation uses FFmpeg libflite or macOS speech synthesis. The builder uses Amazon Transcribe, records source hashes/jobs/timestamps, and attaches only the explicitly supplied annotations whose quotes match the transcript. These are demonstration fixtures, not independently labelled evaluation cases. CLI recordings are limited to five minutes and 25 MiB each.

```sh
# Recapture the ten-item showcase; submits paid AWS work when not cached.
node pipeline/capture-replay.cjs
```

Capture tools cache processing outputs under `.processing/`, which is git-ignored. Follow the [presenter guide's recapture section](docs/EXPERIENCE.md) before replacing committed replay assets.

## Persistence, exports and limits

- Text, case overlays, notes, decisions, evidence metadata and local audit history persist in the current browser profile until cleared.
- Registered source bytes and attached playback media are session-only. After reload, reattach the original file to process or play it. Hash matching helps prevent substituting a different recording.
- Reports support browser print/save-PDF, HTML download and JSON case/review export. JSON includes registered evidence metadata and attachment descriptors, **not recording bytes**. Keep original media separately.
- A different imported case with an existing ID becomes a new investigation. Evidence metadata is validated and scoped to the restored case.
- A server restart loses in-memory job results. Browser reload/reset does not cancel AWS work already submitted. Check job state before retrying an interrupted paid operation.

| Limit | Current implementation |
| --- | --- |
| Case library | 10 cases total, including bundled cases |
| Statements | Up to 10 per case; empty/single-statement drafts are allowed, comparison requires at least two |
| Evidence registry | 100 local records |
| Processing file size | 25 MiB each |
| Source sections | Up to 200 per statement |
| Bedrock input | 60,000 serialized source characters per call |
| Bedrock output | Up to 4,096 tokens |
| Server processing concurrency | One job at a time |
| Asynchronous service polling | Approximately 12 minutes, plus request time |
| Browser audit history | Up to 200 events per case |

Split larger investigations into suitable PoC-sized cases. The application does not automatically plan or merge multi-call analysis of a long investigation.

Local browser audit history and `.processing/audit.jsonl` are editable troubleshooting/review records, **not certified chain of custody**. There is no DPS application authentication, role-based access, durable tamper-evident audit, production deployment or validated agency retention procedure. Private S3 setup and presenter SSO do not replace those controls.

## Tests and recorded verification

```sh
npm test
npm run test:coverage
python3 -m unittest discover -s tests -p 'test_local_asr.py'
```

The Python parser tests require FFmpeg; they do not download a model. The older local Whisper tooling remains in the repository, but is not the default AWS processing path.

Browser suites need a running server, a Playwright module and a Chromium/Chrome installation. The example below installs only the test library; it does not add an application runtime dependency:

```sh
npm install --prefix /tmp/trustory-qa-deps playwright-core --no-audit --no-fund

export PLAYWRIGHT_MODULE=/tmp/trustory-qa-deps/node_modules/playwright-core
export CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export TRUSTORY_URL=http://127.0.0.1:4174

npm run test:website
npm run test:product
npm run test:recording
npm run test:recovery
npm run test:experience
npm run test:presentation
npm run test:showcase

# Uses real extraction endpoints and makes a small paid Bedrock call:
npm run test:workflow
```

The current recovery/screenshot helper scripts use the macOS Chrome location directly; adjust their launcher path on another OS. `test:recording` defaults to the committed `assets/aws-demo` bundle. Optional `TRUSTORY_LIVE=1` on the experience suite exercises live extraction. The recovery suite uses deterministic test responses rather than claiming mocked service output as a live AWS result.

Recorded December 2 workflow-delivery checks:

| Suite | Passed |
| --- | ---: |
| Node unit / HTTP | 41 |
| Retained Python parser tests | 5 |
| Website | 62 |
| Product shared-state | 15 |
| New investigation workflows / responsive checks | 24 |
| Recovery / restoration | 6 |
| Cinematic presentation | 27 |
| Older slide deck | 59 |
| Standalone showcase | 37 |

The recording import/hash-rejection/playback/review/report/export journey also passed. The workflow suite covered creation through real text extraction and Bedrock comparison, source return, case isolation, resumed review and offline reporting. The cinematic suite covered the isolated embedded demonstration. See [the delivery report](docs/WORKFLOW-REORGANIZATION.md) and [screenshot evidence](qa/workflow/results.json).

Recorded Node line coverage: `core.js` and `workflow.js` 100%; overall 68.61%. Live AWS/CLI paths and browser code are not fully represented by that unit-only percentage. These are dated engineering checks, not a guarantee of current account access or proof of investigative accuracy.

## Evaluation status and cost model

The DPS scope specifies at least 90% transcription accuracy on a labelled sample set. The student proposal suggests WER against hand-corrected references and precision/recall for discrepancies. Detailed scoring normalization, aggregation, timestamp tolerance and independent acceptance still need agreement.

Local preliminary evaluation work exists separately from the tracked release. It is not linked here as a clean-clone benchmark dependency or presented as an independently adjudicated DPS acceptance result. The showcase's captured candidate counts and successful workflow checks are not model accuracy measurements. Investigator time savings and usability acceptance have not been measured.

The cinematic cost model is transparent and editable:

- [Captured price sources and labelled assumptions](experience/benchmarks.json)
- [Pure cost calculation and current defaults](experience/cost.js)

Current defaults use three 25-minute recordings, ten scanned pages, 20 cases/month, Nova Lite and the **Mississippi mean investigator wage ($34.15/hour in the captured source)** for review. At the captured December 2 unit prices, the model computes about **$0.47/case for AWS processing alone** and **$64.50/case including assumed reviewer time**. The review ratio of 1.5 reviewer minutes per audio minute is an assumption, not a DPS measurement. Human-transcription and in-house-staff comparisons cover different task scopes. These figures are a planning scenario, not a service quote or validated savings result; recheck source prices before external use. Older materials using the U.S. median review wage produce a different total.

## Repository map and documentation

```text
index.html, app.js       Shared browser case/review state, persistence and compatibility hooks
modules.js              Case-centric workspaces and contextual navigation
workflow.js             Pure routing, progress and evidence-import validation helpers
core.js                 Case/review validation and comparison provenance
cloud.js                Explicit browser processing actions and job polling
server.js               Loopback HTTP server and guarded processing endpoints
aws-processing.js       AWS CLI extraction, comparison and citation verification
design/                 Shared product styles and visual tokens
experience/             Current cinematic presentation, controls, cost model and citations
assets/demo/            Ten fictional evidence items, captured replay, previews and waveforms
assets/aws-demo/        Two-recording fallback case and matching MP4s
pipeline/               Recording builder, capture tools, document extraction and AWS setup
tests/                  Unit, HTTP, browser and workflow regressions
qa/workflow/            Committed before/after screenshots and workflow results
vendor/, assets/fonts/ Bundled browser libraries, fonts and their licenses
```

| Document | How to use it |
| --- | --- |
| [Workflow reorganization](docs/WORKFLOW-REORGANIZATION.md) | Current IA, user journeys, verification and limitations |
| [AWS implementation notes](docs/AWS.md) | Setup internals and dated service checks; early denial / old-dialog passages are historical |
| [Cinematic presenter guide](docs/EXPERIENCE.md) | Controls, modes and rehearsal; some early status statements are superseded |
| [Product UI notes](docs/PRODUCT-UI.md) | Visual-system redesign preceding the workflow reorganization |
| [Data inventory](docs/DATA.md) | Provenance and older fixture/ASR history; read dates carefully |
| [Original DPS TruStory scope](docs/source/DPS%20Interrogation%20Statement%20Analysis%20Tool%20PoC%20TruStory.docx) | Original supplied scope document, preserved unchanged |
| [Requirements baseline](docs/REQUIREMENTS.md) | November 22 scope audit, not current implementation status |
| [Showcase runbook](docs/SHOWCASE-RUNBOOK.md) | Historical two-recording fallback and organizer notes |
| [Delivery checklist](docs/DELIVERY.md) | Earlier scope/admin checklist; verify outstanding items and organizer updates |

`package.json` uses `private: true` to prevent npm publication; that flag does not define repository visibility or a project-wide license. Bundled libraries/fonts include their own licenses; this does not establish a blanket license to redistribute all project material. Use approved team photos and agency branding only with the appropriate permission.
