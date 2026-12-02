"""Build presentation assets from the synthetic evidence itself (no stock or generated imagery).

- waveforms.json: peak envelopes decoded from each recording with FFmpeg (real audio data)
- previews/*.webp: renders of the actual PNG and PDF evidence pages
- grain.png: a small static noise tile used as film grain (no animation)

Usage: python3 pipeline/make-experience-assets.py
"""
import json
import random
import struct
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
EVIDENCE = ROOT / "assets" / "demo" / "evidence"
OUT = ROOT / "assets" / "demo"
BUCKETS = 240


def peaks(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path), "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
                         check=True, capture_output=True).stdout
    samples = struct.unpack(f"<{len(raw) // 2}h", raw)
    size = max(1, len(samples) // BUCKETS)
    envelope = [max(abs(v) for v in samples[i:i + size]) / 32768 for i in range(0, size * BUCKETS, size) if samples[i:i + size]]
    top = max(envelope) or 1
    return {"duration": round(len(samples) / 8000, 3), "peaks": [round(v / top, 3) for v in envelope]}


def webp(image, target, width):
    image = image.convert("RGB")
    ratio = width / image.width
    image.resize((width, round(image.height * ratio)), Image.LANCZOS).save(target, "WEBP", quality=82, method=6)


def main():
    manifest = json.loads((EVIDENCE / "manifest.json").read_text())
    waves = {}
    for row in manifest["items"]:
        if row["file"].rsplit(".", 1)[-1] in {"mp4", "wav", "mp3", "m4a"}:
            waves[row["id"]] = peaks(EVIDENCE / row["file"])
    (OUT / "waveforms.json").write_text(json.dumps({"source": "Decoded from assets/demo/evidence with FFmpeg, 8 kHz mono, max-abs per bucket, normalised per file", "items": waves}) + "\n")

    previews = OUT / "previews"
    previews.mkdir(exist_ok=True)
    webp(Image.open(EVIDENCE / "E09-handwritten-gate-note.png"), previews / "E09.webp", 1400)
    with tempfile.TemporaryDirectory() as tmp:
        for item in ("E08-delivery-receipt", "E10-visitor-log-scan"):
            subprocess.run(["pdftoppm", "-r", "110", "-png", "-singlefile", str(EVIDENCE / f"{item}.pdf"), f"{tmp}/{item}"], check=True)
            webp(Image.open(f"{tmp}/{item}.png"), previews / f"{item[:3]}.webp", 900)

    rng = random.Random(4)
    grain = Image.new("L", (192, 192))
    grain.putdata([max(0, min(255, int(rng.gauss(128, 38)))) for _ in range(192 * 192)])
    grain.save(OUT / "grain.png", optimize=True)
    print("Wrote waveforms.json, previews and grain.png")


if __name__ == "__main__":
    main()
