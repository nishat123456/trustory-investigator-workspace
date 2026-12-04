# Ten AMI meeting test cases

Open `/index.html?workspace=ami-tests`. Each row is a different meeting session, not another microphone copy counted as a case.

| Meeting | Media | Displayed transcript |
| --- | --- | --- |
| EN2002a | Headset WAV, distant-mic WAV, real60-secondMP4 | CapturedAWSaudio; corpus human reference for video |
| EN2002b | Headset WAV, distant-mic WAV | CapturedAWSaudio |
| EN2002c | Headset WAV, distant-mic WAV | CapturedAWSaudio |
| ES2002a | Two continuous60-second human WAVs | Corpus human references; AWS pending |
| ES2003a | Two continuous60-second human WAVs | Corpus human references; AWS pending |
| ES2004a | Two continuous60-second human WAVs | Corpus human references; AWS pending |
| ES2005a | Two continuous60-second human WAVs | Corpus human references; AWS pending |
| ES2006a | Two continuous60-second human WAVs | Corpus human references; AWS pending |
| ES2007a | Two continuous60-second human WAVs | Corpus human references; AWS pending |
| ES2008a | Two continuous60-second human WAVs | Corpus human references; AWS pending |

## Media and references
20humanWAVs and1realMP4, with no generated voices. Seven new meetings use fixed original seconds60–120 and180–240. Whole source files were downloaded from the official Edinburgh AMI mirror and hashed before local cropping; remote seek-only attempts produced empty headers and were discarded before release. All WAVs are tested for actual decoded payload length and non-silent samples, beyond hash equality. Original file URLs/hashes, crop offsets, output hashes and corpus word IDs are in each meeting provenanceJSON. Display punctuation is normalized; boundary-crossing reference words are omitted. Overlapping speech remains in the new continuous excerpts.

AMI Meeting Corpus, University of Edinburgh and AMI Consortium. Source: https://groups.inf.ed.ac.uk/ami/download/. Licence: https://creativecommons.org/licenses/by/4.0/ .

## Fresh processing
Select Prepare fresh AMI transcription. It opens a new empty case in its own processing workspace and registers the original media; the reference transcripts are not injected. Select Process to submit a new paid AWS job with an active HubSSOsession. Preparing or viewing cases makes no model calls. Existing runs and test reviews keep separate storage keys.

## Evaluation limits
The first3meetings were previously examined in preliminary transcription evaluation. The other7are new, unscored material, not claimed validated holdout results. Distinct meeting sessions can share participants. AMI is not an interrogation corpus or a labelled contradiction set. Do not infer discrepancy accuracy from successful playback, matching hashes or an absence of findings. Freeze scoring/normalization and obtain independent discrepancy adjudication before making PoC acceptance claims.
