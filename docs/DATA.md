# Data Inventory

Local implementation audit: November 22, 2026.

## What Is Actually Bundled

Source: `data/cases.js`. The library is a small demonstration fixture set, not a training dataset or a representative evaluation benchmark.

| Case | Origin | Statement objects | Text segments | Annotated claims | Candidate pairs observed |
| --- | --- | ---: | ---: | ---: | ---: |
| The warehouse arrival (`arrival`) | Fictional authored statements | 3 | 5 | 10 | 1 |
| Apollo 11 landing sequence (`apollo`) | Three short NASA-hosted transcript excerpts | 3 | 3 | 3 | 0 |
| The service gate (`gate`) | Fictional authored statements | 3 | 3 | 2 | 1 |
| Total | Two synthetic cases and one public-source sample | 9 | 11 | 15 | 2 |

The warehouse fixture encodes different arrival times. The gate fixture encodes different gate states and an uninformative third statement. Their wording, speakers, time offsets and claim annotations are authored, not speech-to-text or model outputs.

The NASA sample uses three successive utterances, not three independent witness accounts of a shared disputed event. It is a public-source illustration and a simple non-conflict control, not evidence that the system handles interrogation contradictions.

## Public Source

NASA Apollo Lunar Surface Journal, "The First Lunar Landing":

`https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.landing.html`

The bundled provenance records retrieval on November 22, 2026. Excerpt cues are mission elapsed times 102:45:40, 102:45:44 and 102:45:58; speakers are Buzz Aldrin and Neil Armstrong. Mission elapsed times are not playable media offsets. This audit checked the local fixtures; it did not perform another NASA website retrieval.

Only the short attributed transcript snippets are bundled. No NASA audio/video, journal commentary or third-party media is redistributed. Attribution is not a blanket license determination for all assets on that website; check rights before adding more material.

## What Was Not Used

- No DPS/MBI live recordings, private statements or agency-provided dataset.
- No recordings are integrated into the UI cases. One separate downloaded audio fixture is listed below.
- No hand-corrected recording/reference transcript pairs for transcription evaluation.
- No independently labeled or held-out natural-language contradiction benchmark.
- No ASVspoof, FaceForensics++ or NIST media dataset download or evaluation. Earlier links were references only.
- No model training or fine-tuning on this fixture set.

Local media attachment supports playback; it does not extract, transcribe, diarize or align recordings automatically.

## Downloaded, Not Yet Used

Retrieved November 22, 2026. These files are preparation assets, not additions to the evaluated case dataset.

| Local file | Source | SHA-256 | Status |
| --- | --- | --- | --- |
| `data/media/jfk.flac` | OpenAI Whisper repository, pinned tag `v20250625`, `tests/jfk.flac` | `63a4b1e4c1dc655ac70961ffbf518acd249df237e5a0152faae9a4a836949715` | Downloaded only; not transcribed, aligned or evaluated |
| `models/tiny.en.pt` | Official Whisper tiny.en model download | `d3dd57d32accea0b295c96e26691aa14d8822fac7d9d27d5dc00b4ca2826dd03` | Downloaded pretrained weights; ignored by Git; no project training or inference |

Audio retrieval URL: `https://raw.githubusercontent.com/openai/whisper/v20250625/tests/jfk.flac`.
Model retrieval URL: `https://openaipublic.azureedge.net/main/whisper/models/d3dd57d32accea0b295c96e26691aa14d8822fac7d9d27d5dc00b4ca2826dd03/tiny.en.pt`.
Both local hashes were rechecked on November 22. A hash establishes byte identity, not accuracy or permission. Before redistributing/using the audio in the showcase dataset, record its media-specific rights, provenance and a checked reference transcript; repository availability alone is not an agency approval. The localhost static allowlist does not serve either file. Neither asset is required for the offline website.

## Verification And Limits

Executed `validateCase` and `compareCase` from `core.js` on all three bundled cases. Validation succeeded and candidate counts were 1, 0 and 1 respectively. Both candidate pairs retained statement/source IDs, speaker labels and time cues. That checks the authored structured data path only. It is not transcription accuracy, comparison precision/recall, attribution correctness against recordings or legal chain-of-custody validation.

Next data deliverable: construct a public/synthetic recording-backed test corpus within the 10-case limit, with multiple associated accounts, manually corrected timed references, speaker annotations where possible, and independently reviewed conflict/non-conflict labels. Keep development examples separate from held-out evaluation cases. Record provenance, permissions and deletion/retention rules. Confirm source approval with the Hub/DPS rather than treating public availability as project approval.

## Current AWS recording demo, December 2, 2026

The current showcase rebuild uses Amazon Transcribe standard English batch recognition. Both generated synthetic MP4s and the case JSON are committed under assets/aws-demo. Each statement records the actual AWS job ID, recording hash, processing time and timestamp ranges. Human gate-state annotations are matched against the returned transcript. The local Whisper inventory above is historical and remains only for compatibility with older exports. The current rebuild has no Whisper dependency.
