# TYPEWRITER

A native iOS app that recreates the tactile, mechanical and emotional experience of a writing machine — keys that travel, a carriage that slides, ink that lands slightly imperfectly, a bell near the margin, a return lever. Not a notes app.

**Version:** `v0.1.0-alpha` — Mechanical Typewriter Prototype. **Status: written on Windows, never compiled.** See [TEST_REPORT](docs/TEST_REPORT.md).

## Layout
`Typewriter/` Swift sources · `Tests/` XCTest · `preview/` browser design preview · `tools/` sound generator and syntax checker · `docs/` specs · `project.yml` XcodeGen.
`reference-assets/` (owner-supplied references) is intentionally **not tracked**.

## Reference-fidelity mode (default on `dev-reference-fidelity`)
The app is being reconstructed from the owner's reference video — a minimal paper + platen rail + capsule/print-head writing screen with the iOS system keyboard and a lamp mode — **not** a full typewriter simulator. The v0.1.0-alpha mechanical typewriter is kept as a baseline mode. Measurements: [docs/REFERENCE_VIDEO_INDEX.md](docs/REFERENCE_VIDEO_INDEX.md).

## Experimental preview (v0.2.0-alpha, branch `feature/chinese-movable-type`)
Chinese movable-type prototype plus the accepted reference preview behind a mode hub. `python tools/build_experimental.py && python tools/serve_experimental.py 8002` → `http://<LAN-IP>:8002/Typewriter/experimental/`. Public path: `/Typewriter/experimental/`. Browser prototype only; the SwiftUI app has no movable type yet.

## Windows preview (design validation only)
Reference-fidelity preview: open `preview/reference/index.html` directly in a browser (no server needed) — tap "+" on the home page, type on your keyboard or the keyboard approximation, tap the lamp icon (6th toolbar icon) for lamp mode. Query options: `?view=editor`, `?mode=dark`, `?demo=text`, `?instant=1`. Screenshots: `python tools/capture_preview.py <tag>` (needs `pip install playwright` + `playwright install chromium`). The baseline preview below is the previous prototype.

```bash
python -m http.server 8000                 # run from the repository root
# open http://localhost:8000/preview/      (serving from the root lets it load ../Typewriter/Resources/Sounds)
node --test preview/test/engine.test.js    # logic tests of the JS mirror
```
Type on your keyboard or click the keys. Append `?demo=Hello%20world` to auto-type. The preview is *not* the app, and has not yet been viewed in a browser by the author.

## macOS build
Requires Xcode 15.4+/16 and `brew install xcodegen`. Full steps: [docs/BUILD_GUIDE_MACOS.md](docs/BUILD_GUIDE_MACOS.md).
```bash
xcodegen generate && open Typewriter.xcodeproj
```
Set your bundle ID and team in `project.yml` first.

## Docs
[PRD](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/DEVELOPMENT_ROADMAP.md) · [Reference analysis](docs/REFERENCE_ANALYSIS.md) · [Asset inventory](docs/ASSET_INVENTORY.md) · [Interaction analysis](docs/INTERACTION_ANALYSIS.md) · [Test report](docs/TEST_REPORT.md) · [Changelog](CHANGELOG.md)
