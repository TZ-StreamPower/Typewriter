import Foundation

/// Physical key identity as seen by the keyboard UI (used only for press animation).
enum KeyInput: Equatable {
    case character(String)   // exactly one grapheme cluster, already shifted
    case space
    case carriageReturn
    case backspace
    case moveLeft
    case moveRight

    /// Stable identifier matching the on-screen keycap.
    var keyID: String {
        switch self {
        case .character(let t): return t.uppercased()
        case .space: return "space"
        case .carriageReturn: return "return"
        case .backspace: return "back"
        case .moveLeft: return "left"
        case .moveRight: return "right"
        }
    }

    /// Split typed/pasted text into machine inputs. Newlines become Return, tabs become spaces,
    /// DEL/BS become backspace; other control characters are dropped.
    static func sequence(from text: String) -> [KeyInput] {
        var out: [KeyInput] = []
        for ch in text {
            switch ch {
            case "\n", "\r", "\r\n": out.append(.carriageReturn)
            case " ": out.append(.space)
            case "\t": out.append(contentsOf: [.space, .space, .space, .space])
            case "\u{7F}", "\u{8}": out.append(.backspace)
            default:
                let s = String(ch)
                if GlyphMetrics.isPrintable(s) { out.append(.character(s)) }
            }
        }
        return out
    }
}

enum SoundCue: Equatable {
    case key(variant: Int)   // 0..<4
    case space, tick, lever, slide, bell, paper, jam
}

enum HapticCue: Equatable {
    case key, space, lever, carriageStop, bell, jam
}

/// A single moment in the machine's behaviour. Visual, audio and haptic reactions are all
/// derived from the same timeline so they cannot drift apart.
enum MechanicalEvent: Equatable {
    case keyDown(String)                                   // keyID
    case keyUp(String)
    case typebarStrike(row: Int, col: Int, text: String)
    case carriageMoved(toCol: Int)                         // single-cell escapement step
    case carriageReturn(fromCol: Int, toCol: Int, duration: TimeInterval)
    case lineFeed(toRow: Int, duration: TimeInterval)
    case bellRung
    case blocked                                           // key jammed at margin / left stop
    case sound(SoundCue)
    case haptic(HapticCue)
}

struct ScheduledEvent: Equatable {
    var at: TimeInterval   // seconds after the key went down
    var event: MechanicalEvent
}
