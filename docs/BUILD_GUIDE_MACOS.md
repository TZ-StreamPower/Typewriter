# Build Guide — macOS

> **Status: never built.** This repository was authored on Windows. Treat the first macOS build as the first compile; expect to fix some Swift errors. Record results in `docs/TEST_REPORT.md`.

## Requirements
* macOS 14+ with **Xcode 15.4+** (Xcode 16 recommended), iOS 17 SDK.
* [XcodeGen](https://github.com/yonaskolb/XcodeGen): `brew install xcodegen`.
* An Apple ID / development team for device installs (simulator needs none).

## Steps
1. Clone and check out `dev`:
   ```bash
   git clone https://github.com/TZ-StreamPower/Typewriter.git && cd Typewriter && git checkout dev
   ```
2. (Optional) regenerate sounds — they are already committed: `python3 tools/generate_sounds.py`
3. Edit `project.yml`: set `bundleIdPrefix`, both `PRODUCT_BUNDLE_IDENTIFIER` values and `DEVELOPMENT_TEAM`. (Simulator builds work without a team.)
4. Generate and open the project (the `.xcodeproj` is git-ignored and always generated):
   ```bash
   xcodegen generate && open Typewriter.xcodeproj
   ```
5. Select the **Typewriter** scheme and an iPhone or iPad simulator, then press ⌘R.
6. Tests: ⌘U, or
   ```bash
   xcodebuild test -scheme Typewriter -destination 'platform=iOS Simulator,name=iPhone 15'
   ```
   Use any installed simulator name (`xcrun simctl list devices available`).
7. Device: connect, enable Developer Mode, choose your team, run. Haptics and real audio latency can only be judged on a device.

## Likely first-build issues
* Strict-concurrency warnings/errors for `DispatchQueue.main.asyncAfter` closures that call `@MainActor` methods (`TypewriterViewModel`). Fix by wrapping in `Task { @MainActor in … }` or `MainActor.assumeIsolated`.
* SwiftUI type-checker complexity timeouts in `KeyboardView.body` — split into sub-views if reported.
* `ImageRenderer.render` PDF closure: confirm it compiles under the installed SDK.
* Missing app icon → warning only.

## Validation checklist (device)
See "Requires macOS validation" in `docs/TEST_REPORT.md`.
