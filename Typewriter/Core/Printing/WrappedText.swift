import Foundation

/// Position of one grapheme on the sheet. Mirrors `preview/reference/model.js` (tested there).
struct WrappedCell: Equatable {
    var line: Int
    var col: Int
    var width: Int   // 0 for newline
}

struct CaretPosition: Equatable {
    var line: Int
    var col: Int
}

struct WrappedLayout: Equatable {
    var cells: [WrappedCell]
    var lineCount: Int
    var caret: CaretPosition   // position after the last grapheme
}

/// Reference-fidelity text layout, measured from the reference footage:
/// ~21 columns, word-level soft wrap, hanging trailing spaces, hard newlines.
enum WrappedText {
    static let maxColumns = 21
    static let characterLimit = 3000

    static func layout(_ items: [Character], maxColumns: Int = WrappedText.maxColumns) -> WrappedLayout {
        var cells = [WrappedCell](repeating: WrappedCell(line: 0, col: 0, width: 0), count: items.count)
        var line = 0, col = 0, wordStart = -1, lineStart = 0
        for i in 0..<items.count {
            let g = items[i]
            if g == "\n" || g == "\r\n" || g == "\r" {
                cells[i] = WrappedCell(line: line, col: col, width: 0)
                line += 1; col = 0; wordStart = -1; lineStart = i + 1
                continue
            }
            if g == " " || g == "\t" {                       // spaces hang; never wrap
                cells[i] = WrappedCell(line: line, col: col, width: 1)
                col += 1; wordStart = -1
                continue
            }
            let w = GlyphMetrics.cellWidth(of: String(g))
            if wordStart < 0 { wordStart = i }
            if col + w > maxColumns {
                if wordStart > lineStart {                   // move the whole word down
                    line += 1; col = 0; lineStart = wordStart
                    for k in wordStart..<i {
                        let kw = GlyphMetrics.cellWidth(of: String(items[k]))
                        cells[k] = WrappedCell(line: line, col: col, width: kw)
                        col += kw
                    }
                } else {                                      // over-long word: hard break
                    line += 1; col = 0; lineStart = i; wordStart = i
                }
            }
            cells[i] = WrappedCell(line: line, col: col, width: w)
            col += w
        }
        return WrappedLayout(cells: cells, lineCount: line + 1, caret: CaretPosition(line: line, col: col))
    }

    /// Caret cell for an insertion point `index` (Character offset). End of text uses the layout caret.
    static func caretPosition(items: [Character], layout: WrappedLayout, index: Int) -> CaretPosition {
        let i = min(max(index, 0), items.count)
        if i >= items.count { return layout.caret }
        let c = layout.cells[i]
        return CaretPosition(line: c.line, col: c.col)
    }

    /// Truncate to the 3,000 grapheme limit without splitting a cluster (Swift `Character` is a cluster).
    static func clamped(_ text: String, limit: Int = WrappedText.characterLimit) -> String {
        text.count <= limit ? text : String(text.prefix(limit))
    }
}

/// Imperfect ink for one printed glyph. Whole words vary in darkness (observed); individual
/// glyphs jitter slightly. Deterministic in (seed, word, index).
struct InkProfile: Equatable {
    var density: Double   // 0.36...0.97
    var dx: Double        // points at u = 1
    var dy: Double
    var rotation: Double  // degrees

    private static func noise(_ n: UInt64) -> Double {
        var r = SplitMix64(seed: n); return r.unit()
    }

    static func sample(seed: UInt32, word: Int, index: Int) -> InkProfile {
        let s = UInt64(seed)
        let w = noise(s &* 977 &+ UInt64(word) &* 131 &+ 7)
        let g = noise(s &* 1013 &+ UInt64(index) &* 17 &+ 3)
        let density = max(0.36, min(0.97, 0.95 - 0.55 * w * w * w + (g - 0.5) * 0.12))
        return InkProfile(density: density,
                          dx: (noise(UInt64(index) &* 31 &+ s) - 0.5) * 0.9,
                          dy: (g - 0.5) * 1.6,
                          rotation: (noise(UInt64(index) &* 53 &+ s) - 0.5) * 2.2)
    }
}
