# TruStory Experience: presenter guide

`/experience` is the scroll-directed 15-minute presentation for the December 4, 2026 showcase. It embeds the real TruStory workspace (in an isolated demo case) and replays genuine processing results captured from the AWS path on December 2. The workspace itself stays at `/`.

Branch: `experience/cinematic-showcase` (from `showcase-ready`, commit 7d6f9d8).

## 1. Start it locally

```sh
npm start                       # http://127.0.0.1:4174
open http://127.0.0.1:4174/experience
```

Node 20+. No npm install is needed: GSAP 3.15.1 (ScrollTrigger, Flip, SplitText, DrawSVG), Lenis 1.3.30 and the fonts (Newsreader, IBM Plex Sans/Mono, SIL OFL) are vendored in `vendor/` and `assets/fonts/`. Nothing loads from a CDN.

Open it in Chrome, press **F** for fullscreen, and set the projector to 1920×1080. Optional URL parameters: `?scene=08` (start at a chapter), `?mode=live|replay|offline`, `?motion=reduced`.

## 2. Offline presentation

1. With the server running and the network on, open `/experience` once and let it finish loading. The service worker (`sw.js`, cache `trustory-shell-v12-experience`) stores the film, fonts, scripts, replay bundle, ten evidence files and the workspace.
2. Turn Wi-Fi off and reload. The film, the embedded workspace, playback, review, report and export all work. The mode tag reads OFFLINE or REPLAY. Live mode will say AWS is unavailable and keep the captured results on screen.
3. Keep the server running if you can. If it stops, the cached copy still loads in the same browser profile.

Verified by `tests/experience.cjs` (offline reload with the network disabled).

## 3. Modes

| Mode | What it does | Label on screen |
|---|---|---|
| Replay (default) | Shows the genuine results captured Dec 2, 4:28 PM CT. Makes no AWS calls. | `REPLAY · captured … · not live` |
| Offline | Same data. Makes no network calls beyond the local origin. | `OFFLINE · bundled evidence and captured results` |
| Live | Checks the AWS SSO session (`/api/aws/status`). In scene 05, **Process E06 and E09 live** sends those two files through the real endpoints and marks the rows *Live* with their own timing and a hash check. | `LIVE · AWS us-east-1 · <role>` |

Live processing runs **only** from that button. Scrolling never starts a job, and scrolling backwards repeats nothing. Each item runs at most once per page session; **Reset demo** clears that.

## 4. Presenter keys

| Key | Action |
|---|---|
| ↓ / PageDown | Next narrative stage |
| ↑ / PageUp | Previous stage (the animation reverses exactly) |
| Space / Shift+Space | Next / previous scene |
| 1–9, 0, −, = | Chapters 01–09, 10, 11, 12 |
| D | Enter the live software (scene 09). Esc returns to the same position |
| F | Fullscreen |
| R | Replay current scene |
| M | Sound on/off (muted by default; only the real evidence recording plays) |
| N | Presenter notes (the current scene is highlighted) |
| C | Sources and citations |
| P | Pause scroll so a stray wheel cannot advance |
| T | Start or pause the 15:00 timer |
| H or ? | Show or hide the presenter bar (chapters, timer, per-scene target, mode, reset, recover) |
| E | Emergency recovery |
| Esc | Leave demo, fullscreen or the presenter bar |

Shortcuts are ignored while typing in a form field, inside dialogs, and inside the embedded software. Inside the software only Esc is captured, to return.

## 5. Demonstration and reset

- Scene 09 embeds `/index.html?workspace=demo&embed=1`. The demo workspace uses its own storage key (`trustory-demo-workspace-v1`). Reviews made there never touch the normal workspace (`trustory-review-v3`). This is verified by the test.
- The demo loads the replay case with all ten sources. It attaches the five bundled synthetic recordings only after their SHA-256 matches the transcript's recorded input hash.
- **Reset demo** (presenter bar) clears the demo workspace, reloads it and clears any live results. Do this before each rehearsal and once before going on stage.

Suggested demo (2 min): Comparison → Difference 1 → View statement (play the recording) → Decision *Needs context* → rationale "Gate state differs between accounts A and B. Verify against an independent source." → Sources & audit → Report → Export.

## 6. Fallback and emergency recovery

| Problem | Do this |
|---|---|
| Animation looks stuck or misplaced | **E** (recover): stops audio and live work, leaves demo mode, rebuilds every scene, returns to the current chapter. |
| Scroll jumped too far | **R** replays the scene. Or press a chapter number. |
| Embedded software misbehaves | Esc, then Reset demo. Or open `http://127.0.0.1:4174/?workspace=demo` in a new tab. |
| AWS unavailable or slow in Live | Switch to Replay (presenter bar). The captured results are genuine and labelled as captured. |
| Server not running | Reload the cached copy (see §2). Last resort: the old deck at `/presentation.html`. |
| Projector resolution changes | The film rebuilds on resize. If anything looks wrong, press **E**. |

## 7. Timing sheet

Targets total exactly 15:00 (checked by the test). Actual speaking time has **not** been rehearsed yet; time it on the presenting laptop with the T timer.

| # | Scene | Target | Technique |
|---|---|---|---|
| 01 | Opening | 0:30 | Still frame, a lamp drifts across the real handwritten note, title rises letter by letter |
| 02 | Ten sources | 1:00 | Evidence accumulates with depth: real waveforms, real pages |
| 03 | Manual workload | 1:00 | Hard cuts on paper, one verb per stage; sourced figures |
| 04 | Reveal | 0:30 | Shared element: the E01 waveform settles into the product frame |
| 05 | Ingestion | 1:30 | Register assembles row by row from the captured run; optional live run |
| 06 | Extraction | 1:30 | Scroll drives the playhead through Transcribe's own word timings; Textract lines |
| 07 | Confidence | 1:30 | Monumental transcript; scroll raises the threshold and flags real low-confidence words |
| 08 | Cross-source | 2:00 | Derivation funnel, time axis, one arc per verified candidate, the rejected citation |
| 09 | Human review | 2:00 | Frame grows into the real workspace; D to interact |
| 10 | Economics | 2:00 | Interactive cost model with formulas and sources |
| 11 | Privacy | 1:00 | Drawn data path; implemented vs proposed |
| 12 | Close | 0:30 | "Evidence, not verdicts." Fade to paper |

## 8. Data and provenance

- `assets/demo/evidence/`: ten **fictional** items written by the team (`pipeline/make-demo-evidence.py`). E01/E02 reuse the existing synthetic recordings. They cover MP4, WAV, MP3, M4A, TXT, DOCX, selectable PDF, PNG and an image-only scanned PDF.
- `assets/demo/replay.json`: genuine outputs from `pipeline/capture-replay.cjs`, which calls the same `extractInput` and `compare` functions the server uses.
  - Transcribe returned per-word confidence for all five recordings.
  - Textract read the PNG and the scanned PDF; two PNG lines are below 90% and flagged.
  - Nova Lite returned 30 pairs: 19 duplicates collapsed, 1 rejected because its quotation was not in the cited segment, 10 kept as candidates.
  - No credentials, account IDs or bucket names are stored. Job IDs and input hashes are kept.
- Re-capture (charges apply, a few cents): `aws sso login --profile trustory && node pipeline/capture-replay.cjs`. Extractions are cached by input hash in `.processing/` (gitignored), so re-running only repeats the comparison.
- Visual assets: `pipeline/make-experience-assets.py`. Waveform peaks are decoded from the real audio; page previews are renders of the actual PDFs and PNG. The grain is a static noise tile.

### Real defects surfaced (useful in the talk)

- Transcribe heard "leapt" for "left" in E05 (confidence 0.768), and "North **Post**" scored 0.173.
- Several Nova Lite candidates are compatible on inspection (for example 8:10 arrival vs 8:22 receipt signature). Human review is the point.

## 9. Cost sources

All prices were retrieved December 2, 2026. Click any source in the film (C) for full details.

- **AWS Price List API (us-east-1):**
  - Transcribe batch: $0.0001/s = **$0.006/min**. The earlier deck and runbook used $0.024, which no longer matches.
  - Textract: $1.50 per 1,000 pages.
  - Nova Lite: $0.06 per 1M input tokens and $0.24 per 1M output tokens.
  - Haiku 4.5 (regional): $1.10 per 1M input tokens and $5.50 per 1M output tokens.
  - S3 Standard: $0.023/GB-month.
- **AWS What's New (Nov 20, 2026):** synchronous Transcribe at $0.0070/min. Shown as a reference only; TruStory uses batch.
- **Rev:** $1.99/min human transcription (list price).
- **BLS OEWS, May 2025:**
  - Detectives and criminal investigators: median $45.09, U.S. mean $47.80, Mississippi mean $34.15.
  - Court reporters and simultaneous captioners: U.S. mean $37.86.
- **Public Safety Canada (2014):** *The Duty to Disclose* final report. Police participants say one recorded hour takes 5–12 hours to transcribe. This is self-reported interview evidence.
- **Not verified, so labelled as such:**
  - Moorhead transcriptionist $25/h: the link returns 404.
  - Alameda County DA contract $1.75–$2.95/min: the PDF is a scan with no text layer.
- Assumptions are labelled as assumptions: words per minute, tokens per word, MB per minute, and reviewer minutes per audio minute (1.5, the team's figure, not measured).

## 10. Asset acquisition checklist (nothing below has been acquired)

The film deliberately uses the real evidence as imagery. The items below would raise production value. None has been obtained or generated, and the film runs fully without them.

| Asset | Purpose | Spec | Direction |
|---|---|---|---|
| Team photos ×3 | Scene 12 sign-off | 1200×1500 JPG/WebP, approved by each person | Plain background, natural light; no generated portraits |
| Opening plate (optional) | Scene 01 behind the note | 3840×2160 still or 8–12 s loop, H.264 + WebM, poster JPG | A real desk under a single lamp, shot by the team. No people or agency marks |
| Recording equipment macro (optional) | Scene 06 transition | 2400×1600 still | Owned recorder or phone, shallow depth of field, graphite tones |
| Ambient room tone (optional) | Under scenes 01 and 12 | 60 s loop, −30 LUFS, 48 kHz WAV/AAC | Recorded by the team; muted by default |

## 11. Implemented and verified

- 12 scenes, each with its own composition, lighting and technique: pinned scrubbed timelines, hard cuts, fades through paper, masked line reveals, layered parallax, a Flip shared element, drawn SVG paths, scroll-driven media from real word timings, and still scenes.
- Stage navigation, chapters, presenter bar, timer with per-scene targets, notes, citations, fullscreen, pause, replay, skip, mute, reset and recovery.
- Live / Replay / Offline modes with visible labels. Live extraction was tested end to end on Dec 2 (E06 local text 1.5 s, E09 Textract 3.0 s, hashes match).
- Embedded real workspace with an isolated demo case, interactive review, rationale, report and JSON export; exact scroll position restored on exit.
- Product additions:
  - Per-word Transcribe confidence is kept through the pipeline.
  - A synchronized transcript with an adjustable threshold, and click-to-seek.
  - Hash-verified auto-attach of bundled demo media.
  - Bedrock citations are verified per finding (rejected findings are listed, not shown).
  - Duplicate findings collapse.
  - The shared design tokens and theme are applied to the app.
- Tests:
  - `npm test`: 37/37.
  - `tests/experience.cjs`: 27/27 including live.
  - Existing `website` 85/85 and `showcase` 37/37.
- Rendered review at 1920×1080, 1440×900 and 390×844, with stage-by-stage captures.

## 12. Not done or not verified

- **Transcript correction** (confirm, correct, or mark a word inaudible without overwriting the original) is not built. Reviewers can only record corrections in notes.
- **Authentication and role-based access** do not exist. The audit trail is editable and browser-local, not tamper-evident.
- **The app redesign is a theme layer, not a rebuild.** Typefaces, palette, semantic colours and the confidence UI changed. The twelve modules keep their existing layouts. Shared "components" are shared business logic (`core.js`) and the embedded live app; the app's DOM components were not refactored into modules.
- **No held-out evaluation.** Transcription accuracy against the DPS 90% target, discrepancy precision and recall, and reviewer time are all unmeasured.
- **The Claude Haiku 4.5 capture was denied** by the Hub policy for the inference profile used. Only Nova Lite outputs exist.
- **Not yet done on the real laptop:**
  - Real speaking-time rehearsal.
  - A projector test on the actual laptop.
  - A Teams screen-share test.
  - Team photos.
- **Pre-existing test issues:**
  - `tests/presentation.cjs` fails its service-worker cache check, identically on the untouched `showcase-ready` baseline.
  - `tests/recording-workflow.cjs` ignores `CHROME_PATH` and needs a Playwright-downloaded browser.
- The app still works over `file://`, but without the shared theme, which uses absolute `/design/` paths.
