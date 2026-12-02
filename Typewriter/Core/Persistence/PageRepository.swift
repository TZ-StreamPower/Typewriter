import Foundation

/// A page in reference-fidelity mode: just text (no column model). Separate from `PaperDocument`
/// so the baseline typewriter's data is untouched.
struct ReferencePage: Codable, Equatable, Identifiable {
    var id = UUID()
    var createdAt = Date()
    var modifiedAt = Date()
    var seed: UInt32 = UInt32.random(in: 1...UInt32.max)
    var text = ""

    var isEmpty: Bool { text.isEmpty }
}

/// Atomic JSON persistence with previous-version backup, same guarantees as `DocumentRepository`.
struct PageRepository {
    let directory: URL

    static func defaultDirectory() -> URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Typewriter/Pages", isDirectory: true)
    }

    private func url(_ id: UUID) -> URL { directory.appendingPathComponent("\(id.uuidString).json") }
    private func backup(_ id: UUID) -> URL { directory.appendingPathComponent("\(id.uuidString).json.bak") }

    private var encoder: JSONEncoder { let e = JSONEncoder(); e.dateEncodingStrategy = .iso8601; e.outputFormatting = [.sortedKeys]; return e }
    private var decoder: JSONDecoder { let d = JSONDecoder(); d.dateDecodingStrategy = .iso8601; return d }

    func save(_ page: ReferencePage) throws {
        let fm = FileManager.default
        try fm.createDirectory(at: directory, withIntermediateDirectories: true)
        let target = url(page.id)
        if fm.fileExists(atPath: target.path), let old = try? Data(contentsOf: target), (try? decoder.decode(ReferencePage.self, from: old)) != nil {
            try? fm.removeItem(at: backup(page.id)); try? fm.copyItem(at: target, to: backup(page.id))
        }
        try encoder.encode(page).write(to: target, options: [.atomic])
    }

    /// Returns the page and whether the backup had to be used. Never overwrites a corrupt primary.
    func load(id: UUID) -> (page: ReferencePage, usedBackup: Bool)? {
        if let d = try? Data(contentsOf: url(id)), let p = try? decoder.decode(ReferencePage.self, from: d) { return (p, false) }
        if let d = try? Data(contentsOf: backup(id)), let p = try? decoder.decode(ReferencePage.self, from: d) { return (p, true) }
        return nil
    }

    /// Newest first; unreadable files are skipped and left on disk.
    func list() -> [ReferencePage] {
        let files = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
        return files.filter { $0.pathExtension == "json" }
            .compactMap { try? decoder.decode(ReferencePage.self, from: Data(contentsOf: $0)) }
            .sorted { $0.modifiedAt > $1.modifiedAt }
    }

    func delete(id: UUID) {
        try? FileManager.default.removeItem(at: url(id)); try? FileManager.default.removeItem(at: backup(id))
    }
}
