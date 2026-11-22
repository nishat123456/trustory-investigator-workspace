"""Offline tests for extraction, transcript validation and scoring."""

import importlib.util
import math
from pathlib import Path
import subprocess
import tempfile
import unittest
import wave

MODULE_PATH = Path(__file__).resolve().parents[1] / "pipeline/local_asr.py"
spec = importlib.util.spec_from_file_location("local_asr", MODULE_PATH)
asr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(asr)


class TranscriptTests(unittest.TestCase):
    def test_segments_preserve_ranges_and_mark_unattributed_speakers(self):
        result = asr.normalize_segments([
            {"start": 0.1, "end": 1.2, "text": " Test sentence. ",
             "words": [{"start": 0.1, "end": 0.6, "word": " Test", "probability": 0.9},
                       {"start": 0.6, "end": 1.2, "word": " sentence.", "probability": 0.8}]}
        ], 2.0)
        self.assertEqual(result[0]["text"], "Test sentence.")
        self.assertEqual(result[0]["end"], 1.2)
        self.assertEqual(result[0]["claims"], [])
        self.assertEqual(result[0]["words"][0]["text"], "Test")

    def test_empty_and_invalid_timestamps_fail_instead_of_fabricating_text(self):
        for segments in [[], [{"start": math.nan, "end": 1, "text": "x"}],
                         [{"start": 3, "end": 1, "text": "x"}],
                         [{"start": 0, "end": 9, "text": "x"}],
                         [{"start": 0, "end": 1, "text": "  "}]]:
            with self.subTest(segments=segments), self.assertRaises(asr.ProcessingError):
                asr.normalize_segments(segments, 2)

    def test_normalization_and_wer_preserve_counts(self):
        self.assertEqual(asr.word_error_rate("Hello, WORLD!", "hello world"),
                         {"referenceWords": 2, "edits": 0, "wer": 0.0})
        self.assertEqual(asr.word_error_rate("one two three", "one three")["edits"], 1)
        self.assertEqual(asr.word_error_rate("one two", "one new two")["edits"], 1)
        self.assertEqual(asr.word_error_rate("one", "two")["wer"], 1.0)
        with self.assertRaises(ValueError):
            asr.word_error_rate("", "text")

    def test_model_must_exist_and_match_pin_before_loading(self):
        with tempfile.TemporaryDirectory() as folder:
            missing = Path(folder) / "missing.pt"
            with self.assertRaises(asr.ProcessingError):
                asr.verify_model(missing)
            wrong = Path(folder) / "wrong.pt"
            wrong.write_bytes(b"not model weights")
            with self.assertRaises(asr.ProcessingError):
                asr.verify_model(wrong)

    def test_ffmpeg_extracts_real_mono_16khz_pcm_and_bounds_duration(self):
        with tempfile.TemporaryDirectory() as folder:
            recording = Path(folder) / "tone.wav"
            with wave.open(str(recording), "wb") as wav:
                wav.setnchannels(2)
                wav.setsampwidth(2)
                wav.setframerate(8000)
                wav.writeframes(b"\x00\x00" * 2 * 8000)
            pcm = asr.extract_audio(recording, max_seconds=2)
            self.assertEqual(len(pcm), 32000)
            with self.assertRaises(asr.ProcessingError):
                asr.extract_audio(recording, max_seconds=0.5)
            invalid = Path(folder) / "invalid.wav"
            invalid.write_text("not audio", encoding="ascii")
            with self.assertRaises(asr.ProcessingError):
                asr.extract_audio(invalid)


if __name__ == "__main__":
    unittest.main()
