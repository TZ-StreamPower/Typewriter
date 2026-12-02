import Foundation

/// Cell width and stable hashing helpers. Kept free of UI frameworks.
enum GlyphMetrics {
    /// Number of monospaced cells a grapheme cluster occupies (1 or 2).
    /// East Asian wide characters and emoji take two cells. This is an approximation of
    /// Unicode East Asian Width, sufficient for the Western typewriter's fallback behaviour.
    static func cellWidth(of text: String) -> Int {
        guard let scalar = text.unicodeScalars.first else { return 1 }
        let v = scalar.value
        switch v {
        case 0x1100...0x115F, 0x2E80...0xA4CF, 0xAC00...0xD7A3, 0xF900...0xFAFF,
             0xFE30...0xFE6F, 0xFF00...0xFF60, 0xFFE0...0xFFE6,
             0x1F300...0x1FAFF, 0x20000...0x3FFFD:
            return 2
        default:
            return 1
        }
    }

    /// True for graphemes the machine can strike (anything printable; controls are rejected).
    static func isPrintable(_ text: String) -> Bool {
        guard let first = text.unicodeScalars.first else { return false }
        switch first.properties.generalCategory {
        case .control, .format, .surrogate, .privateUse, .unassigned, .lineSeparator, .paragraphSeparator:
            return false
        default:
            return true
        }
    }

    /// FNV-1a over UTF-8. Swift's `hashValue` is randomised per launch, so it cannot be used for
    /// reproducible ink variation.
    static func stableHash(_ text: String) -> UInt32 {
        var h: UInt32 = 2166136261
        for b in text.utf8 { h = (h ^ UInt32(b)) &* 16777619 }
        return h
    }
}

/// Small deterministic PRNG (SplitMix64) for reproducible variation.
struct SplitMix64: RandomNumberGenerator {
    private var state: UInt64
    init(seed: UInt64) { state = seed }
    mutating func next() -> UInt64 {
        state &+= 0x9E3779B97F4A7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
        z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
        return z ^ (z >> 31)
    }
    mutating func unit() -> Double { Double(next() >> 11) / Double(1 << 53) }
}

/// Per-strike imperfection, derived purely from document seed + position + glyph, so a
/// re-rendered or re-opened page looks identical.
struct InkJitter: Equatable {
    var dx: Double        // in cells (fraction of cell width)
    var dy: Double        // in lines (fraction of line height)
    var rotation: Double  // degrees
    var density: Double   // 0...1 ink opacity

    static func sample(seed: UInt32, row: Int, col: Int, text: String) -> InkJitter {
        let mix = UInt64(seed) << 32 ^ UInt64(UInt32(truncatingIfNeeded: row)) << 16
            ^ UInt64(UInt32(truncatingIfNeeded: col)) << 4 ^ UInt64(GlyphMetrics.stableHash(text))
        var rng = SplitMix64(seed: mix)
        return InkJitter(dx: (rng.unit() - 0.5) * 0.10,
                         dy: (rng.unit() - 0.5) * 0.09,
                         rotation: (rng.unit() - 0.5) * 2.4,
                         density: 0.72 + rng.unit() * 0.23)
    }
}
