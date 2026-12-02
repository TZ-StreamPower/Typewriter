import SwiftUI
import UIKit

@MainActor
final class ReferenceWriterModel: ObservableObject {
    enum Screen { case home, editor }

    // Document state
    @Published private(set) var page: ReferencePage
    @Published private(set) var text: String
    @Published private(set) var layout: WrappedLayout = WrappedText.layout([])
    @Published private(set) var caret: CaretPosition = CaretPosition(line: 0, col: 0)

    // Presentation state (visual only)
    @Published var screen: Screen = .home
    @Published var isDark = false
    @Published var keyboardRequested = false
    @Published private(set) var keyboardHeight: CGFloat?
    @Published private(set) var carriageCol: CGFloat = 0
    @Published private(set) var feedLine: CGFloat = 0
    @Published private(set) var headLift: CGFloat = 0
    @Published private(set) var dotHit = false
    @Published var message: String?

    var reduceMotion = false
    var hapticsEnabled = true

    private let repository: PageRepository
    private let haptics = HapticEngine()
    private var items: [Character] = []
    private var saveTask: Task<Void, Never>?
    private var observers: [NSObjectProtocol] = []

    init(repository: PageRepository = PageRepository(directory: PageRepository.defaultDirectory())) {
        self.repository = repository
        let latest = repository.list().first
        let initial = latest ?? ReferencePage()
        page = initial
        text = initial.text
        apply(text: initial.text, caretIndex: initial.text.count, animated: false)
        let nc = NotificationCenter.default
        observers.append(nc.addObserver(forName: UIResponder.keyboardWillChangeFrameNotification, object: nil, queue: .main) { [weak self] n in
            let frame = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect) ?? .zero
            let duration = (n.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.35
            MainActor.assumeIsolated {
                guard let self else { return }
                let visible = frame.minY < UIScreen.main.bounds.height - 1
                withAnimation(self.reduceMotion ? nil : .timingCurve(0.3, 0, 0.2, 1, duration: duration)) {
                    self.keyboardHeight = visible ? frame.height : nil
                }
            }
        })
    }

    var hasContent: Bool { !text.isEmpty }
    var graphemeCount: Int { items.count }
    var counterText: String { "\(items.count.formatted()) / \(WrappedText.characterLimit.formatted())" }

    // MARK: Text input (called by the UITextView bridge)

    /// `caretIndex` is a Character offset. `inserted` is true when the edit added printable graphemes.
    func textDidChange(_ newText: String, caretIndex: Int) {
        let oldCount = items.count
        apply(text: newText, caretIndex: caretIndex, animated: true)
        let added = items.count > oldCount
        if added, let last = items.last, last != " ", last != "\n" { strike() }
        if added, hapticsEnabled { haptics.isEnabled = true; haptics.play(.key) }
        scheduleSave()
    }

    func caretDidMove(to caretIndex: Int) {
        apply(text: text, caretIndex: caretIndex, animated: true)
    }

    private func apply(text newText: String, caretIndex: Int, animated: Bool) {
        text = newText
        items = Array(newText)
        layout = WrappedText.layout(items)
        let pos = WrappedText.caretPosition(items: items, layout: layout, index: caretIndex)
        let lineChanged = pos.line != caret.line
        caret = pos
        let anim: Animation? = !animated || reduceMotion ? nil
            : lineChanged ? .timingCurve(0.2, 0.8, 0.3, 1, duration: 0.26)     // carriage return (duration estimated)
            : .timingCurve(0.2, 0.8, 0.3, 1, duration: 0.09)                    // per-key step (measured ~0.09 s)
        withAnimation(anim) { carriageCol = CGFloat(pos.col) }
        withAnimation(!animated || reduceMotion ? nil : .easeInOut(duration: 0.2)) { feedLine = CGFloat(pos.line) }
        page.text = newText
        page.modifiedAt = Date()
    }

    /// Print-head hop: rises toward the text line, prints at the apex, returns (~0.12 s, measured at 30 fps).
    private func strike() {
        guard !reduceMotion else { return }
        withAnimation(.timingCurve(0.3, 0.7, 0.4, 1, duration: 0.04)) { headLift = 1 }
        dotHit = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.07) { [weak self] in
            withAnimation(.timingCurve(0.3, 0.7, 0.4, 1, duration: 0.05)) { self?.headLift = 0 }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.22) { [weak self] in self?.dotHit = false }
    }

    // MARK: Navigation / pages

    func openNewPage() {
        saveNow()
        page = ReferencePage()
        apply(text: "", caretIndex: 0, animated: false)
        open()
    }

    func continueLastPage() {
        if let latest = repository.list().first {
            page = latest
            apply(text: latest.text, caretIndex: latest.text.count, animated: false)
        }
        open()
    }

    private func open() {
        withAnimation(.easeOut(duration: 0.25)) { screen = .editor }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.42) { [weak self] in self?.keyboardRequested = true }   // keyboard rises ~0.4 s after opening
    }

    func goHome() {
        saveNow()
        keyboardRequested = false
        withAnimation(.easeOut(duration: 0.25)) { screen = .home }
    }

    func toggleLamp() { withAnimation(.linear(duration: 0.28)) { isDark.toggle() } }   // light<->dark ~0.25-0.3 s (measured)

    var hasSavedPages: Bool { !repository.list().isEmpty }

    // MARK: Persistence

    private func scheduleSave() {
        saveTask?.cancel()
        saveTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 600_000_000)
            guard !Task.isCancelled else { return }
            self?.saveNow()
        }
    }

    func saveNow() {
        saveTask?.cancel()
        guard !page.isEmpty else { return }       // never write blank pages
        do { try repository.save(page) } catch { message = "Could not save: \(error.localizedDescription)" }
    }

    // MARK: Export

    func exportItems(stockIsDark: Bool) -> [Any] {
        var out: [Any] = [text]
        let renderer = ImageRenderer(content: ReferenceSheetView(text: text, seed: page.seed, dark: false))
        renderer.scale = 3
        if let img = renderer.uiImage { out.append(img) }
        return out
    }
}

/// Simple full-sheet rendering for PNG export (light paper, no light cone).
struct ReferenceSheetView: View {
    let text: String
    let seed: UInt32
    let dark: Bool

    var body: some View {
        let width: CGFloat = 393 * 1.5
        let m = ReferenceMetrics(size: CGSize(width: width, height: 800), safeTop: 0, keyboardHeight: nil, isHome: false)
        let items = Array(text)
        let layout = WrappedText.layout(items)
        let height = max(CGFloat(layout.lineCount + 6) * m.lineHeight, 400)
        Canvas { ctx, size in
            ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(ReferencePalette.paperLight))
            ReferenceGlyphs.draw(&ctx, items: items, layout: layout, metrics: m, seed: seed, dark: false, topOffset: m.lineHeight * 3)
        }
        .frame(width: width, height: height)
    }
}
