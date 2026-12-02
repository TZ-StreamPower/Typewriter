# Changelog

## [0.2.0-alpha, experimental] — Chinese movable type preview (branch `feature/chinese-movable-type`)
### Added
- `preview/movable/`: browser prototype (typesetting, mirrored blocks, print plan, composition editing, script switch, persistence) with 15 Node tests.
- `preview/experimental/` mode hub; `tools/build_experimental.py`, `serve_experimental.py`, `test_experimental.py`, `deploy_experimental.py`. Published under `/experimental/`; the accepted reference preview at the root is unchanged.
### Not verified
- No Swift build/test and no real-iPhone test. The SwiftUI app has no movable-type implementation yet.

## [Unreleased] — Reference-fidelity reconstruction (branch `dev-reference-fidelity`)
### Changed
- **Direction corrected**: default experience is now a reconstruction of the reference video, not a typewriter simulator. Round physical keys, bell, return lever etc. remain only in the selectable baseline mode.
### Added
- `docs/REFERENCE_VIDEO_INDEX.md`: timestamped, measured analysis (30 fps keystroke motion, 0.25–0.30 s lamp transition, geometry, colours, observed/inferred/unknown split).
- `preview/reference/`: interactive browser reconstruction (home, editor, 21-column word wrap, hopping print head, capsule steps, lamp cone following the head, floating toolbar, iOS-style keyboard approximation) + 7 Node tests.
- `tools/capture_preview.py`, `tools/compare_preview.py`: Playwright screenshots at 5 viewports and local side-by-side comparison (output stays in git-ignored `.work/`).
- Native `Features/ReferenceWriter` (default mode): hidden `UITextView` for the system keyboard/IME, Canvas-drawn text with ink variation, measured metrics, lamp cone, `WrappedText`, `PageRepository`, Swift tests (not yet run).
### Docs
- CLAUDE.md revised; REFERENCE_ANALYSIS / INTERACTION_ANALYSIS marked superseded; ASSET_INVENTORY notes the "original" video is byte-identical to the earlier reference.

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
