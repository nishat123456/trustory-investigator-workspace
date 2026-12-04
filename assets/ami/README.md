# AMI human-speech examples for TruStory

One continuous 60-second real meeting video plus six edited WAV clips from three meetings, each in headset (IHM) and distant-microphone (SDM) conditions. Each clip includes a human reference TXT. Three case JSON files contain the paired headset/distant-microphone AWS transcripts, original hashes and service job identifiers. These are six recording conditions from three meetings, not six independent cases.

## Use
1. Start the app and open All Cases. AMI EN2002a, EN2002b and EN2002c load automatically when the ten-case library has room. Use `/index.html?workspace=human&case=ami-EN2002a` for the human-only demonstration.
2. Open Statements & Interviews. Matching WAV audio attaches automatically after checking its hash against transcript provenance. Open the separate human reference links to inspect the aggregate reference text.
3. Select Prepare fresh AMI transcription to create an empty case with two registered WAV files. Select Process in Evidence to submit a new paid Transcribe job. No cloud job starts just by opening a sample or preparing the fresh case.

Chrome verification on December 3: all three cases appear; audio decodes and playback advances; reload reattaches audio; preparing a fresh EN2002a case supplies no transcript, registers one video and two audio files and makes zero AWS submissions. No fresh AWS jobs or new accuracy measurements were run for this integration.

## Source and licence
AMI Meeting Corpus, University of Edinburgh and AMI Consortium.
Official corpus: https://groups.inf.ed.ac.uk/ami/corpus/
Official audio/video/manual-transcript download: https://groups.inf.ed.ac.uk/ami/download/
Dataset distribution used: https://huggingface.co/datasets/edinburghcstr/ami (test split, shard 0).
Creative Commons Attribution 4.0: https://creativecommons.org/licenses/by/4.0/

Modifications: selected utterances, converted to mono 16 kHz WAV, concatenated with 0.4-second silence. Original utterance IDs and reference text are in references.json. Clips omit overlapping speech and utterances shorter than four words by the existing selection procedure; they do not test the full difficulty of continuous meetings. The selection has not been independently audited. Transcript timestamps refer to edited clips, not the original meeting clock. Reference TXT is aggregate text, not word-aligned ground truth. Speaker labels are anonymous and not verified identities.

## Boundaries
The video is a continuous crop of the official EN2002a Corner camera with its original Mix-Headset audio, original time311–371seconds. It is real footage and real human speech. It uses the AMI human reference transcript, not a claimed AWS transcript; fresh video transcription remains pending Hub SSO. Provenance, original hashes and annotation IDs are in video-provenance.json. Do not describe these as interrogation footage or a labelled discrepancy benchmark. Paired microphone recordings contain the same selected speech and should not be treated as conflicting accounts. Use unseen meetings for any later held-out evaluation: these clips were already examined in the preliminary evaluation.
