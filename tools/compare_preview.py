#!/usr/bin/env python3
"""Build side-by-side images: [reference frame crop | previous prototype | updated prototype].
Reads third-party reference frames from .work/ and writes to .work/visual-comparison/ (git-ignored; never publish)."""
import sys, pathlib
from PIL import Image, ImageDraw
root = pathlib.Path(__file__).resolve().parent.parent; w = root / ".work"
tag = sys.argv[1]
vc = w / "visual-comparison"
# reference phone-screen crops (full-size frames, manual crop of the handheld phone; perspective-distorted)
REF = {"typing": ("f_033", (132, 188, 528, 990)), "lamp": ("f_053", (132, 188, 528, 990)), "home": ("f_005", (50, 70, 245, 390)), }
def fit(im, h=900):
    return im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
def label(im, text):
    d = ImageDraw.Draw(im); d.rectangle((0, 0, im.width, 18), fill="black"); d.text((4, 3), text, fill="yellow"); return im
for state in ("typing", "lamp"):
    ref = Image.open(w / "reference-frames" / (REF[state][0] + ".png")).crop(REF[state][1])
    cols = [label(fit(ref), "reference (camera, perspective)")]
    prev = vc / f"baseline_iphone-393x852_typing.png"
    if prev.exists() and state == "typing": cols.append(label(fit(Image.open(prev)), "previous prototype"))
    new = vc / f"{tag}_iphone-393x852_{state}.png"
    cols.append(label(fit(Image.open(new)), f"updated ({tag})"))
    sheet = Image.new("RGB", (sum(c.width for c in cols) + 10 * (len(cols) - 1), 900 + 0), "#222")
    x = 0
    for c in cols: sheet.paste(c, (x, 0)); x += c.width + 10
    sheet.save(vc / f"compare_{tag}_{state}.png"); print("wrote", f"compare_{tag}_{state}.png", sheet.size)
