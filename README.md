# TruStory

TruStory is a local proof of concept for comparing statements about the same incident. It presents timestamped source excerpts beside annotated differences and lets a reviewer record a decision and rationale. It does not judge credibility or decide which statement is true.

Built by WeThree at The University of Southern Mississippi for the Mississippi AI Innovation Hub, with Mississippi DPS / MBI as the agency partner.

## Run the demo

Requires Node.js 20+. The browser app has no runtime npm dependencies.

```sh
npm start
```

Open <http://127.0.0.1:4174>. The presentation is at `/presentation.html`. To run the recording-backed case, follow the [showcase runbook](docs/SHOWCASE-RUNBOOK.md).

## How it works

1. FFmpeg extracts audio from a local MP4. The optional Python CLI runs pinned English Whisper weights locally and records source hashes and timestamps.
2. The case builder validates transcripts and attaches only supplied human annotations that match a source excerpt. The browser compares values for the same event/property.
3. The reviewer checks playback, records a decision and rationale, and exports a report or JSON. Exported JSON contains text and attachment metadata, not recordings.

The demo uses fictional recordings. Speaker identity is not established; the CLI does not diarize or extract claims automatically. Browser history is not a certified audit record. Use synthetic or approved public data only. AWS is optional, and the existing connection checks identity only.

## Tests

```sh
npm test
python3 -m unittest discover -s tests -p 'test_local_asr.py'
```

The Python tests need FFmpeg; they do not download a model. Browser suites require Playwright, Chromium, and a running preview. Set `PLAYWRIGHT_MODULE` and `CHROME_PATH` to point to those installations. After building or unpacking the demo case, run `npm run test:recording` against the local preview to check source matching, reviewer rationale, and export.

- [Data and model provenance](docs/DATA.md)
- [Proof-of-concept scope and gaps](docs/REQUIREMENTS.md) (November 22 baseline)
- [AWS boundaries](docs/AWS.md)
