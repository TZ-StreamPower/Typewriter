import SwiftUI

/// Where the user is writing: the Western typewriter, or (future) Chinese movable type printing.
enum WritingMode: String, CaseIterable, Identifiable {
    /// Reference-fidelity reconstruction (default on branch dev-reference-fidelity).
    case referenceWriter
    /// Baseline v0.1.0-alpha prototype, kept for comparison only.
    case mechanicalTypewriter
    case chineseMovableType
    var id: String { rawValue }
    var title: String {
        switch self {
        case .referenceWriter: "Reference writer"
        case .mechanicalTypewriter: "Classic mechanical (baseline)"
        case .chineseMovableType: "Movable Type (preview)"
        }
    }
}

/// User preferences, persisted in UserDefaults.
@MainActor
final class AppSettings: ObservableObject {
    private let defaults: UserDefaults

    @Published var soundEnabled: Bool { didSet { defaults.set(soundEnabled, forKey: "soundEnabled") } }
    @Published var hapticsEnabled: Bool { didSet { defaults.set(hapticsEnabled, forKey: "hapticsEnabled") } }
    @Published var volume: Double { didSet { defaults.set(volume, forKey: "volume") } }
    @Published var stock: PaperStock { didSet { defaults.set(stock.rawValue, forKey: "paperStock") } }
    @Published var mode: WritingMode { didSet { defaults.set(mode.rawValue, forKey: "writingMode") } }
    /// Template for new papers (and applied to the current one when changed in Settings).
    @Published var page: PageSetup { didSet { if let d = try? JSONEncoder().encode(page) { defaults.set(d, forKey: "pageSetup") } } }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        soundEnabled = defaults.object(forKey: "soundEnabled") as? Bool ?? true
        hapticsEnabled = defaults.object(forKey: "hapticsEnabled") as? Bool ?? true
        volume = defaults.object(forKey: "volume") as? Double ?? 0.8
        stock = PaperStock(rawValue: defaults.string(forKey: "paperStock") ?? "") ?? .blush
        mode = WritingMode(rawValue: defaults.string(forKey: "writingMode") ?? "") ?? .referenceWriter
        if let d = defaults.data(forKey: "pageSetup"), let p = try? JSONDecoder().decode(PageSetup.self, from: d) {
            page = p.validated()
        } else {
            page = .standard
        }
    }
}
