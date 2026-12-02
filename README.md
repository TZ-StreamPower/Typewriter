# TYPEWRITER

A native iOS app that recreates the tactile, mechanical and emotional experience of a writing machine — keys that travel, a carriage that slides, ink that lands slightly imperfectly, a bell near the margin, a return lever. Not a notes app.

**Version:** `v0.1.0-alpha` — Mechanical Typewriter Prototype. **Status: written on Windows, never compiled.** See [TEST_REPORT](docs/TEST_REPORT.md).

## Layout
`Typewriter/` Swift sources · `Tests/` XCTest · `preview/` browser design preview · `tools/` sound generator and syntax checker · `docs/` specs · `project.yml` XcodeGen.
`reference-assets/` (owner-supplied references) is intentionally **not tracked**.

## Windows preview (design validation only)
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
