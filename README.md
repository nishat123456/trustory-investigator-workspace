# TruStory

TruStory is a local proof of concept for comparing statements about the same incident. It presents timestamped source excerpts beside annotated differences and lets a reviewer record a decision and rationale. It does not judge credibility or decide which statement is true.

Built by WeThree at The University of Southern Mississippi for the Mississippi AI Innovation Hub, with Mississippi DPS / MBI as the agency partner.

## Run the demo

Requires Node.js 20+. The browser app has no runtime npm dependencies.

```sh
npm start
```

Open <http://127.0.0.1:4174>. The scroll-directed showcase film is at `/experience` (see [presenter guide](docs/EXPERIENCE.md)); the older slide deck remains at `/presentation.html`. To run the recording-backed case, follow the [showcase runbook](docs/SHOWCASE-RUNBOOK.md).

## How it works

1. Amazon Transcribe reads the synthetic MP4 recordings from the dedicated Hub S3 bucket and returns time-stamped text with anonymous speaker labels. The rebuild CLI is `node pipeline/build-case.cjs showcase-demo/manifest.json`.
2. The case builder attaches supplied human annotations only when their quote matches a transcript segment. The prepared demo compares the annotated gate state. Bedrock comparison awaits Hub model approval.
3. The reviewer checks playback, records a decision and rationale, and exports a report or JSON. The AWS processing dialog can load the prebuilt AWS recording demo. Its case JSON and matching MP4s are in `assets/aws-demo/`.

The demo uses fictional recordings. Speaker identity is not established; the CLI does not diarize or extract claims automatically. Browser history is not a certified audit record. Use synthetic or approved public data only. The AWS processing route can upload recordings to S3/Transcribe, extract documents and scans, and request Bedrock comparisons with verified source quotations. The Hub currently denies all Bedrock invocation, so model comparison awaits Hub approval. See [AWS setup and live-test results](docs/AWS.md).

## AWS processing

Renew `aws sso login --profile trustory`, then run `npm run aws:setup` once and `npm start`. Select **AWS processing** in the header. Import 2–10 public/synthetic sources, review extracted text, then select **Compare current case with Bedrock**. Processing uses the dedicated encrypted Hub bucket with one-day expiration. Service charges apply.

Live checks on December 2 passed direct MP4 transcription with timestamp/speaker cues, PNG OCR, asynchronous scanned-PDF OCR, and local DOCX extraction. Bedrock returns AccessDeniedException from the Hub StorefrontModelBoundary policy, whose current rule denies all model invocation. The application surfaces that error without changing IAM permissions.

## Tests

```sh
npm test
python3 -m unittest discover -s tests -p 'test_local_asr.py'
```

The Python tests need FFmpeg; they do not download a model. Browser suites require Playwright, Chromium, and a running preview. Set `PLAYWRIGHT_MODULE` and `CHROME_PATH` to point to those installations. After building or unpacking the demo case, run `npm run test:recording` against the local preview to check source matching, reviewer rationale, and export.

- [Data and model provenance](docs/DATA.md)
- [Proof-of-concept scope and gaps](docs/REQUIREMENTS.md) (November 22 baseline)
- [AWS boundaries](docs/AWS.md)


## Investigation workflow

The app is organized around an active investigation: Case Overview → Evidence and Processing → Statements → Analysis → Review Findings → Reports. Analysis contains comparison, timeline, relationships and coverage. New cases start empty. See [workflow reorganization and test evidence](docs/WORKFLOW-REORGANIZATION.md). The cinematic presentation remains at `/experience`.
