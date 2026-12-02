import XCTest
@testable import Typewriter

// NOTE: written on Windows; NOT yet compiled or run. See docs/TEST_REPORT.md.
// The same scenarios are executed against the JavaScript mirror in preview/test.

final class EngineTests: XCTestCase {
    private func engine(_ page: PageSetup = .standard) -> TypewriterEngine {
        TypewriterEngine(document: PaperDocument(page: page, seed: 1))
    }

    func testTypingAdvancesCarriageAndPrints() {
        var e = engine()
        _ = e.process(.character("a")); _ = e.process(.character("b"))
        XCTAssertEqual(e.document.plainText(), "ab")
        XCTAssertEqual(e.document.col, e.document.page.leftMargin + 2)
    }

    func testSpaceAdvancesWithoutInk() {
        var e = engine()
        _ = e.process(.character("a")); _ = e.process(.space); _ = e.process(.character("b"))
        XCTAssertEqual(e.document.plainText(), "a b")
        XCTAssertEqual(e.document.strikeCount, 2)
    }

    func testReturnAdvancesLineAndResetsCarriage() {
        var e = engine()
        _ = e.process(.character("a")); _ = e.process(.carriageReturn); _ = e.process(.character("b"))
        XCTAssertEqual(e.document.plainText(), "a\nb")
        XCTAssertEqual(e.document.row, 1)
    }

    func testBackspaceLiftsInkAndStopsAtLeftMargin() {
        var e = engine()
        _ = e.process(.character("a")); _ = e.process(.backspace)
        XCTAssertEqual(e.document.plainText(), "")
        let events = e.process(.backspace)
        XCTAssertTrue(events.contains { $0.event == .blocked })
    }

    func testAutoReturnWrapsAtRightMargin() {
        var page = PageSetup.standard; page.columns = 30; page.leftMargin = 2; page.rightMargin = 2
        var e = engine(page)
        for _ in 0..<26 { _ = e.process(.character("x")) }   // exactly fills 26 writable columns
        XCTAssertEqual(e.document.row, 0)
        _ = e.process(.character("y"))
        XCTAssertEqual(e.document.row, 1)
        XCTAssertTrue(e.document.plainText().hasSuffix("\ny"))
    }

    func testLockModeJamsAtRightMargin() {
        var page = PageSetup.standard; page.columns = 30; page.leftMargin = 2; page.rightMargin = 2
        page.marginBehavior = .lock
        var e = engine(page)
        for _ in 0..<26 { _ = e.process(.character("x")) }
        let events = e.process(.character("y"))
        XCTAssertTrue(events.contains { $0.event == .blocked })
        XCTAssertEqual(e.document.row, 0)
        XCTAssertEqual(e.document.strikeCount, 26)
    }

    func testBellRingsExactlyOnceWhenCrossingBellColumn() {
        var e = engine()
        var bells = 0
        for _ in 0..<36 {   // default bell column is 35: carriage starts at 4, so the 31st strike reaches it
            bells += e.process(.character("x")).filter { $0.event == .bellRung }.count
        }
        XCTAssertEqual(bells, 1)
    }

    func testEventsAreSortedAndKeyDownPrecedesStrikeAndKeyUp() {
        var e = engine()
        let ev = e.process(.character("q"))
        XCTAssertEqual(ev.map { $0.at }, ev.map { $0.at }.sorted())
        let kinds = ev.map { $0.event }
        let down = kinds.firstIndex(of: .keyDown("Q"))!
        let strike = kinds.firstIndex { if case .typebarStrike = $0 { return true } else { return false } }!
        let up = kinds.firstIndex(of: .keyUp("Q"))!
        XCTAssertLessThan(down, strike); XCTAssertLessThan(strike, up)
    }

    func testSoundAndHapticShareTheStrikeTimestamp() {
        var e = engine()
        let ev = e.process(.character("a"))
        let sound = ev.first { if case .sound(.key) = $0.event { return true } else { return false } }!
        let haptic = ev.first { $0.event == .haptic(.key) }!
        let strike = ev.first { if case .typebarStrike = $0.event { return true } else { return false } }!
        XCTAssertEqual(sound.at, haptic.at); XCTAssertEqual(sound.at, strike.at)
    }

    func testKeySoundVariantNeverRepeatsConsecutively() {
        var e = engine()
        var last = -1
        for _ in 0..<200 {
            for s in e.process(.character("a")) {
                if case .sound(.key(let v)) = s.event { XCTAssertNotEqual(v, last); last = v }
            }
            if e.document.col >= e.document.page.rightLimit - 1 { _ = e.process(.carriageReturn) }
        }
    }

    func testControlCharactersAreIgnored() {
        var e = engine()
        XCTAssertTrue(e.process(.character("\u{1B}")).isEmpty)
        XCTAssertTrue(e.document.isEmpty)
    }
}
