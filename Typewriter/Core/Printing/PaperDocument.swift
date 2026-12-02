import Foundation

/// One character struck onto the paper. Overstrikes are kept as separate strikes.
struct Strike: Codable, Equatable {
    var col: Int
    var text: String   // exactly one grapheme cluster
    var width: Int     // cells occupied
}

/// Pure document model: what is printed on the sheet and where the carriage is.
/// It knows nothing about animation, sound or SwiftUI.
struct PaperDocument: Codable, Equatable, Identifiable {
    static let schemaVersion = 1

    var schema: Int = PaperDocument.schemaVersion
    var id: UUID = UUID()
    var createdAt: Date = Date()
    var modifiedAt: Date = Date()
    /// Seeds ink imperfection so the page renders identically every time.
    var seed: UInt32 = UInt32.random(in: 1...UInt32.max)
    var page: PageSetup = .standard
    var lines: [[Strike]] = [[]]
    var row: Int = 0
    var col: Int = 4

    init(page: PageSetup = .standard, seed: UInt32? = nil, now: Date = Date()) {
        let p = page.validated()
        self.page = p
        self.col = p.leftMargin
        self.createdAt = now
        self.modifiedAt = now
        if let seed { self.seed = seed }
    }

    var isEmpty: Bool { lines.allSatisfy { $0.isEmpty } }
    var strikeCount: Int { lines.reduce(0) { $0 + $1.count } }

    // MARK: Mutations (each returns whether the document changed)

    @discardableResult
    mutating func strike(_ text: String, width: Int) -> Bool {
        guard col + width <= page.rightLimit else { return false }
        ensureRow()
        lines[row].append(Strike(col: col, text: text, width: width))
        col += width
        touch()
        return true
    }

    /// Advance the carriage one cell without printing.
    @discardableResult
    mutating func space() -> Bool {
        guard col < page.rightLimit else { return false }
        col += 1
        touch()
        return true
    }

    /// Move the carriage back one cell, lifting any ink struck in that cell (correction).
    @discardableResult
    mutating func backspace() -> Bool {
        guard col > page.leftMargin else { return false }
        ensureRow()
        let target = col - 1
        var newCol = target
        for s in lines[row] where s.col <= target && target < s.col + s.width {
            newCol = min(newCol, s.col)       // a wide glyph rewinds to its first cell
        }
        lines[row].removeAll { $0.col <= target && target < $0.col + $0.width }
        col = newCol
        touch()
        return true
    }

    @discardableResult
    mutating func moveCarriage(by delta: Int) -> Bool {
        let new = min(max(col + delta, page.leftMargin), page.rightLimit)
        guard new != col else { return false }
        col = new
        return true
    }

    /// Carriage return + line feed.
    mutating func carriageReturn() {
        row += 1
        col = page.leftMargin
        ensureRow()
        touch()
    }

    /// Change margins/columns. Existing strikes are kept; the carriage is clamped into range.
    mutating func apply(page newPage: PageSetup) {
        page = newPage.validated()
        col = min(max(col, page.leftMargin), page.rightLimit)
        touch()
    }

    private mutating func ensureRow() {
        while lines.count <= row { lines.append([]) }
    }

    private mutating func touch(_ now: Date = Date()) { modifiedAt = now }

    // MARK: Text projection

    /// Plain-text rendering. Left margin is dropped, trailing spaces trimmed, overstrikes resolved
    /// to the last strike. Wide characters occupy two columns, as on the page.
    func plainText() -> String {
        var out: [String] = []
        for line in lines {
            var cells: [String?] = []     // nil = blank cell, "" = continuation of a wide glyph
            for s in line {
                let c = s.col - page.leftMargin
                guard c >= 0 else { continue }
                while cells.count < c + s.width { cells.append(nil) }
                cells[c] = s.text
                if s.width > 1 { for k in 1..<s.width { cells[c + k] = "" } }
            }
            var str = cells.map { $0 ?? " " }.joined()
            while str.last == " " { str.removeLast() }
            out.append(str)
        }
        while out.last == "" { out.removeLast() }
        return out.joined(separator: "\n")
    }
}
