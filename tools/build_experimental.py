#!/usr/bin/env python3
"""Build the v0.2.0-alpha experimental preview into ./dist-experimental (git-ignored), designed to be served from ANY
sub-path (e.g. https://tz-streampower.github.io/Typewriter/experimental/): every reference is relative.

  index.html   mode selection (new)
  western/     the approved reference-fidelity preview, copied unchanged except one injected "modes" link on its Home view
  movable/     Chinese movable type prototype

Whitelist only. The stable preview (dist/, gh-pages root) is never read or written by this script.
Usage: python tools/build_experimental.py
"""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "dist-experimental"
SOUNDS = ROOT / "Typewriter" / "Resources" / "Sounds"
WESTERN = ROOT / "preview" / "reference"
MOVABLE = ROOT / "preview" / "movable"
ALLOWED = {".html", ".css", ".js", ".wav", ".txt"}

LINK_CSS = ("<style>#modes{position:fixed;left:max(14px,env(safe-area-inset-left));top:calc(env(safe-area-inset-top) + 10px);z-index:50;display:none;"
            "font:11px -apple-system,Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.55);text-decoration:none;padding:10px 6px}"
            "#screen.home+#modes{display:block}</style>")
LINK_HTML = '<a id="modes" href="../" aria-label="Back to Studio">&lsaquo; Studio</a>'


def main() -> int:
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "western" / "sounds").mkdir(parents=True)
    (OUT / "movable").mkdir(parents=True)
    shutil.copy2(ROOT / "preview" / "experimental" / "index.html", OUT / "index.html")
    for name in ["style.css", "app.js", "model.js"]:
        shutil.copy2(WESTERN / name, OUT / "western" / name)
    for name in ["key1.wav", "key2.wav", "key3.wav", "key4.wav", "tick.wav", "space.wav"]:
        shutil.copy2(SOUNDS / name, OUT / "western" / "sounds" / name)
    html = (WESTERN / "index.html").read_text(encoding="utf-8")
    assert html.count('<script src="model.js">') == 1 and "</head>" in html
    html = html.replace("</head>", LINK_CSS + "</head>", 1).replace('<script src="model.js">', LINK_HTML + '\n<script src="model.js">', 1)
    (OUT / "western" / "index.html").write_text(html, encoding="utf-8")
    for name in ["index.html", "style.css", "lexicon.js", "core.js", "render.js", "audio.js", "app.js"]:
        shutil.copy2(MOVABLE / name, OUT / "movable" / name)
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    (OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")

    bad = [p for p in OUT.rglob("*") if p.is_file() and p.name != ".nojekyll" and p.suffix not in ALLOWED]
    absolute = [p for p in OUT.rglob("*.html") if re.search(r'(?:href|src)="/(?!/)', p.read_text(encoding="utf-8"))]
    if bad or absolute:
        print("REFUSING:", bad, absolute)
        return 1
    n = sum(1 for p in OUT.rglob("*") if p.is_file())
    print(f"dist-experimental ready: {n} files, {sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file()) / 1024:.0f} KiB -> {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
