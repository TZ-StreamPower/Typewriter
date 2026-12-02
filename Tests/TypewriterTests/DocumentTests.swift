import XCTest
@testable import Typewriter

// NOTE: written on Windows; NOT yet compiled or run. See docs/TEST_REPORT.md.

final class DocumentTests: XCTestCase {
    func testUnicodeGraphemesAreOneStrike() {
        var d = PaperDocument(seed: 1)
        XCTAssertTrue(d.strike("é", width: GlyphMetrics.cellWidth(of: "é")))        // precomposed
        XCTAssertTrue(d.strike("e\u{301}", width: 1))                               // combining
        XCTAssertTrue(d.strike("👨‍👩‍👧", width: GlyphMetrics.cellWidth(of: "👨‍👩‍👧")))   // ZWJ family
        XCTAssertEqual(d.strikeCount, 3)
    }

    func testWideCharactersTakeTwoCellsAndBackspaceRewindsFully() {
        XCTAssertEqual(GlyphMetrics.cellWidth(of: "汉"), 2)
        var d = PaperDocument(seed: 1)
        let start = d.col
        d.strike("汉", width: 2)
        XCTAssertEqual(d.col, start + 2)
        d.backspace()
        XCTAssertEqual(d.col, start)
        XCTAssertTrue(d.isEmpty)
    }

    func testKeyInputSequenceHandlesPasteAndControls() {
        let seq = KeyInput.sequence(from: "a b\nc\t\u{1B}")
        XCTAssertEqual(seq, [.character("a"), .space, .character("b"), .carriageReturn, .character("c"),
                             .space, .space, .space, .space])
    }

    func testPlainTextDropsMarginAndTrimsTrailingSpace() {
        var e = TypewriterEngine(document: PaperDocument(seed: 1))
        for i in KeyInput.sequence(from: "hi  \nthere") { _ = e.process(i) }
        XCTAssertEqual(e.document.plainText(), "hi\nthere")
    }

    func testPageSetupValidationClamps() {
        var p = PageSetup(); p.columns = 5; p.leftMargin = 99; p.rightMargin = -3
        let v = p.validated()
        XCTAssertEqual(v.columns, PageSetup.minColumns)
        XCTAssertLessThanOrEqual(v.leftMargin, v.columns / 3)
        XCTAssertGreaterThanOrEqual(v.rightMargin, 0)
    }

    func testInkJitterIsDeterministicAndBounded() {
        let a = InkJitter.sample(seed: 9, row: 3, col: 7, text: "k")
        let b = InkJitter.sample(seed: 9, row: 3, col: 7, text: "k")
        XCTAssertEqual(a, b)
        XCTAssertTrue((0.72...0.95).contains(a.density))
        XCTAssertLessThanOrEqual(abs(a.rotation), 1.2)
    }
}

final class PersistenceTests: XCTestCase {
    private var dir: URL!
    override func setUp() { dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: dir) }

    private func sample() -> PaperDocument {
        var e = TypewriterEngine(document: PaperDocument(seed: 5))
        for i in KeyInput.sequence(from: "héllo 世界\nsecond") { _ = e.process(i) }
        return e.document
    }

    func testRoundTrip() throws {
        let repo = DocumentRepository(directory: dir)
        let doc = sample()
        try repo.save(doc)
        let (loaded, usedBackup) = try repo.load(id: doc.id)
        XCTAssertFalse(usedBackup)
        XCTAssertEqual(loaded.plainText(), doc.plainText())
        XCTAssertEqual(loaded.seed, doc.seed)
        XCTAssertEqual(loaded.col, doc.col)
    }

    func testCorruptPrimaryFallsBackToBackupWithoutOverwriting() throws {
        let repo = DocumentRepository(directory: dir)
        var doc = sample()
        try repo.save(doc)
        doc.strike("z", width: 1)
        try repo.save(doc)                                   // creates .bak of the first version
        let primary = dir.appendingPathComponent("\(doc.id.uuidString).json")
        try Data("not json".utf8).write(to: primary)
        let (loaded, usedBackup) = try repo.load(id: doc.id)
        XCTAssertTrue(usedBackup)
        XCTAssertFalse(loaded.plainText().hasSuffix("z"))
        XCTAssertEqual(try Data(contentsOf: primary), Data("not json".utf8))   // untouched
    }

    func testListSkipsCorruptAndSortsNewestFirst() throws {
        let repo = DocumentRepository(directory: dir)
        let old = PaperDocument(seed: 1, now: Date(timeIntervalSince1970: 1000))
        let new = PaperDocument(seed: 2, now: Date(timeIntervalSince1970: 2000))
        try repo.save(old); try repo.save(new)
        try Data("junk".utf8).write(to: dir.appendingPathComponent("\(UUID().uuidString).json"))
        XCTAssertEqual(repo.list().map(\.id), [new.id, old.id])
    }

    func testMissingPaperThrowsNotFound() {
        XCTAssertThrowsError(try DocumentRepository(directory: dir).load(id: UUID())) {
            XCTAssertEqual($0 as? RepositoryError, .notFound)
        }
    }
}

final class MovableTypeTests: XCTestCase {
    func testPressSequenceOrderIsEnforced() {
        var s = PrintingSession()
        XCTAssertFalse(s.applyInk())                         // nothing assembled yet
        XCTAssertTrue(s.place(MovableTypeBlock(character: "活")))
        XCTAssertFalse(s.pressPaper())                       // must ink first
        XCTAssertTrue(s.applyInk()); XCTAssertTrue(s.pressPaper()); XCTAssertTrue(s.reveal())
        XCTAssertEqual(s.stage, .revealed)
    }

    func testVerticalLayoutFillsColumnsRightToLeft() {
        let v = VerticalFrameLayout()
        XCTAssertEqual(v.position(ofBlock: 0, columns: 3, rows: 4)?.column, 2)
        XCTAssertEqual(v.position(ofBlock: 4, columns: 3, rows: 4)?.column, 1)
        XCTAssertNil(v.position(ofBlock: 12, columns: 3, rows: 4))
    }
}
