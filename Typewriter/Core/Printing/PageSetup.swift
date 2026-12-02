import Foundation

/// What the machine does when the carriage reaches the right margin stop.
enum MarginBehavior: String, Codable, CaseIterable, Identifiable {
    /// Authentic: keys jam against the margin stop until Return is pressed.
    case lock
    /// Forgiving: the carriage returns automatically and printing continues on the next line.
    case autoReturn

    var id: String { rawValue }
}

/// Physical page geometry measured in character cells (monospaced pitch).
struct PageSetup: Codable, Equatable {
    var columns: Int = 46
    var leftMargin: Int = 4
    var rightMargin: Int = 4
    /// The bell rings when the carriage passes `rightLimit - bellWarning`.
    var bellWarning: Int = 7
    var marginBehavior: MarginBehavior = .autoReturn

    static let standard = PageSetup()
    static let minColumns = 24
    static let maxColumns = 80

    /// First column that can NOT be printed in (exclusive right margin stop).
    var rightLimit: Int { columns - rightMargin }
    var bellColumn: Int { max(leftMargin, rightLimit - bellWarning) }
    var writableColumns: Int { rightLimit - leftMargin }

    /// Returns a copy with every value forced into a physically sensible range.
    func validated() -> PageSetup {
        var p = self
        p.columns = min(max(p.columns, Self.minColumns), Self.maxColumns)
        p.leftMargin = min(max(p.leftMargin, 0), p.columns / 3)
        p.rightMargin = min(max(p.rightMargin, 0), p.columns / 3)
        p.bellWarning = min(max(p.bellWarning, 0), max(0, p.columns - p.leftMargin - p.rightMargin - 1))
        return p
    }
}
