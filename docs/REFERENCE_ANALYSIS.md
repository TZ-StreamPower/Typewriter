# Reference Analysis

> **SUPERSEDED in part (2026-12-02, branch `dev-reference-fidelity`).** The detailed, measured analysis is now `docs/REFERENCE_VIDEO_INDEX.md`. This first-pass report under-read the footage: it described the paper as inset with small rounded corners, assumed the layout was a fixed fraction of the screen, treated the lamp mode as a "heart" to defer, and let the design drift toward a physical typewriter. Corrections: the paper is nearly full width with tall elliptical shoulders; the rail rises from ≈62 % to ≈46 % of the screen height when the keyboard opens; text wraps at 21 columns; the print head hops ≈18 u per keystroke; the lamp light is a V-shaped cone with its apex on the head; the keyboard is the system keyboard. The sections below are kept for history.

Source: `reference-assets/PinkTypewriter/` (owner-supplied; **not committed**, licence unknown — see `ASSET_INVENTORY.md`).

Method: file inventory; video probed with FFmpeg (bundled via the `imageio-ffmpeg` Python package); a 4×4 contact sheet (one frame per 3 s) and a 10 fps crop around the carriage were extracted into `.work/` (git-ignored) and inspected by eye; the two supplied stills were viewed; the existing Swift source and its docs were read.
Legend: **[O]** directly observed in frames · **[I]** inferred · **[D]** documented by the earlier prototype's own notes, not independently verified.

## 1. What the reference is

* A phone-filmed screen recording of an unidentified third-party iPhone app (a social-platform overlay with captions is composited on top), 592×1280, 47.27 s, 30 fps, H.264 + mono AAC. [O]
* Plus a previously generated SwiftUI project ("PinkTypewriter", Linux-authored, never compiled — its own `VALIDATION.md` says so). It is a *reconstruction of the video*, not the original app's source. [D]
* The video is a camera recording of a phone, so colour, perspective and compression are distorted; exact design parameters cannot be recovered. [O]

## 2. Machine structure observed

| Element | Observation | Tag |
|---|---|---|
| Header | Near-black. Back chevron left; character counter `n / 3,000` and share icon right. | O |
| Paper | Single pink sheet, large rounded top corners, faint dark specks (grain), no ruling. Occupies the upper half of the screen. | O |
| Platen | Horizontal black two-tone rail spanning the screen width with end fittings; sits ~⅔ down the paper. Text lands just above it. | O |
| Carriage | Small pink capsule on the rail with three dots; slides horizontally in step with typing. | O |
| Typebar | A black "I"-shaped mark standing on the capsule, at the print point. It hops slightly on each strike (visible in the 10 fps strip). | O |
| Typography | Slab-serif typewriter face, ~17 pt, dark ink, uneven darkness, tiny emoji/flower glyphs at line end. | O |
| Line behaviour | Active line stays at the platen; earlier lines scroll up when a line is added. | O |
| Toolbar | Narrow rounded pill above the system keyboard with 7 icons (chevron, tray, flower, page, magnifier, lamp, eraser/dot). Function of each is not shown. | O (layout) / unknown (function) |
| Keyboard | Standard iOS keyboard, tinted pink in light mode and dark in lamp mode. Switches to the numeric layer at ~18 s. | O |
| Lamp / "heart" mode | At ~21 s the body goes dark; a heart-shaped soft pink pool of light remains on the paper around the active text. | O |
| Home screen | Frames 0 and 15 show a lilac page titled "BOX" with a "blank page" subtitle and two bottom tabs. | O |
| Perspective | Phone held in hand, near-top-down; no machine chassis is visible — the "typewriter" is the paper + platen + carriage only. | O |

## 3. Not present in the reference (so TYPEWRITER adds them)

Individual physical keys, a typebar swinging to the paper, ribbon, carriage-return lever/animation, end-of-line bell, spacebar travel, paper replacement animation, export to PDF/image. None of these are shown in the footage; their design in this project is original and based on mechanical-typewriter conventions, **not** on the reference.

## 4. Audio

The video's audio track is mono AAC at 46 kb/s and contains ambient capture; no typewriter sound could be reliably isolated. The earlier prototype ships three synthesised WAVs. TYPEWRITER generates its own set with `tools/generate_sounds.py` and does not use either. [I]

## 5. Decisions drawn from the reference

1. Keep the **composition**: dark body, pink paper with rounded top, platen rail across the paper, capsule carriage with an I-typebar that tracks the print point, active line fixed at the platen with earlier lines fed upward.
2. Replace the system keyboard with a **custom mechanical keyboard** (product requirement; the reference shows none).
3. Keep paper tint pink by default ("Blush"); add Cream and White stocks.
4. Defer the lamp/heart lighting mode (observed, but outside Phase 1 scope) to a later milestone.
5. Do not reuse any reference source, icon, sound or text. Reference code was read for context only.

## 6. Open questions

* The functions of the 7 toolbar icons.
* Whether the real app moves the paper or the head with the carriage (footage shows the head moving). The preview/native app follow the footage.
* Colour accuracy (estimated from compressed, camera-captured pixels).
