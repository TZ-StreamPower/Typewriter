import SwiftUI

@MainActor
final class TypewriterViewModel: ObservableObject {
    @Published private(set) var document: PaperDocument
    @Published var shiftLatched = false
    @Published var errorMessage: String?

    let machine = MachineState()
    let settings: AppSettings
    private let audio = AudioEngine()
    private let haptics = HapticEngine()
    private let repository: DocumentRepository
    private var engine: TypewriterEngine
    private var saveTask: Task<Void, Never>?

    private static let currentIDKey = "currentDocumentID"

    init(settings: AppSettings, repository: DocumentRepository = DocumentRepository(directory: DocumentRepository.defaultDirectory())) {
        self.settings = settings
        self.repository = repository
        var doc = PaperDocument(page: settings.page)
        var startupError: String?
        if let s = UserDefaults.standard.string(forKey: Self.currentIDKey), let id = UUID(uuidString: s) {
            do {
                let (loaded, usedBackup) = try repository.load(id: id)
                doc = loaded
                if usedBackup { startupError = "The latest save was unreadable; restored the previous version." }
            } catch RepositoryError.notFound {
            } catch {
                startupError = "Your last paper could not be read and was left untouched on disk."
            }
        }
        document = doc
        engine = TypewriterEngine(document: doc)
        errorMessage = startupError
        machine.reset(to: doc)
        syncFeedback()
    }

    private func syncFeedback() {
        audio.isEnabled = settings.soundEnabled
        audio.volume = Float(settings.volume)
        haptics.isEnabled = settings.hapticsEnabled
    }

    // MARK: Input

    /// Entry point for on-screen keys, hardware keyboard and pasted text.
    func press(_ input: KeyInput) {
        syncFeedback()
        var input = input
        if case .character(let t) = input, shiftLatched {
            input = .character(t.uppercased()); shiftLatched = false
        }
        dispatch(engine.process(input))
        document = engine.document
        scheduleSave()
    }

    func press(text: String) {
        for (i, input) in KeyInput.sequence(from: text).enumerated() {
            // Stagger pasted text so each strike is audible/visible.
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.07) { [weak self] in self?.press(input) }
        }
    }

    private func dispatch(_ events: [ScheduledEvent]) {
        for e in events {
            if e.at <= 0 { handle(e.event) }
            else { DispatchQueue.main.asyncAfter(deadline: .now() + e.at) { [weak self] in self?.handle(e.event) } }
        }
    }

    private func handle(_ event: MechanicalEvent) {
        switch event {
        case .sound(let cue): audio.play(cue)
        case .haptic(let cue): haptics.play(cue)
        default: machine.apply(event)
        }
    }

    // MARK: Paper management

    /// Save, eject the sheet upward, feed a fresh one from below.
    func replacePaper() {
        saveNow()
        audio.play(.paper); haptics.play(.lever)
        withAnimation(.easeIn(duration: 0.35)) { machine.paperSlide = -1 }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.36) { [weak self] in
            guard let self else { return }
            self.load(PaperDocument(page: self.settings.page))
            self.machine.paperSlide = 1
            self.audio.play(.paper)
            withAnimation(.easeOut(duration: 0.45)) { self.machine.paperSlide = 0 }
        }
    }

    func open(_ doc: PaperDocument) {
        saveNow()
        load(doc)
    }

    private func load(_ doc: PaperDocument) {
        engine.replaceDocument(doc)
        document = doc
        machine.reset(to: doc)
        UserDefaults.standard.set(doc.id.uuidString, forKey: Self.currentIDKey)
        shiftLatched = false
    }

    func applyPageSettings() {
        engine.updatePage(settings.page)
        document = engine.document
        machine.carriageCol = CGFloat(document.col)
        scheduleSave()
    }

    func library() -> [PaperDocument] { repository.list() }
    func deletePaper(_ id: UUID) {
        repository.delete(id: id)
        if id == document.id { load(PaperDocument(page: settings.page)) }
    }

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
        guard !document.isEmpty || FileManager.default.fileExists(atPath: repository.directory.appendingPathComponent("\(document.id.uuidString).json").path) else {
            UserDefaults.standard.set(document.id.uuidString, forKey: Self.currentIDKey)
            return
        }
        do {
            try repository.save(document)
            UserDefaults.standard.set(document.id.uuidString, forKey: Self.currentIDKey)
        } catch {
            errorMessage = "Could not save this paper: \(error.localizedDescription)"
        }
    }
}
