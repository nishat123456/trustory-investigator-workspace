"""Bounded, local-only audio extraction and English Whisper transcription."""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys

MODEL_SHA256 = "d3dd57d32accea0b295c96e26691aa14d8822fac7d9d27d5dc00b4ca2826dd03"
ROOT = Path(__file__).resolve().parents[1]
MAX_SECONDS = 300
MAX_BYTES = 25 * 1024 * 1024


class ProcessingError(Exception):
    """A safe, user-actionable processing failure."""


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def verify_model(path: Path) -> str:
    if not path.is_file():
        raise ProcessingError("Pinned tiny.en model is missing. Complete local setup first.")
    digest = sha256_file(path)
    if digest != MODEL_SHA256:
        raise ProcessingError("Model checksum does not match the approved tiny.en pin.")
    return digest


def extract_audio(path: Path, max_seconds: float = MAX_SECONDS) -> bytes:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise ProcessingError("FFmpeg is unavailable. Complete local setup first.")
    if not path.is_file() or not 0 < path.stat().st_size <= MAX_BYTES:
        raise ProcessingError("Choose a nonempty recording no larger than 25 MB.")
    # No network/playlist demuxers. Decode only the first audio stream, bounded in time.
    command = [ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error",
               "-max_alloc", "67108864", "-protocol_whitelist", "file,pipe",
               "-format_whitelist", "wav,mp3,mov,matroska,webm,ogg,flac,aac",
               "-i", str(path.resolve()), "-map", "0:a:0", "-vn", "-sn", "-dn",
               "-ac", "1", "-ar", "16000", "-t", str(max_seconds + 1),
               "-f", "s16le", "pipe:1"]
    try:
        result = subprocess.run(command, capture_output=True, check=True, timeout=45)
    except subprocess.TimeoutExpired as error:
        raise ProcessingError("Audio extraction exceeded the local time limit.") from error
    except (OSError, subprocess.CalledProcessError) as error:
        raise ProcessingError("Recording has no readable supported audio stream.") from error
    pcm = result.stdout
    if not pcm or len(pcm) % 2:
        raise ProcessingError("Recording has no readable audio samples.")
    if len(pcm) > int(max_seconds * 16000 * 2):
        raise ProcessingError("Recording exceeds the five-minute local processing limit.")
    return pcm


def finite_range(start: object, end: object, duration: float) -> tuple[float, float]:
    if (isinstance(start, bool) or isinstance(end, bool)
            or not isinstance(start, (int, float)) or not isinstance(end, (int, float))
            or not math.isfinite(start) or not math.isfinite(end)
            or start < 0 or end < start or end > duration + 0.1):
        raise ProcessingError("Transcription returned an invalid time range.")
    return round(min(start, duration), 3), round(min(end, duration), 3)


def normalize_segments(segments: list, duration: float) -> list[dict]:
    if not segments or len(segments) > 200:
        raise ProcessingError("No usable speech found, or transcript exceeds 200 segments.")
    normalized = []
    previous_start = 0
    for segment in segments:
        start, end = finite_range(segment.get("start"), segment.get("end"), duration)
        text = segment.get("text", "").strip()
        if not text or len(text) > 4000 or start < previous_start:
            raise ProcessingError("Transcription returned empty, unordered or excessive text.")
        words = []
        for word in segment.get("words", []):
            word_start, word_end = finite_range(word.get("start"), word.get("end"), duration)
            probability = word.get("probability")
            if (not isinstance(probability, (int, float)) or not math.isfinite(probability)
                    or not 0 <= probability <= 1 or word_start < start - 0.1
                    or word_end > end + 0.1 or not word.get("word", "").strip()):
                raise ProcessingError("Transcription returned invalid word alignment.")
            words.append({"start": word_start, "end": word_end,
                          "text": word["word"].strip(), "probability": round(probability, 5)})
        normalized.append({"start": start, "end": end,
                           "cue": f"{int(start // 60):02d}:{int(start % 60):02d}",
                           "text": text, "claims": [], "words": words})
        previous_start = start
    return normalized


def word_error_rate(reference: str, hypothesis: str) -> dict:
    def tokens(value: str) -> list[str]:
        return re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)?", value.lower().replace("\u2019", "'"))

    expected, actual = tokens(reference), tokens(hypothesis)
    if not expected:
        raise ValueError("Reference must contain at least one scored word.")
    previous = list(range(len(actual) + 1))
    for row, word in enumerate(expected, 1):
        current = [row]
        for column, candidate in enumerate(actual, 1):
            current.append(min(current[-1] + 1, previous[column] + 1,
                               previous[column - 1] + (word != candidate)))
        previous = current
    edits = previous[-1]
    return {"referenceWords": len(expected), "edits": edits, "wer": edits / len(expected)}


def transcribe_file(path: Path, model_path: Path) -> dict:
    model_hash = verify_model(model_path)
    if not path.is_file() or not 0 < path.stat().st_size <= MAX_BYTES:
        raise ProcessingError("Choose a nonempty recording no larger than 25 MB.")
    input_hash = sha256_file(path)
    pcm = extract_audio(path)
    if sha256_file(path) != input_hash:
        raise ProcessingError("The recording changed during extraction. Try a stable copy.")
    import numpy as np
    import torch
    import whisper

    torch.set_num_threads(4)
    audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0
    # An absolute verified path prevents Whisper's model-name download behavior.
    model = whisper.load_model(str(model_path.resolve()), device="cpu")
    result = model.transcribe(audio, language="en", task="transcribe", fp16=False,
                              temperature=0, beam_size=5, condition_on_previous_text=False,
                              word_timestamps=True, verbose=None)
    duration = len(audio) / 16000
    segments = normalize_segments(result["segments"], duration)
    return {"schemaVersion": 1, "segments": segments,
            "speaker": "Unattributed speaker(s)",
            "processing": {"engine": "openai-whisper", "version": whisper.__version__,
                           "model": "tiny.en", "modelSha256": model_hash,
                           "inputSha256": input_hash, "audioSha256": hashlib.sha256(pcm).hexdigest(),
                           "processedAt": datetime.now(timezone.utc).isoformat(),
                           "duration": round(duration, 3), "language": "en",
                           "speakerMethod": "unattributed"},
            "limitations": ["Automatic English transcript requires human correction.",
                            "No speaker diarization or identity verification.",
                            "Word probabilities are model scores, not credibility scores.",
                            "No natural-language contradiction detection in this ASR step."]}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--model", type=Path, default=ROOT / "models/tiny.en.pt")
    parser.add_argument("--reference", type=Path)
    args = parser.parse_args()
    try:
        result = transcribe_file(args.input, args.model)
        if args.reference:
            result["evaluation"] = word_error_rate(
                args.reference.read_text(encoding="utf-8"),
                " ".join(segment["text"] for segment in result["segments"]))
        print(json.dumps(result, ensure_ascii=True, allow_nan=False))
        return 0
    except ProcessingError as error:
        print(json.dumps({"error": "processing_failed", "message": str(error)}))
    except (ImportError, OSError):
        print(json.dumps({"error": "setup_required", "message": "Local dependencies or input are unavailable. Check local setup."}))
    except Exception:
        print(json.dumps({"error": "processing_failed", "message": "Local transcription failed. No transcript was accepted."}))
    return 2


if __name__ == "__main__":
    sys.exit(main())
