import XCTest
@testable import Typewriter

// NOTE: written on Windows; NOT yet compiled or run. The wrap scenarios mirror preview/reference/model.test.js
// (which does run under Node and verifies the algorithm design).

final class WrappedTextTests: XCTestCase {
    private func lines(_ s: String) -> [String] {
        let items = Array(s), l = WrappedText.layout(items)
        var out = [String](repeating: "", count: l.lineCount)
        for (i, g) in items.enumerated() where g != "\n" { out[l.cells[i].line].append(g) }
        return out.map { $0.replacingOccurrences(of: " +$", with: "", options: .regularExpression) }
    }

    func testWrapsLikeTheReferenceFootage() {
        XCTAssertEqual(lines("This App is so cool! Write and save notes in best possible ways!"),
                       ["This App is so cool!", "Write and save notes", "in best possible", "ways!"])
    }

    func testTrailingSpacesHang() {
        let l = WrappedText.layout(Array(String(repeating: "x", count: 21) + "   "))
        XCTAssertEqual(l.lineCount, 1); XCTAssertEqual(l.caret.col, 24)
    }

    func testOverLongWordBreaksHard() {
        let l = WrappedText.layout(Array(String(repeating: "a", count: 50)))
        XCTAssertEqual(l.lineCount, 3)
    }

    func testNewlineMovesCaret() {
        let l = WrappedText.layout(Array("ab\ncd\n"))
        XCTAssertEqual(l.lineCount, 3); XCTAssertEqual(l.caret, CaretPosition(line: 2, col: 0))
    }

    func testGraphemeClustersAndWideGlyphs() {
        XCTAssertEqual(Array("👨‍👩‍👧").count, 1); XCTAssertEqual(Array("e\u{301}").count, 1)
        XCTAssertEqual(WrappedText.layout(Array(String(repeating: "汉", count: 11))).lineCount, 2)
        XCTAssertEqual(WrappedText.clamped(String(repeating: "👨‍👩‍👧", count: 3005)).count, WrappedText.characterLimit)
    }

    func testCaretPositionInsideText() {
        let items = Array("hello world foo bar baz qux")
        let l = WrappedText.layout(items)
        XCTAssertEqual(WrappedText.caretPosition(items: items, layout: l, index: 0), CaretPosition(line: 0, col: 0))
        XCTAssertEqual(WrappedText.caretPosition(items: items, layout: l, index: items.count), l.caret)
    }

    func testInkProfileDeterministicAndBounded() {
        let a = InkProfile.sample(seed: 5, word: 2, index: 9)
        XCTAssertEqual(a, InkProfile.sample(seed: 5, word: 2, index: 9))
        let ds = (0..<200).map { InkProfile.sample(seed: 5, word: $0, index: $0).density }
        XCTAssertTrue(ds.allSatisfy { $0 >= 0.36 && $0 <= 0.97 })
        XCTAssertGreaterThan(ds.max()! - ds.min()!, 0.3)
    }
}

final class PageRepositoryTests: XCTestCase {
    private var dir: URL!
    override func setUp() { dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: dir) }

    func testRoundTripAndUnicode() throws {
        let repo = PageRepository(directory: dir)
        var p = ReferencePage(); p.text = "héllo 世界\n👨‍👩‍👧 done"
        try repo.save(p)
        let loaded = try XCTUnwrap(repo.load(id: p.id))
        XCTAssertEqual(loaded.page.text, p.text); XCTAssertFalse(loaded.usedBackup)
    }

    func testCorruptPrimaryFallsBackToBackupAndStaysUntouched() throws {
        let repo = PageRepository(directory: dir)
        var p = ReferencePage(); p.text = "first"; try repo.save(p)
        p.text = "second"; try repo.save(p)
        let primary = dir.appendingPathComponent("\(p.id.uuidString).json")
        try Data("garbage".utf8).write(to: primary)
        let loaded = try XCTUnwrap(repo.load(id: p.id))
        XCTAssertTrue(loaded.usedBackup); XCTAssertEqual(loaded.page.text, "first")
        XCTAssertEqual(try Data(contentsOf: primary), Data("garbage".utf8))
    }

    func testListNewestFirstSkippingCorrupt() throws {
        let repo = PageRepository(directory: dir)
        var a = ReferencePage(); a.text = "a"; a.modifiedAt = Date(timeIntervalSince1970: 1000)
        var b = ReferencePage(); b.text = "b"; b.modifiedAt = Date(timeIntervalSince1970: 2000)
        try repo.save(a); try repo.save(b)
        try Data("junk".utf8).write(to: dir.appendingPathComponent("\(UUID().uuidString).json"))
        XCTAssertEqual(repo.list().map(\.text), ["b", "a"])
    }
}

final class ReferenceMetricsTests: XCTestCase {
    func testMeasuredProportionsAtReferenceSize() {
        // 393 x 852 with a 291 pt keyboard: paper top ≈ 179, rail ≈ 392, toolbar centre ≈ 528 (measured from the footage).
        let m = ReferenceMetrics(size: CGSize(width: 393, height: 852), safeTop: 59, keyboardHeight: 291, isHome: false)
        XCTAssertEqual(m.railY, 392, accuracy: 3)
        XCTAssertEqual(m.paperTop, 179, accuracy: 3)
        XCTAssertEqual(m.toolbarTop + m.toolbarHeight / 2, 529, accuracy: 3)
        XCTAssertEqual(m.cellWidth * 21, 219.45, accuracy: 0.1)
    }

    func testHomeAndHiddenKeyboardUseFullScreenPaper() {
        let m = ReferenceMetrics(size: CGSize(width: 393, height: 852), safeTop: 59, keyboardHeight: nil, isHome: true)
        XCTAssertEqual(m.paperTop, 0); XCTAssertEqual(m.railY, 852 * 0.62, accuracy: 0.5)
    }
}
