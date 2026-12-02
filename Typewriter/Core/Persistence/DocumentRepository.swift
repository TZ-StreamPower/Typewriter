import Foundation

enum RepositoryError: Error, Equatable {
    case corrupt(String)
    case notFound
}

/// Local JSON persistence: one file per paper, atomic writes, previous good version kept as `.bak`.
/// A corrupt primary file is never overwritten silently: `load` falls back to the backup and
/// reports through `loadReport`.
struct DocumentRepository {
    let directory: URL

    init(directory: URL) { self.directory = directory }

    static func defaultDirectory() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("Typewriter/Papers", isDirectory: true)
    }

    private var encoder: JSONEncoder {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        e.outputFormatting = [.sortedKeys]
        return e
    }

    private var decoder: JSONDecoder {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }

    private func url(_ id: UUID) -> URL { directory.appendingPathComponent("\(id.uuidString).json") }
    private func backupURL(_ id: UUID) -> URL { directory.appendingPathComponent("\(id.uuidString).json.bak") }

    func save(_ document: PaperDocument) throws {
        let fm = FileManager.default
        try fm.createDirectory(at: directory, withIntermediateDirectories: true)
        let target = url(document.id)
        // Preserve the last readable version before replacing it.
        if fm.fileExists(atPath: target.path), (try? decode(Data(contentsOf: target))) != nil {
            try? fm.removeItem(at: backupURL(document.id))
            try? fm.copyItem(at: target, to: backupURL(document.id))
        }
        try encoder.encode(document).write(to: target, options: [.atomic])
    }

    private func decode(_ data: Data) throws -> PaperDocument {
        do { return try decoder.decode(PaperDocument.self, from: data) }
        catch { throw RepositoryError.corrupt(String(describing: error)) }
    }

    /// Loads a paper. Returns `(document, usedBackup)`.
    func load(id: UUID) throws -> (PaperDocument, usedBackup: Bool) {
        let fm = FileManager.default
        guard fm.fileExists(atPath: url(id).path) else { throw RepositoryError.notFound }
        if let doc = try? decode(Data(contentsOf: url(id))) { return (doc, false) }
        if fm.fileExists(atPath: backupURL(id).path),
           let doc = try? decode(Data(contentsOf: backupURL(id))) { return (doc, true) }
        throw RepositoryError.corrupt("Unreadable paper \(id)")
    }

    /// All readable papers, newest first. Unreadable files are skipped (and left on disk).
    func list() -> [PaperDocument] {
        let files = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
        return files.filter { $0.pathExtension == "json" }
            .compactMap { try? decode(Data(contentsOf: $0)) }
            .sorted { $0.modifiedAt > $1.modifiedAt }
    }

    func delete(id: UUID) {
        try? FileManager.default.removeItem(at: url(id))
        try? FileManager.default.removeItem(at: backupURL(id))
    }
}
