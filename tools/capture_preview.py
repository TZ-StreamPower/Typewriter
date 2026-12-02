#!/usr/bin/env python3
"""Capture screenshots of the browser preview with Playwright (local file:// pages; no server).
Output goes to .work/visual-comparison/ which is git-ignored (it may be combined with third-party reference frames).
Usage: python tools/capture_preview.py <tag> [reference|baseline]"""
import sys, pathlib, urllib.parse
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
out = root / ".work" / "visual-comparison"; out.mkdir(parents=True, exist_ok=True)
tag = sys.argv[1] if len(sys.argv) > 1 else "run"
which = sys.argv[2] if len(sys.argv) > 2 else "reference"
TEXT = "This App is so cool! Write and save notes in best possible ways!\n\nI want you to download now and before"
VIEWPORTS = {"iphone-se-375x812": (375, 812), "iphone-390x844": (390, 844), "iphone-393x852": (393, 852), "iphone-max-430x932": (430, 932), "ipad-768x1024": (768, 1024)}

def url(path, **q):
    return (root / path).as_uri() + ("?" + urllib.parse.urlencode(q) if q else "")

with sync_playwright() as p:
    b = p.chromium.launch()
    errors = []
    for name, (w, h) in VIEWPORTS.items():
        if which == "baseline" and name != "iphone-393x852": continue
        pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
        pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        if which == "baseline":
            pg.goto(url("preview/index.html", demo=TEXT)); pg.wait_for_timeout(1500)
            pg.screenshot(path=str(out / f"{tag}_{name}_typing.png")); continue
        pg.goto(url("preview/reference/index.html", instant=1)); pg.wait_for_timeout(300)
        pg.screenshot(path=str(out / f"{tag}_{name}_home.png"))
        pg.goto(url("preview/reference/index.html", instant=1, view="editor")); pg.wait_for_timeout(300)
        pg.screenshot(path=str(out / f"{tag}_{name}_empty.png"))
        pg.goto(url("preview/reference/index.html", instant=1, demo="This App is so cool! Write and save notes in best possible")); pg.wait_for_timeout(300)
        pg.screenshot(path=str(out / f"{tag}_{name}_typing.png"))
        pg.goto(url("preview/reference/index.html", instant=1, demo=TEXT)); pg.wait_for_timeout(300)
        pg.screenshot(path=str(out / f"{tag}_{name}_lines.png"))
        pg.goto(url("preview/reference/index.html", instant=1, demo=TEXT, mode="dark")); pg.wait_for_timeout(500)
        pg.screenshot(path=str(out / f"{tag}_{name}_lamp.png"))
        pg.close()
    b.close()
print("errors:", errors or "none"); print("saved to", out)
