# Development Roadmap

Status: ✅ implemented (see TEST_REPORT for verification level) · 🔶 partial · ⬜ planned.

## Milestone 0 — Foundation
✅ repo audit · ✅ reference audit (3 docs) · ✅ XcodeGen project · ✅ architecture + design docs · ✅ git workflow · ✅ CLAUDE.md

## Milestone 1 — Functional mechanical prototype
✅ main writing UI · ✅ mechanical keyboard · ✅ paper rendering · ✅ printing/ink jitter · ✅ carriage, return, space, delete · ✅ audio + haptic engines · ✅ hardware keyboard · ✅ persistence · ✅ export · ✅ browser preview
*All Swift code awaits its first macOS compile.*

## Milestone 2a — Reference-fidelity reconstruction (branch `dev-reference-fidelity`)
✅ video analysis + index · ✅ browser reconstruction (4 capture/compare cycles) · ✅ lamp mode · ✅ home screen · ✅ native SwiftUI port (uncompiled) · ⬜ macOS compile + side-by-side device recording vs footage · ⬜ native visual refinement · ⬜ measure feed/return durations from screen recordings (not camera footage) · ⬜ confirm toolbar icon functions with the owner · ⬜ sparkle glyphs (behaviour unknown) · ⬜ audio/haptics only if reference audio becomes available

## Milestone 2 — Reference fidelity (needs macOS device) [baseline plan, superseded by 2a]
⬜ compare against extracted frames side-by-side · ⬜ tune proportions/lighting · ⬜ lamp (heart) mode · ⬜ toolbar parity decisions · 🔶 sync of sound/motion/haptics (timeline done; device latency unmeasured) · ⬜ iPad layout pass (landscape, larger keyboard) · ⬜ real typebar swing animation (currently a hop) · ⬜ ribbon colour/wear · ⬜ app icon

## Milestone 3 — Chinese movable type prototype
🔶 architecture (protocols, layout, press state machine) · ⬜ input strategy decision (bundled dictionary vs system IME as composition source) · ⬜ type-block tray and pick-up gestures · ⬜ frame assembly · ⬜ ink roller + press animation · ⬜ vertical layout · ⬜ Simplified/Traditional converter with ambiguity UI

## Milestone 4 — Native device validation
⬜ `xcodegen generate`, build, fix compile errors · ⬜ run XCTest · ⬜ iPhone + iPad testing · ⬜ audio latency / haptic feel / performance (Canvas redraw cost on long documents) · ⬜ release candidate

## Known technical risks
* Never compiled: expect a first round of Swift compiler fixes (strict-concurrency warnings around `DispatchQueue` closures in `@MainActor` types).
* `Canvas` redraws all visible glyphs per frame during feed animation; culling by row is implemented, profiling is not.
* Synthesised sounds are placeholders for real recordings.
