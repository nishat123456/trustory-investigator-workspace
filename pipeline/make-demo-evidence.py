"""Generate the ten-item synthetic TruStory demonstration case.

Every person, place, organisation and statement here is fictional and was written by the
TruStory team for the showcase. Nothing is agency evidence. The script only uses local tools
(macOS `say`, FFmpeg, `textutil`, `cupsfilter`, Pillow). It does not call AWS; run
`node pipeline/capture-replay.cjs` afterwards to process the files with the real services.

Usage: python3 pipeline/make-demo-evidence.py [output-directory]
"""
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "assets" / "demo" / "evidence"

# Fictional incident: an evening equipment delivery at the north entrance of a warehouse.
# The accounts deliberately overlap and disagree on gate state, timing, truck colour and exit route.
RECORDINGS = [
    # The first two reuse the existing synthetic showcase recordings so earlier provenance stays valid.
    {"id": "E01", "file": "E01-account-a.mp4", "reuse": "assets/aws-demo/account-a.mp4",
     "label": "Account A, recorded interview", "kind": "Video interview (MP4)"},
    {"id": "E02", "file": "E02-account-b.mp4", "reuse": "assets/aws-demo/account-b.mp4",
     "label": "Account B, recorded interview", "kind": "Video interview (MP4)"},
    {"id": "E03", "file": "E03-guard-radio.wav", "voice": "Ralph", "codec": ["-c:a", "pcm_s16le"],
     "label": "North post radio log", "kind": "Radio audio (WAV)",
     "text": "North post, seven forty p.m. White box truck at the north gate. "
             "Gate arm is up, I am waving them through. Two people in the cab."},
    {"id": "E04", "file": "E04-dispatch-call.mp3", "voice": "Kathy", "codec": ["-c:a", "libmp3lame", "-b:a", "96k"],
     "label": "Loading dock call to dispatch", "kind": "Phone audio (MP3)",
     "text": "Dispatch, this is the loading dock. The Coastal Supply truck arrived around eight ten. "
             "The north gate was closed when they got here, so the driver called me to open it."},
    {"id": "E05", "file": "E05-driver-memo.m4a", "voice": "Reed (English (US))", "codec": ["-c:a", "aac", "-b:a", "96k"],
     "label": "Driver voice memo", "kind": "Voice memo (M4A)",
     "text": "Note for the delivery log. Got to the north entrance about eight. "
             "Gate was shut, so we waited a few minutes. Me and one helper unloaded four pallets, "
             "then we left through the east gate."},
]

TYPED_NOTE = """Investigator follow-up note (synthetic)

Phone call with the site manager on December 1. The manager states that the north gate is normally locked after 7:30 p.m. and that visiting drivers must call the dock to have it opened.

The manager did not witness the delivery and has not reviewed the camera system."""

SUPERVISOR = """Written statement of the shift supervisor (synthetic)

I reviewed the electronic gate log the next morning. The log shows the north gate arm raised at 7:52 p.m. and lowered at 8:31 p.m.

I did not see the truck myself. The dock team told me it was grey with a blue logo on the door."""

RECEIPT = """COASTAL SUPPLY CO. (fictional)
DELIVERY RECEIPT  No. 40817

Site: North entrance warehouse (synthetic)
Items delivered: 4 pallets, shrink wrapped
Received by: dock attendant
Time signed: 8:22 p.m.

This receipt is a fictional document created for a software demonstration."""

HANDWRITTEN = ["North gate - Tues", "7:52 arm up", "truck white? grey?", "8:31 arm down", "- R.T."]

VISITOR_LOG = [
    "VISITOR SIGN-IN SHEET   NORTH ENTRANCE   (SYNTHETIC)",
    "",
    "Company            Persons   Time in   Time out   Exit",
    "Coastal Supply        2       7:50 pm   8:40 pm    East",
    "Harbor Linen          1       6:05 pm   6:20 pm    North",
    "",
    "Sheet scanned for demonstration. No real visitors.",
]


def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def speak(text, voice, destination, codec, workdir):
    aiff = workdir / (destination.stem + ".aiff")
    run("say", "-v", voice, "-r", "175", "-o", str(aiff), text)
    run("ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(aiff), "-ac", "1", "-ar", "16000", *codec, str(destination))


def font(names, size):
    for name in names:
        for folder in ("/System/Library/Fonts/Supplemental", "/System/Library/Fonts", "/Library/Fonts"):
            path = Path(folder) / name
            if path.exists():
                return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def paper(width, height, seed):
    rng = random.Random(seed)
    image = Image.new("L", (width, height), 236)
    pixels = image.load()
    for _ in range(width * height // 30):
        x, y = rng.randrange(width), rng.randrange(height)
        pixels[x, y] = max(200, min(250, pixels[x, y] + rng.randint(-14, 10)))
    return image.filter(ImageFilter.GaussianBlur(0.6)).convert("RGB")


def handwritten_png(destination):
    image = paper(1400, 1000, 7)
    draw = ImageDraw.Draw(image)
    hand = font(["Bradley Hand Bold.ttf", "Noteworthy.ttc", "MarkerFelt.ttc"], 72)
    y = 140
    for i, line in enumerate(HANDWRITTEN):
        draw.text((150 + (i % 2) * 18, y), line, font=hand, fill=(34, 38, 52))
        y += 150
    image.rotate(-2.2, resample=Image.BICUBIC, fillcolor=(236, 236, 236)).save(destination, "PNG", optimize=True)


def scanned_pdf(destination):
    image = paper(1700, 2200, 11)
    draw = ImageDraw.Draw(image)
    mono = font(["Courier New Bold.ttf", "Courier.ttc"], 40)
    y = 220
    for line in VISITOR_LOG:
        draw.text((140, y), line, font=mono, fill=(28, 28, 28))
        y += 70
    image = image.rotate(0.8, resample=Image.BICUBIC, fillcolor=(236, 236, 236)).filter(ImageFilter.GaussianBlur(0.8))
    image.save(destination, "PDF", resolution=200.0)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = []
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        for item in RECORDINGS:
            target = OUT / item["file"]
            if "reuse" in item:
                shutil.copyfile(ROOT / item["reuse"], target)
            else:
                speak(item["text"], item["voice"], target, item["codec"], work)
            manifest.append({k: item[k] for k in ("id", "file", "label", "kind")})

        (OUT / "E06-investigator-note.txt").write_text(TYPED_NOTE + "\n", encoding="utf-8")
        manifest.append({"id": "E06", "file": "E06-investigator-note.txt", "label": "Investigator follow-up note", "kind": "Typed note (TXT)"})

        source = work / "supervisor.txt"
        source.write_text(SUPERVISOR, encoding="utf-8")
        run("textutil", "-convert", "docx", "-output", str(OUT / "E07-supervisor-statement.docx"), str(source))
        manifest.append({"id": "E07", "file": "E07-supervisor-statement.docx", "label": "Shift supervisor statement", "kind": "Word document (DOCX)"})

        receipt = work / "receipt.txt"
        receipt.write_text(RECEIPT, encoding="utf-8")
        with open(OUT / "E08-delivery-receipt.pdf", "wb") as handle:
            subprocess.run(["cupsfilter", str(receipt)], check=True, stdout=handle, stderr=subprocess.DEVNULL)
        manifest.append({"id": "E08", "file": "E08-delivery-receipt.pdf", "label": "Delivery receipt", "kind": "PDF with selectable text"})

        handwritten_png(OUT / "E09-handwritten-gate-note.png")
        manifest.append({"id": "E09", "file": "E09-handwritten-gate-note.png", "label": "Handwritten gate note", "kind": "Photographed note (PNG)"})

        scanned_pdf(OUT / "E10-visitor-log-scan.pdf")
        manifest.append({"id": "E10", "file": "E10-visitor-log-scan.pdf", "label": "Visitor sign-in sheet", "kind": "Scanned PDF (image only)"})

    for row in manifest:
        row["bytes"] = os.path.getsize(OUT / row["file"])
    (OUT / "manifest.json").write_text(json.dumps({
        "dataset": "synthetic-showcase",
        "id": "north-entrance-ten",
        "title": "North entrance delivery",
        "notice": "Fictional evidence written by the TruStory team for a software demonstration. No real people, agencies or incidents.",
        "items": manifest,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(manifest)} synthetic evidence items to {OUT}")


if __name__ == "__main__":
    main()
