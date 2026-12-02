import Foundation

// Phase 2 architecture foundation. Nothing here is wired to a finished UI yet.
// Four independent concerns, deliberately kept apart (see docs/ARCHITECTURE.md):
//   1. Input method      -> phonetic text in, candidate characters out
//   2. Script conversion -> Simplified <-> Traditional (NOT one-to-one)
//   3. Typography/layout -> where blocks sit (horizontal now, vertical later)
//   4. Printing mechanics -> the physical pick / assemble / ink / press sequence

enum ChineseScript: String, Codable, CaseIterable { case simplified, traditional }

enum PhoneticSystem: String, Codable, CaseIterable {
    case pinyin, zhuyin, jyutping
    case cangjie   // future
}

struct CandidateCharacter: Equatable, Hashable {
    var character: String
    var reading: String
    var script: ChineseScript?   // nil = identical in both scripts
}

/// 1. Phonetic input. A system-IME-backed implementation is preferred; a custom one is a fallback
/// (limitations are recorded in docs/ARCHITECTURE.md).
protocol PhoneticInputMethod {
    var system: PhoneticSystem { get }
    func candidates(for composition: String) -> [CandidateCharacter]
}

/// 2. Script conversion. One source character may map to several targets (e.g. 发 -> 發 / 髮), so
/// the result is a list, and callers must resolve ambiguity from context or user choice.
protocol ScriptConverter {
    func convert(_ character: String, to script: ChineseScript) -> [String]
}

enum TextDirection: String, Codable { case horizontal, verticalRightToLeft }

/// 3. Layout of assembled type in the printing frame.
protocol TypeFrameLayout {
    var direction: TextDirection { get }
    /// Grid position (column, row) of the n-th block in a frame of `columns` x `rows`.
    func position(ofBlock index: Int, columns: Int, rows: Int) -> (column: Int, row: Int)?
}

struct HorizontalFrameLayout: TypeFrameLayout {
    let direction = TextDirection.horizontal
    func position(ofBlock index: Int, columns: Int, rows: Int) -> (column: Int, row: Int)? {
        guard columns > 0, rows > 0, index >= 0, index < columns * rows else { return nil }
        return (index % columns, index / columns)
    }
}

struct VerticalFrameLayout: TypeFrameLayout {
    let direction = TextDirection.verticalRightToLeft
    func position(ofBlock index: Int, columns: Int, rows: Int) -> (column: Int, row: Int)? {
        guard columns > 0, rows > 0, index >= 0, index < columns * rows else { return nil }
        return (columns - 1 - index / rows, index % rows)   // fill top-to-bottom, columns right-to-left
    }
}

/// A single physical type block.
struct MovableTypeBlock: Identifiable, Equatable {
    let id = UUID()
    var character: String
}

/// 4. The press sequence. Pure state machine so it can be tested without any UI.
enum PressStage: Equatable {
    case composing, selecting, assembling, inking, pressing, revealed
}

struct PrintingSession: Equatable {
    private(set) var stage: PressStage = .composing
    private(set) var frame: [MovableTypeBlock] = []

    mutating func place(_ block: MovableTypeBlock) -> Bool {
        guard stage == .composing || stage == .selecting || stage == .assembling else { return false }
        frame.append(block); stage = .assembling
        return true
    }

    mutating func removeLast() -> Bool {
        guard stage == .assembling, !frame.isEmpty else { return false }
        frame.removeLast()
        if frame.isEmpty { stage = .composing }
        return true
    }

    mutating func applyInk() -> Bool {
        guard stage == .assembling, !frame.isEmpty else { return false }
        stage = .inking; return true
    }

    mutating func pressPaper() -> Bool {
        guard stage == .inking else { return false }
        stage = .pressing; return true
    }

    mutating func reveal() -> Bool {
        guard stage == .pressing else { return false }
        stage = .revealed; return true
    }
}
