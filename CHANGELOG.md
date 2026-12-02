# Changelog

## [0.1.0-alpha] — Mechanical Typewriter Prototype (unreleased, local `dev` branch)
### Added
- Native SwiftUI project (XcodeGen), iOS 17+, iPhone + iPad.
- Foundation-only core: `PageSetup`, `PaperDocument`, `TypewriterEngine` (single timestamped mechanical event timeline), deterministic ink jitter, JSON persistence with backup.
- Custom round-key mechanical keyboard, hardware keyboard capture, paper/platen/carriage/typebar views, line feed and paper replacement animations.
- `AudioEngine` (preloaded buffers, voice pool, pitch variation) and `HapticEngine` (Core Haptics + fallback); 11 synthesised sounds (`tools/generate_sounds.py`).
- Library, settings (margins, margin behaviour, paper stock, feedback), export to text/PNG/PDF.
- Chinese movable type architecture scaffold and writing-mode switch.
- Browser preview in `preview/` with a JS mirror of the engine and 17 passing Node tests.
- Docs: PRD, architecture, roadmap, reference/asset/interaction analyses, macOS build guide, test report.

### Not verified
- No macOS build, XCTest run, simulator or device test has been performed. See `docs/TEST_REPORT.md`.
