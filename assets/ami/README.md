# AMI human-speech examples for TruStory

Six edited WAV clips from three meetings, each in headset (IHM) and distant-microphone (SDM) conditions. Each clip includes a human reference TXT, previously captured AWS transcript JSON and a TruStory case JSON. These are six recording conditions from three meetings, not six independent cases.

## Use
1. In TruStory, import one *-case.json using case import. This loads captured automatic text without a new AWS call.
2. Open Statements & Interviews and attach the matching WAV for playback. Source hashes are stored in case metadata.
3. Compare heard speech and word confidence with the separate *-reference.txt. References are not supplied to the model as evidence.
4. To test fresh transcription, create an empty case, add the WAV under Evidence and explicitly Process it. This submits a paid Transcribe job under the configured Hub account.

No paid jobs were run to create this package. Captured transcripts are existing outputs, not fresh results. No new WER or speaker/timestamp accuracy claim is made. Case imports were schema-validated; a browser import/playback test is still pending.

## Source and licence
AMI Meeting Corpus, University of Edinburgh and AMI Consortium.
Official corpus: https://groups.inf.ed.ac.uk/ami/corpus/
Official audio/video/manual-transcript download: https://groups.inf.ed.ac.uk/ami/download/
Dataset distribution used: https://huggingface.co/datasets/edinburghcstr/ami (test split, shard 0).
Creative Commons Attribution 4.0: https://creativecommons.org/licenses/by/4.0/

Modifications: selected utterances, converted to mono 16 kHz WAV, concatenated with 0.4-second silence. Original utterance IDs and reference text are in references.json. Clips omit overlapping speech and utterances shorter than four words by the existing selection procedure; they do not test the full difficulty of continuous meetings. The selection has not been independently audited. Transcript timestamps refer to edited clips, not the original meeting clock. Reference TXT is aggregate text, not word-aligned ground truth. Speaker labels are anonymous and not verified identities.

## Boundaries
Audio only: no original AMI video has been downloaded here. Do not describe these as interrogation footage or a labelled discrepancy benchmark. Paired microphone recordings contain the same selected speech and should not be treated as conflicting accounts. Use unseen meetings for any later held-out evaluation: these clips were already examined in the preliminary evaluation.
