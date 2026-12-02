# Product Requirements — TYPEWRITER

## Vision
A native iPhone/iPad app that feels like operating a physical writing machine: tactile keys, a moving carriage, ink on paper, a bell, a return lever. Not a notes app; no AI features; no network; no accounts.

## Priorities
Playfulness · mechanical authenticity · sensory satisfaction · tactile interaction · nostalgia · slow, intentional writing.

## Non-goals
Rich text, cloud sync, collaboration, AI assistance, productivity features, analytics.

## Release scope

| Release | Scope |
|---|---|
| **v0.1.0-alpha** | Western mechanical typewriter prototype: custom keyboard, hardware keyboard, engine, paper rendering, carriage/line feed/bell/return, audio + haptic engines, autosave, library, text/PNG/PDF export, mode-switch + Chinese architecture scaffold, browser preview |
| v0.2 | Reference-fidelity pass on device (proportions, lighting, timing), lamp mode, iPad layout polish |
| v0.3 | Chinese movable type prototype |

## Functional requirements (v0.1)
1. Individual round keys with press/release travel; touch-down response.
2. Characters, space, return, backspace, shift; carriage-left/right on hardware.
3. Margins, bell, auto-return or lock, line feed, carriage return, overstrike.
4. Imperfect ink (density, offset, rotation), deterministic per page.
5. Per-document persistence; paper replacement animation; library.
6. Export: plain text, PNG, PDF.
7. Independent audio engine (key ×4 variants, space, tick, lever, slide, paper, bell, jam), preloaded.
8. Independent haptic engine with fallback.
9. Reduce Motion respected; VoiceOver labels on keys and paper.

## Constraints
iOS 17+; Swift/SwiftUI; Apple frameworks only; the repo is authored on Windows and **must be built on macOS** (no build is claimed here).
