import SwiftUI

/// Colours estimated from camera-recorded footage (see docs/REFERENCE_VIDEO_INDEX.md). Not sampled brand values.
enum ReferencePalette {
    static let body = Color(red: 0.008, green: 0.0, blue: 0.039)
    static let paperLight = Color(red: 0.878, green: 0.714, blue: 0.831)
    static let paperDark = Color(red: 0.294, green: 0.227, blue: 0.275)
    static let ink = Color(red: 0.165, green: 0.106, blue: 0.137)
    static let inkDark = Color(red: 0.118, green: 0.071, blue: 0.098)
    static let capsule = Color(red: 0.953, green: 0.851, blue: 0.898)
    static let capsuleDark = Color(red: 0.165, green: 0.122, blue: 0.157)
    static let toolbar = Color(red: 0.925, green: 0.761, blue: 0.863)
    static let toolbarDark = Color(red: 0.604, green: 0.416, blue: 0.506)
    static let railLight = Color(red: 0.29, green: 0.275, blue: 0.298)
    static let railDark = Color(red: 0.094, green: 0.051, blue: 0.086)
    static let homeTop = Color(red: 0.741, green: 0.663, blue: 0.859)
    static let homeBottom = Color(red: 0.776, green: 0.651, blue: 0.851)
    static let headerGlyph = Color(red: 0.64, green: 0.62, blue: 0.67)
    static let coneCore = Color(red: 1.0, green: 0.725, blue: 0.714)
    static let coneEdge = Color(red: 0.851, green: 0.541, blue: 0.616)
}

/// Geometry derived from the measured proportions. 1 u = screen width / 393 (the reference device's
/// logical width), so every value scales with the device. Capped at a 520 pt column on iPad.
struct ReferenceMetrics: Equatable {
    var size: CGSize
    var safeTop: CGFloat
    var keyboardHeight: CGFloat?    // nil = keyboard hidden
    var isHome: Bool

    var width: CGFloat { min(size.width, 520) }
    var originX: CGFloat { (size.width - width) / 2 }
    var u: CGFloat { width / 393 }

    var estimatedKeyboardHeight: CGFloat { max(250 * u, 0.74 * width) }
    var withKeyboard: Bool { !isHome && keyboardHeight != nil }
    var kbHeight: CGFloat { keyboardHeight ?? estimatedKeyboardHeight }
    var kbTop: CGFloat { withKeyboard ? size.height - kbHeight : size.height }

    var toolbarHeight: CGFloat { 40 * u }
    var toolbarBottom: CGFloat { withKeyboard ? kbTop - 12 * u : size.height - 28 * u }
    var toolbarTop: CGFloat { toolbarBottom - toolbarHeight }

    /// Platen rail centre. With the keyboard up it sits 117 u above the toolbar (measured).
    var railY: CGFloat { withKeyboard ? toolbarTop - 117 * u : size.height * (isHome ? 0.62 : 0.60) }
    var paperTop: CGFloat { withKeyboard ? max(safeTop + 70 * u, railY - 213 * u) : 0 }
    var paperBottom: CGFloat { withKeyboard ? kbTop : size.height }
    var paperHeight: CGFloat { paperBottom - paperTop }

    // Text grid (measured: 10.45 pt advance, 19 pt pitch, 21 columns, active line centre 52 u above the rail).
    var cellWidth: CGFloat { 10.45 * u }
    var fontSize: CGFloat { 17.4 * u }
    var lineHeight: CGFloat { 19 * u }
    var textLeft: CGFloat { (width - CGFloat(WrappedText.maxColumns) * cellWidth) / 2 }
    var activeLineY: CGFloat { railY - 52 * u - paperTop }

    func carriageX(col: CGFloat) -> CGFloat { textLeft + (col + 0.5) * cellWidth }
}

/// Paper outline: full width, tall elliptical shoulders. `progress` 0 = flat (full-screen home), 1 = shaped.
struct ReferencePaperShape: Shape {
    var rx: CGFloat
    var ry: CGFloat
    var progress: CGFloat

    var animatableData: CGFloat {
        get { progress }
        set { progress = newValue }
    }

    func path(in rect: CGRect) -> Path {
        let rx = self.rx * progress, ry = self.ry * progress, k: CGFloat = 0.5523
        var p = Path()
        p.move(to: CGPoint(x: 0, y: rect.height))
        p.addLine(to: CGPoint(x: 0, y: ry))
        p.addCurve(to: CGPoint(x: rx, y: 0), control1: CGPoint(x: 0, y: ry * (1 - k)), control2: CGPoint(x: rx * (1 - k), y: 0))
        p.addLine(to: CGPoint(x: rect.width - rx, y: 0))
        p.addCurve(to: CGPoint(x: rect.width, y: ry), control1: CGPoint(x: rect.width - rx * (1 - k), y: 0), control2: CGPoint(x: rect.width, y: ry * (1 - k)))
        p.addLine(to: CGPoint(x: rect.width, y: rect.height))
        p.closeSubpath()
        return p
    }
}

/// Lamp light: a V-shaped cone with its apex on the print head. Half-width = 12.4·sqrt(h) (measured, in u),
/// narrowing in the top 22 % so the shoulders stay dim (heart lobes).
struct LampConeShape: Shape {
    var u: CGFloat
    var height: CGFloat

    func path(in rect: CGRect) -> Path {
        var pts: [CGPoint] = []
        let step = max(6 * u, height / 40)
        var h: CGFloat = 0
        while h <= height {
            let t = h / height
            let lobe: CGFloat = t > 0.78 ? 1 - 0.42 * pow((t - 0.78) / 0.22, 1.6) : 1
            pts.append(CGPoint(x: -12.4 * sqrt(h / u) * u * lobe, y: -h))
            h += step
        }
        // Apex sits at the bottom-centre of the frame; the cone opens upward.
        let ax = rect.midX, ay = rect.maxY
        var p = Path()
        p.move(to: CGPoint(x: ax, y: ay - 2))
        for q in pts { p.addLine(to: CGPoint(x: ax + q.x, y: ay + q.y)) }
        for q in pts.reversed() { p.addLine(to: CGPoint(x: ax - q.x, y: ay + q.y)) }
        p.closeSubpath()
        return p
    }
}
