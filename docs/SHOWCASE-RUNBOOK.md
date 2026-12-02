# TruStory: December 4 showcase runbook

Scope: a local technical demonstration on two fictional MP4 recordings. No AWS connection, agency data, or network is required for playback/review/export. There is no speaker identification, intent or credibility scoring, certified chain of custody, investigator acceptance, or production deployment. The comparison uses a human annotation, not automatic contradiction extraction.

## Five-minute rehearsal

1. Start the local server with `npm start`; open `http://127.0.0.1:4174/showcase.html` for the opening and `http://127.0.0.1:4174/presentation.html` for the slide deck.
2. In the main workspace, choose **Import case** and select the prebuilt `showcase-demo/case.json`. This is Whisper output from the two synthetic MP4s, not text transcribed by the browser.
3. In **Case workspace → Findings**, open each source. Attach the corresponding `account-a.mp4` or `account-b.mp4` with **Attach local media**. The browser verifies that the attached bytes match the transcription source hash. Use the timestamp control, listen, and check the transcript against playback.
4. Return to Findings, choose **Needs context**, and enter: “The two accounts describe different gate states. Verify against an independent source.” Open **Report** and **Export JSON**. The exports retain source text, decision, rationale or audit history as applicable, but do not include the recordings.
5. Rehearse on the actual laptop/display with Wi-Fi off. Keep this folder, the exported JSON, and the deck accessible. If the local Python environment is unavailable, use the prebuilt case and explicitly say that transcription ran in advance.

## Rebuild the synthetic case locally

Required: Node 20+, Python 3.10+, FFmpeg, CPU-capable PyTorch, OpenAI Whisper 20250625, and the pinned tiny.en model (download and digest documented in [DATA.md](DATA.md)). Start with the prebuilt case for the showcase; live transcription time varies by machine.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install openai-whisper==20250625
# Put the hash-verified model in models/tiny.en.pt.
# Only media regeneration additionally requires FFmpeg with libflite and libx264.
sh pipeline/make-showcase-media.sh showcase-demo
cp pipeline/showcase.manifest.json showcase-demo/manifest.json
TRUSTORY_PYTHON=.venv/bin/python node pipeline/build-case.cjs showcase-demo/manifest.json > showcase-demo/case.tmp &&
  mv showcase-demo/case.tmp showcase-demo/case.json
```

The CLI accepts 2–10 local recordings per case, with a 25 MiB and five-minute limit per recording. If the transcript differs, review it next to the audio before correcting the annotations. The bridge rejects quotes that cannot be found in exactly one segment; it never fills in the missing text from the reference. The manifest labels are synthetic account labels, not inferred speaker identities.

To measure word error rate for an individual clip, run `pipeline/local_asr.py` with `--input` and `--reference` from the Whisper-enabled Python environment. Scores on these tuned, clean synthetic examples do not establish the scope's accuracy target on real or held-out data.

## What is not ready for an agency handoff

- A representative, independently labeled held-out corpus, agreement on evaluation, and measured transcription and comparison accuracy.
- Automatic claim extraction/thematic comparison, speaker diarization, and acceptance by investigators.
- Durable audit, access/retention controls, approved cloud deployment and exact final handoff requirements.
- Latest organizer submission/format instructions and team attendance/handoff sign-off: check USM Outlook/Teams.

## Organizer checklist

- Friday December 4, 2026: Jackson Convention Center, far-left entrance; team setup by 10:15 a.m. Central. The WeThree presentation is 2:50–3:05 p.m. Central in Ballroom A. Join the assigned Teams link from the presenting laptop, microphone on and camera off. Bring laptop power and display adapters.
- Staff the table during the lobby windows and prepare a separate 3–4 minute pitch and 2–3 minute demonstration. Bring résumés. Assign the talk, demo laptop and first Q&A response during rehearsal.
- Add the three **approved professional team photos** to the opening slide before presenting. The deck has the names, school and agency partner; photos were not provided. Do not use generated portraits.
- Organizer sources: December 2 Showcase Schedule and November 23 AI Innovation Hub Showcase Additional Details.

## Table pitch and demo

**0:00–0:45 | Problem.** A delivery is described in two interviews. One account says the gate was open; the other says it was closed. An investigator needs to find those statements in their original context, decide whether there is a meaningful difference, and document the follow-up. The difficult part is not just spotting two different words. It is tracking which recording each came from and preserving why the difference matters.

**0:45–1:45 | What we built.** TruStory turns two local test recordings into timestamped text. In this prototype, a human highlights claims to compare. The app places the two source excerpts side by side and links each back to the corresponding recording. Then the investigator selects a review status, writes a rationale, and exports the result. Nothing in the system decides which person is correct.

**1:45–2:45 | Evidence and boundaries.** We passed two generated MP4s through Whisper on a local CPU. The sample had two word edits in 22 reference words, so show the recording alongside the transcript. We tested the browser path from import through report and export. These are development checks, not an agency benchmark. The demo keeps media local, and a different file cannot be substituted for a transcript's recording without the app flagging the mismatch.

**2:45–3:20 | Close.** The next useful question for DPS is which kinds of discrepancies the agency wants prioritized and how reviewers would measure saved effort. Before a pilot, we would validate recordings and labels, confirm retention and access requirements, and test with investigators. Then switch to the two-minute demo: open the pair, check a timestamp, save “Needs context” with a rationale, and show the report.

## Cost and measured result

At an illustrative 20 cases per month with three 25-minute recordings each, the workload is 1,500 audio minutes/month. At the [AWS standard Tier 1 reference rate](https://aws.amazon.com/blogs/machine-learning/live-meeting-assistant-with-amazon-transcribe-amazon-bedrock-and-strands-agents/) of $0.024/minute, transcription projects to $36/month. A $14 unpriced planning allowance yields a round $50/month scenario for a minimal pilot, not a quote; validate regional batch rates and storage, requests, and logging separately. Exclude staff time, implementation, security review and compliance. No paid cloud processing was used in the local demo.

The two selected, synthetic development recordings produced 2 edits / 22 reference words (micro WER 9.1%). One human-annotated gate-state pair was surfaced. The case was chosen for the walkthrough and does not certify the 90% scope target.
