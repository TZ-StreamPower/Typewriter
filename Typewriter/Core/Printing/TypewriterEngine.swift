import Foundation

/// Turns key input into (a) a document change and (b) one ordered, timestamped mechanical
/// event timeline that visuals, audio and haptics all consume.
struct TypewriterEngine {
    /// Timing constants (seconds). Single source of truth for synchronisation.
    enum Timing {
        static let strike: TimeInterval = 0.010      // typebar reaches the platen
        static let advance: TimeInterval = 0.014     // escapement steps the carriage
        static let bell: TimeInterval = 0.060
        static let keyUp: TimeInterval = 0.085
        static let leverKeyUp: TimeInterval = 0.150
        static let lineFeed: TimeInterval = 0.200
        static func carriageReturnDuration(columns: Int) -> TimeInterval {
            min(0.55, 0.22 + 0.008 * Double(max(columns, 0)))
        }
    }

    private(set) var document: PaperDocument
    private var rng: SplitMix64
    private var lastVariant = -1

    init(document: PaperDocument = PaperDocument()) {
        self.document = document
        self.rng = SplitMix64(seed: UInt64(document.seed) &+ 0xA11CE)
    }

    mutating func replaceDocument(_ doc: PaperDocument) {
        document = doc
        rng = SplitMix64(seed: UInt64(doc.seed) &+ 0xA11CE)
        lastVariant = -1
    }

    mutating func updatePage(_ page: PageSetup) { document.apply(page: page) }

    /// Process one input. Returns events sorted by `at`. Unprintable input yields no events.
    mutating func process(_ input: KeyInput) -> [ScheduledEvent] {
        switch input {
        case .character(let text): return typeCharacter(text, input)
        case .space: return typeSpace(input)
        case .carriageReturn: return returnCarriage(input)
        case .backspace: return backspace(input)
        case .moveLeft: return moveCarriage(-1, input)
        case .moveRight: return moveCarriage(1, input)
        }
    }

    // MARK: - Handlers

    private mutating func typeCharacter(_ text: String, _ input: KeyInput) -> [ScheduledEvent] {
        guard text.count == 1, GlyphMetrics.isPrintable(text) else { return [] }
        let width = GlyphMetrics.cellWidth(of: text)
        var events: [ScheduledEvent] = []
        if document.col + width > document.page.rightLimit {
            if document.page.marginBehavior == .lock { return jam(input) }
            events += returnCarriage(input)       // automatic return, then print
            events += shifted(typeNow(text, width, input), by: Timing.leverKeyUp + 0.02)
            return events.sorted { $0.at < $1.at }
        }
        return typeNow(text, width, input)
    }

    private mutating func typeNow(_ text: String, _ width: Int, _ input: KeyInput) -> [ScheduledEvent] {
        let oldCol = document.col, row = document.row
        guard document.strike(text, width: width) else { return jam(input) }
        let id = input.keyID
        var e: [ScheduledEvent] = [
            .init(at: 0, event: .keyDown(id)),
            .init(at: Timing.strike, event: .sound(.key(variant: nextVariant()))),
            .init(at: Timing.strike, event: .haptic(.key)),
            .init(at: Timing.strike, event: .typebarStrike(row: row, col: oldCol, text: text)),
            .init(at: Timing.advance, event: .carriageMoved(toCol: document.col)),
            .init(at: Timing.keyUp, event: .keyUp(id)),
        ]
        e += bellEvents(oldCol: oldCol, newCol: document.col)
        return e.sorted { $0.at < $1.at }
    }

    private mutating func typeSpace(_ input: KeyInput) -> [ScheduledEvent] {
        if document.col >= document.page.rightLimit {
            return document.page.marginBehavior == .lock ? jam(input) : returnCarriage(input)
        }
        let oldCol = document.col
        document.space()
        var e: [ScheduledEvent] = [
            .init(at: 0, event: .keyDown(input.keyID)),
            .init(at: Timing.strike, event: .sound(.space)),
            .init(at: Timing.strike, event: .haptic(.space)),
            .init(at: Timing.advance, event: .carriageMoved(toCol: document.col)),
            .init(at: Timing.keyUp, event: .keyUp(input.keyID)),
        ]
        e += bellEvents(oldCol: oldCol, newCol: document.col)
        return e.sorted { $0.at < $1.at }
    }

    private mutating func returnCarriage(_ input: KeyInput) -> [ScheduledEvent] {
        let from = document.col
        document.carriageReturn()
        let dur = Timing.carriageReturnDuration(columns: from - document.page.leftMargin)
        let id = KeyInput.carriageReturn.keyID
        return [
            .init(at: 0, event: .keyDown(id)),
            .init(at: 0, event: .sound(.lever)),
            .init(at: 0, event: .haptic(.lever)),
            .init(at: 0.02, event: .lineFeed(toRow: document.row, duration: Timing.lineFeed)),
            .init(at: 0.03, event: .sound(.paper)),
            .init(at: 0.05, event: .carriageReturn(fromCol: from, toCol: document.col, duration: dur)),
            .init(at: 0.05, event: .sound(.slide)),
            .init(at: 0.05 + dur, event: .haptic(.carriageStop)),
            .init(at: Timing.leverKeyUp, event: .keyUp(id)),
        ].sorted { $0.at < $1.at }
    }

    private mutating func backspace(_ input: KeyInput) -> [ScheduledEvent] {
        guard document.backspace() else { return jam(input) }
        let id = input.keyID
        return [
            .init(at: 0, event: .keyDown(id)),
            .init(at: Timing.strike, event: .sound(.tick)),
            .init(at: Timing.strike, event: .haptic(.key)),
            .init(at: Timing.advance, event: .carriageMoved(toCol: document.col)),
            .init(at: Timing.keyUp, event: .keyUp(id)),
        ]
    }

    private mutating func moveCarriage(_ delta: Int, _ input: KeyInput) -> [ScheduledEvent] {
        guard document.moveCarriage(by: delta) else { return jam(input) }
        return [
            .init(at: 0, event: .sound(.tick)),
            .init(at: 0, event: .carriageMoved(toCol: document.col)),
        ]
    }

    private func jam(_ input: KeyInput) -> [ScheduledEvent] {
        let id = input.keyID
        return [
            .init(at: 0, event: .keyDown(id)),
            .init(at: 0.004, event: .blocked),
            .init(at: 0.004, event: .sound(.jam)),
            .init(at: 0.004, event: .haptic(.jam)),
            .init(at: Timing.keyUp, event: .keyUp(id)),
        ]
    }

    // MARK: - Helpers

    private func bellEvents(oldCol: Int, newCol: Int) -> [ScheduledEvent] {
        let b = document.page.bellColumn
        guard oldCol < b, newCol >= b else { return [] }
        return [
            .init(at: Timing.bell, event: .bellRung),
            .init(at: Timing.bell, event: .sound(.bell)),
            .init(at: Timing.bell, event: .haptic(.bell)),
        ]
    }

    /// Pick one of four key-sound variants, never repeating the previous one.
    private mutating func nextVariant() -> Int {
        var v = Int(rng.next() % 4)
        if v == lastVariant { v = (v + 1) % 4 }
        lastVariant = v
        return v
    }

    private func shifted(_ events: [ScheduledEvent], by dt: TimeInterval) -> [ScheduledEvent] {
        events.map { ScheduledEvent(at: $0.at + dt, event: $0.event) }
    }
}
