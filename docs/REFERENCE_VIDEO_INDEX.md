# Reference Video Index

Source: `reference-assets/original-video/98aed33ffe823c8381f35dde8c6b8bb5.mp4` (the file supplied as the "original"; **its SHA-256 is identical to `PinkTypewriter/docs/reference/reference.mp4`**, so this is the same footage analysed earlier).
Probe: 592×1280 portrait, 47.27 s, 29.98 fps, H.264 + mono AAC. A hand-held camera filming an iPhone (iPhone 14 Pro-class) with a social-platform overlay. After ≈46 s the footage shows the iOS Control Center — unrelated, ignored.

Method: 95 frames at 0.5 s (full-size PNGs inspected via contact sheets and 2× crops); 30 fps extractions at 17.0–18.2 s (keystrokes), 21.4–23.2 s (light→dark) and 43.4–44.8 s (dark→light); luminance sampling for transition curves; pixel sampling for colours. Working files live in `.work/` (git-ignored; third-party material).
Confidence: **H** high (directly seen, repeated) · **M** medium (seen once / needs estimate) · **L** low. Distances are in *u* = 1/393 of screen width (≈ iOS points on a 393 pt screen), corrected for the ≈0.93 vertical foreshortening of the tilted phone. **Perspective was not fully rectified**: the phone is hand-held and moves, so measurements carry roughly ±5 %.

## Sequences

| # | Time | Interaction | Interface state | Moving parts | Duration | Relative positions | Colour / light | Conf. |
|---|---|---|---|---|---|---|---|---|
| 1 | 0–2.5 s | Home | Full-screen lilac paper; small title top-left + subtitle; "+" above the rail; rail at ≈62 % of screen height with the capsule centred and the head above it; two tabs at the bottom. Finger hovers over "+" (1.0–2.0 s). | — | — | rail 62 %, "+" ≈66 u above rail | lilac `~(157,135,180)`→`(168,139,187)` | H |
| 2 | 2.5–3.5 s | Open a page | Header (back chevron, counter, share) appears; paper still full-screen; placeholder lines near the rail; toolbar at bottom. | home UI fades; header fades in | not resolvable at 0.5 s | rail ≈60 % | pink paper replaces lilac | M |
| 3 | 3.5–4.5 s | Keyboard rises | Paper top drops to ≈21 % of screen height and gains tall rounded shoulders; body above it is near-black; toolbar pill sits above the keyboard; rail rises to ≈46 %. | keyboard slide; paper top; rail | ≈0.4–0.5 s (estimate) | see Geometry | — | M |
| 4 | 6–17 s | Typing | Characters print at the active line; counter increments per grapheme. | head hop, capsule step | see #5 | active line centre ≈52 u above rail | — | H |
| 5 | 17.3–18.0 s @30 fps | One keystroke | The I-shaped head rises ≈18 u toward the text line, the glyph appears at the apex together with an underscore caret, the head returns. Capsule + head step right one character pitch (≈10.5 u). First capsule dot flashes orange/red. | head Y, capsule X | head round trip ≈0.10–0.13 s (3–4 frames); step ≈0.09 s | head rests ≈12 u below text line centre, on a post above the capsule | dot1 green-yellow at rest, orange on hit | H (timing M) |
| 6 | 12–14.5 s | Line wrap | When a word no longer fits, the whole word moves to the next line; earlier lines move up so the active line stays fixed above the rail. Capsule returns to the left margin. | text block ↑ one pitch (19 u); capsule ← | feed ≈0.2 s (**estimated**, not measured) | wrap at 21 columns: "This App is so cool!" (20) / "Write and save notes" (20) / "in best possible" / "ways!" | — | H (positions) / L (duration) |
| 7 | 10.5–11.5, 18.5–20, 40–42 s | Keyboard layers | Letters ⇄ numbers/punctuation; shift/caps changes; key preview bubbles on touch. | system keyboard | — | — | — | H |
| 8 | 22.10–22.40 s @30 fps | Light → dark (lamp mode) | Body already near-black; paper darkens and the V-shaped light appears; keyboard flips to dark. | paper luminance 148→50 (of 255) | **≈0.30 s**, slightly eased | cone apex on the head | paper outside light `~(94,63,73)` camera value; light `~(240,170,170)` | H |
| 9 | 22.5–42 s | Lamp mode typing | Light cone: apex at the head base, half-width ≈12.4·√h (u) up to the paper top, dim corners (lobes); the cone follows the head horizontally; text inside the light reads dark-on-pink, outside is dim. Capsule becomes dark with two amber dots. | cone X with head | per-key step ≈0.09 s | — | toolbar `~(154,106,129)`; body `(10,4,15)`; rail `(24,13,22)` | H |
| 10 | 44.05–44.30 s @30 fps | Dark → light | Reverse of #8. | luminance 95→165 | **≈0.25 s** | — | — | H |
| 11 | 45–46.5 s | Back to home | Full-screen lilac home page again. | — | transition not captured | — | — | M |

## Geometry measured (393 × 852 logical screen, keyboard up)

| Element | Value | Conf. |
|---|---|---|
| Header row centre | ≈85 u from top (below the Dynamic Island) | M |
| Paper top | ≈179 u (21 % of height); full width; elliptical shoulders ≈ 36 u wide × 100 u tall | M |
| Platen rail | centre ≈392 u (46 %); body ≈11 u thick; black end caps ≈14 × 22 u at the paper edges | H |
| Capsule | ≈88 × 36 u, fully rounded, lighter than paper, soft shadow; 3 dots ≈5 u at ≈10/21/32 u from its left | H |
| Print head | I-beam ≈20 u wide × 18 u tall on a ≈8 u post, centred on the capsule | H |
| Text | monospaced slab typewriter face, ≈17.4 u, advance ≈10.45 u, pitch ≈19 u, 21 columns, column centred (left margin ≈87 u) | H |
| Ink | mostly dark brown-black; some words markedly lighter; slight vertical jitter; heavy-ish stroke | H |
| Toolbar | pill ≈345 × 40 u, ≈12 u above the keyboard; 7 icon centres at 6.6 / 19.8 / 33.9 / 47.6 / 61 / 75.7 / 93 % of its width | H (icons visible) |
| Keyboard | iOS system keyboard, light appearance with a pink/lilac cast, dark appearance in lamp mode; ≈0.74 × screen width tall | H |
| Counter | `n / 3,000` monospaced bold ≈12 u, right of centre, left of the share icon | H |

## Behaviour classification

**Directly observed:** everything tagged H above; the caret is an underscore; head hop + capsule step on each glyph; word wrap; lamp mode look and timing; home → editor layout change; system keyboard with key-preview bubbles.
**Inferred:** that the lamp icon toggles dark mode (finger not visible at the toggle); feed duration; head hop easing; that capsule dot 1's colour indicates keystroke activity; keyboard-rise duration.
**Unknown (PROVISIONAL in the app):** function of every toolbar icon (chevron, tray, flower, page, magnifier/reel, knob); meaning of the dots; the tiny flower/sparkle glyphs that appear after "!" and elsewhere in the text (not reproduced); audio and haptics (the recording's audio cannot be isolated); behaviour when moving the caret into earlier text; how the "+" differs from the page icon.
