import SwiftUI

/// Paper stock choices. Colours are estimates from the reference footage (blush paper under warm
/// light), not sampled brand values.
enum PaperStock: String, CaseIterable, Identifiable {
    case blush, cream, white
    var id: String { rawValue }
    var title: String { rawValue.capitalized }

    var paper: Color {
        switch self {
        case .blush: Color(red: 0.91, green: 0.76, blue: 0.83)
        case .cream: Color(red: 0.95, green: 0.91, blue: 0.80)
        case .white: Color(red: 0.96, green: 0.95, blue: 0.93)
        }
    }
    var ink: Color { Color(red: 0.13, green: 0.10, blue: 0.13) }
}

enum Palette {
    static let body = Color(red: 0.07, green: 0.065, blue: 0.075)
    static let bodyLift = Color(red: 0.13, green: 0.12, blue: 0.14)
    static let metalLight = Color(red: 0.62, green: 0.60, blue: 0.62)
    static let metalDark = Color(red: 0.16, green: 0.15, blue: 0.17)
    static let keyTop = Color(red: 0.93, green: 0.90, blue: 0.84)
    static let keyTopShade = Color(red: 0.78, green: 0.74, blue: 0.68)
    static let keyLegend = Color(red: 0.17, green: 0.14, blue: 0.14)
    static let carriage = Color(red: 0.94, green: 0.80, blue: 0.86)
}
