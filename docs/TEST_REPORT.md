# Test Report

Environment of every result below: Windows 11, Node v24.19.0, Python 3.14.7. **No Swift compiler, Xcode, simulator or device was available.** Nothing in this report means the native app builds or runs.

Legend: **Locally verified** = executed here and the output seen · **Requires macOS validation** · **Planned**.

## Locally verified

| Check | Command | Result |
|---|---|---|
| Engine/document/unicode logic — JS **mirror** (`preview/engine.js`), 17 tests | `node --test preview/test/engine.test.js` | 17 pass, 0 fail |
| Swift syntax (tree-sitter-swift, 25 files incl. tests) | `python -I tools/check_swift_syntax.py` | 0 parse errors. Syntax only: no type-checking, no SDK resolution |
| Sound generation, 11 mono 16-bit 44.1 kHz WAVs | `python tools/generate_sounds.py` | Files written (3.5–132 KB). **Not listened to** |

Scope of the 17 mirror tests: typing/advance, space (no ink), return, backspace (+left stop), auto-return wrap, lock jam, bell exactly once, event ordering, sound/haptic/strike timestamp equality, key-variant non-repetition, control-character rejection, grapheme/wide-character handling incl. backspace of a wide glyph, paste sequencing, plain-text projection, page validation, jitter determinism/bounds, JSON round-trip.

> These prove the **design** of the algorithms. The Swift implementations are separate code that has not been run; divergences (PRNG streams, Unicode width classification, `Character` vs `Intl.Segmenter` grapheme rules) are possible.

## Written but not run (Requires macOS validation)

* `Tests/TypewriterTests/EngineTests.swift` (11 tests), `DocumentTests.swift` (6 document/unicode/jitter, 4 persistence, 2 movable-type).
* Persistence tests exercise atomic save, backup fallback with an untouched corrupt primary, list skipping corrupt files, not-found.

## Requires macOS validation (nothing attempted)

Compile; XCTest; layout on iPhone/iPad sizes; key press feel and multi-touch; audio latency and mixing with other audio; silent switch; Core Haptics patterns on device and the UIKit fallback; hardware keyboard (`pressesBegan`, key mapping, Command-chord passthrough); export image/PDF output; Reduce Motion; VoiceOver; performance of long documents; autosave across app lifecycle.

## Browser preview

Not visually verified: an automated headless-browser screenshot was blocked by the tool sandbox, and no manual run was performed. The page and script have not been executed in a browser by the author.

## Known limitations / assumptions
* Backspace lifts ink (a convenience; real machines don't).
* Width classification for wide characters is a table approximation.
* The Western typewriter accepts any printable grapheme but has no Chinese-specific mechanics yet.
* Key sounds are synthesised, not recorded.
* Hardware-key-up animation isn't tied to physical release.
