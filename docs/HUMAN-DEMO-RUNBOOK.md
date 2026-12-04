# TruStory human-recording demonstration: 15 minutes

Use http://127.0.0.1:4197/index.html?workspace=ami-tests. Start the server with PORT=4197 npm start. This separate workspace contains ten distinct real AMI meeting sessions and no robot voices. EN2002a has real video and 20humanWAVrecordings are available across the ten meetings. The older ten-case synthetic regression workspace and /experience contain synthetic voices; do not use their recordings for this demo.

## Before presenting
- Open Statements & Interviews and confirm the MP4 actually plays with sound. Test the headset and distant-microphone audio too.
- Complete Hub AWS SSO and verify Connected. The previously requested12hour sign-in duration remains unconfirmed until actual granted expiry is checked; only Hub-admin settings can control it.
- Video text is currently AMI human reference, not AWS output. Audio examples have captured AWS transcripts. Say which is being shown.
- Prepare fresh AMI transcription opens a separate fresh-processing workspace with one MP4 and two WAVs. Select just the MP4 and explicitly Process it to demonstrate fresh transcription; new AWS charges apply. Do not process all three merely for the presentation.
- Keep the existing human recording case ready in another product tab as fallback; do not wait on an empty screen for AWS. Reference facts must not be passed to the model as expected answers.

## Timed presentation
| Time | Action | What to say |
| --- | --- | --- |
|0:00–2:00|Problem, team and scope|Investigators compare multiple sources manually. TruStory extracts, links and proposes differences; people decide their significance.|
|2:00–4:00|Open the real video; prepare one fresh MP4 job if signed in|Real AMI meeting footage, human speech, no generated voices. Explain S3/Transcribe and explicit submission. Video reference text is corpus annotation until a new job succeeds.|
|4:00–8:00|Play15–20seconds; seek; open human WAV and uncertain words|Show the source, timestamp jump and word confidence. Compare headset vs distant microphone. These are the same words through different microphones, not conflicting witness accounts. If fresh MP4 finishes, inspect its actual returned transcript and job metadata.|
|8:00–11:00|Compare raw transcripts if fresh Bedrock processing is available; inspect source context and reviewer notes|Treat suggestions as candidates. Recognition errors and changed context are not factual contradictions. Record Needs context or dismiss a weak flag with a rationale; show report/export. Do not promise a known contradiction in AMI. If no model run is available, demonstrate source review/notes and report only; explicitly say comparison is pending.|
|11:00–13:00|Charts, preliminary evaluation and next steps|Charts show current data, not accuracy. Preliminary AMI WER9.6%headset/17.5%distant on edited samples; no independent DPS acceptance. Improve comparison, independent labels, custody/access/deletion and investigator acceptance.|
|13:00–15:00|Questions|Explain captured vs fresh results, timestamps, anonymous speaker labels and boundaries.|

## Provenance and limits
AMI Meeting Corpus, University of Edinburgh and AMI Consortium; CC BY4.0. Official source https://groups.inf.ed.ac.uk/ami/download/. Video uses original05:11–06:11 with matching audio; clip-relative timestamps subtract311seconds. Existing WAVs concatenate selected non-overlapping utterances with inserted silence, so their timelines differ from the continuous video. Corpus word annotations are the video reference; boundary-crossing words are omitted. This is a meeting, not interrogation footage or a labelled contradiction benchmark. The ten sessions can share participants; do not call them ten independent participant groups. The ten authored synthetic scenarios remain separate development fixtures.
