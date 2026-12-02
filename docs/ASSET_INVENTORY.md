# Asset Inventory

Inspected 2026-12-02. 45 files under `reference-assets/` (all inside `PinkTypewriter/`). **Nothing under `reference-assets/` is committed** (`.gitignore`). Original files were not modified.

## A. Supplied reference materials (not redistributable until the owner confirms licence)

| Path | Type | Size | Notes | Licence status |
|---|---|---|---|---|
| `docs/reference/reference.mp4` | Video | 8.1 MB | 592×1280, 47.27 s, 30 fps, H.264 + mono AAC. Third-party app footage with a social-platform UI overlay (creator handle, comments). | **Unknown / presumed third-party** |
| `docs/reference/normal-16s.jpg`, `heart-32s.jpg` | Stills | 45 KB each | Frames at 16 s and 32 s of the video. | Same as video |
| `PinkTypewriter/**/*.swift` (12 app + 2 test files) | Source | ~60 KB | A prior SwiftUI reconstruction. Uncompiled. | Unknown (project-owner generated) |
| `.../Resources/Sounds/{key,return,delete}.wav` | Audio | 6–27 KB | Mono 16-bit 44.1 kHz synthesised per its docs. | Claimed original synth; **unverified** |
| `.../AppIcon.png` | Image | 40 KB | 1024², opaque. | Unknown |
| `PinkTypewriter.xcodeproj`, `scripts/`, `.vscode/`, `*.md`, `*.json` | Config/docs | — | Hand-generated pbxproj, VS Code tasks, notes. | n/a |

### A2. Added on 2026-12-02

| Path | Notes | Licence status |
|---|---|---|
| `reference-assets/original-video/98aed33ffe823c8381f35dde8c6b8bb5.mp4` | Supplied as the "original video". SHA-256 identical to `PinkTypewriter/docs/reference/reference.mp4` (same 8,129,573 bytes) — it is the same footage, not new material. | Unknown / presumed third-party |

Derived working files (frames, 30 fps strips, comparison images) are written to `.work/` and git-ignored; they contain third-party footage and must not be published.

## B. Not present (checked)

Photographs, textures, fonts (the earlier code references system fonts *American Typewriter*, *Georgia*), animation files (Rive/Lottie), 3D assets, separate sound for bell/carriage/paper. **No Rive source** even though the video's source-platform group is Rive-related; this is not evidence that Rive was used.

## C. Assets used by this project

| Path | Origin | Licence |
|---|---|---|
| `Typewriter/Resources/Sounds/*.wav` (11 files) | Synthesised by `tools/generate_sounds.py` (noise bursts + sine partials; fixed seeds) | Original; project licence |
| Paper grain, platen, keys, carriage, typebar | Drawn procedurally in SwiftUI `Canvas`/shapes | Original |
| Fonts | System **American Typewriter** (iOS built-in, referenced by name, not bundled) | Apple system font; use per Apple licence |
| SF Symbols (toolbar and key glyphs) | Apple | Apple SF Symbols licence (Apple platforms only) |
| App icon | **Missing** (empty asset slot) | — |

## D. Missing materials

Real recorded typewriter samples (higher fidelity than synthesis), app icon, a high-resolution reference of the physical machine (if one exists), the toolbar-icon design, a licence statement for the reference video.
