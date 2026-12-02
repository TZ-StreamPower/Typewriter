# Interaction Analysis

> **SUPERSEDED (2026-12-02).** See `docs/REFERENCE_VIDEO_INDEX.md` for measured timings (keystroke hop ≈0.10–0.13 s, carriage step ≈0.09 s, lamp transition ≈0.25–0.30 s). The "Interaction model adopted for TYPEWRITER" table below describes the **baseline** mechanical typewriter only, not the reference-fidelity mode.

Timeline from a 16-frame contact sheet (frame *n* ≈ 3·n s) plus a 10 fps strip at ~17 s. **[O]** observed, **[I]** inferred.

## Observed sequence (reference video)

| Time | Observation |
|---|---|
| 0 s | Lilac "BOX / blank page" home screen, finger hovering. [O] |
| ~3 s | Paper editor open: header, placeholder text on paper, platen, capsule, toolbar, light keyboard. [O] |
| 6–15 s | Typing "This App is so cool! / Write and save notes / in best possible ways." Counter climbs 6 → 45 / 3,000. [O] |
| 17 s strip | Each keystroke: new glyph appears left of the I-typebar, capsule advances one cell, typebar hops ≈3–4 px and settles. Input-to-glyph latency cannot be measured at 10 fps (hand and phone are filmed, not screen-captured). The hop is seen as the I-bar sitting at slightly different heights between frames. [O, approximate] |
| line wrap | At the end of a line the carriage jumps back to the left and the text block moves up one line; the active line remains at the platen. [O] |
| ~18 s | Keyboard layer switches to numbers/punctuation. [O] |
| ~21–39 s | Dark mode with a heart-shaped light pool on the paper; typing continues; capsule dots coloured. [O] |
| ~42–45 s | Dark mode still active at 42 s; the 45 s frame is the light home screen again (the switch back was not captured in the sampled frames). [O] |

## Response model

* Input is **immediate and per-character**; the print point is a fixed distance above the rail. [O]
* The carriage tracks the caret (insertion point), not only the character count. [I — the earlier prototype's documentation states this; footage shows only appends]
* Sound and haptics cannot be assessed from the footage. [O: audio not isolable]

## Interaction model adopted for TYPEWRITER (design, not observation)

| Event | Timeline (s after touch-down) | Visual | Audio | Haptic |
|---|---|---|---|---|
| Key down | 0 | Keycap travels 3.5 pt | — | — |
| Typebar strike | 0.010 | Typebar hop, ink appears | key1–4 (never same twice running) | sharp transient |
| Escapement | 0.014 | Carriage steps one cell | — | — |
| Bell (col ≥ right-limit − 7) | 0.060 | Carriage dots flash | bell | double tick |
| Key up | 0.085 | Spring back | — | — |
| Space | 0.010 | Wide key travels; carriage steps | thud | duller/heavier |
| Return | 0 / 0.02 / 0.05 | Lever key, paper feeds one line (0.20 s), carriage slides home (0.22–0.55 s) | lever → paper → slide | rumble, then end-stop thump |
| Margin (lock mode) | 0.004 | Paper shudders | jam clack | light tick |
| Margin (auto-return) | — | Automatic return, then print | as Return | as Return |
| Backspace | 0.010 | Carriage steps back, ink lifted | tick | light |

All rows are produced by one function (`TypewriterEngine.process`) as a single sorted event list; views, `AudioEngine` and `HapticEngine` only consume it. Constants live in `TypewriterEngine.Timing` and are mirrored in `preview/engine.js`.

## Differences from the reference

* Custom mechanical keyboard instead of the system keyboard.
* Authentic carriage stops/bell/return that the footage does not show.
* No lamp mode, home/BOX screen or counter yet.
