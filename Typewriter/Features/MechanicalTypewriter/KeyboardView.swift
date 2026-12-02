import SwiftUI

/// Layout data for the on-screen keyboard (pure; testable).
enum KeyboardLayout {
    static let rows: [[String]] = [
        Array("1234567890").map(String.init),
        Array("QWERTYUIOP").map(String.init),
        Array("ASDFGHJKL").map(String.init),
        Array("ZXCVBNM").map(String.init),
    ]
    static let punctuation = [",", ".", "-", "'", "?"]
    /// Typewriter-style stagger, in key widths (the fourth row is already wide: shift + back).
    static let rowOffset: [CGFloat] = [0, 0.25, 0.5, 0]
}

struct KeyboardView: View {
    @ObservedObject var model: TypewriterViewModel
    @ObservedObject var machine: MachineState

    var body: some View {
        GeometryReader { geo in
            let unit = min(52, (geo.size.width - 12) / 10.4)
            let size = unit * 0.88
            VStack(spacing: unit * 0.16) {
                ForEach(0..<KeyboardLayout.rows.count, id: \.self) { r in
                    HStack(spacing: unit - size) {
                        if r == 3 {
                            ControlKey(id: "shift", symbol: "shift", width: size * 1.35, height: size,
                                       isDown: model.shiftLatched, label: "Shift") { model.shiftLatched.toggle() }
                        }
                        ForEach(KeyboardLayout.rows[r], id: \.self) { k in
                            Cap(label: k, size: size,
                                isDown: machine.pressedKeys.contains(k)) { model.press(.character(k.lowercased())) }
                        }
                        if r == 3 {
                            ControlKey(id: "back", symbol: "delete.left", width: size * 1.35, height: size,
                                       isDown: machine.pressedKeys.contains("back"), label: "Backspace") { model.press(.backspace) }
                        }
                    }
                    .offset(x: KeyboardLayout.rowOffset[r] * unit)
                }
                HStack(spacing: unit - size) {
                    ForEach(KeyboardLayout.punctuation, id: \.self) { p in
                        Cap(label: p, size: size, isDown: machine.pressedKeys.contains(p)) { model.press(.character(p)) }
                    }
                }
                HStack(spacing: unit - size) {
                    ControlKey(id: "space", symbol: nil, width: size * 5.6, height: size * 0.82,
                               isDown: machine.pressedKeys.contains("space"), label: "Space") { model.press(.space) }
                    ControlKey(id: "return", symbol: "return", width: size * 2.2, height: size * 0.82,
                               isDown: machine.pressedKeys.contains("return"), label: "Return") { model.press(.carriageReturn) }
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 8)
        }
        .background(Palette.body)
    }
}

/// Reports touch-DOWN immediately (not on release), once per touch.
private struct PressModifier: ViewModifier {
    var action: () -> Void
    @State private var touching = false
    func body(content: Content) -> some View {
        content.gesture(DragGesture(minimumDistance: 0)
            .onChanged { _ in if !touching { touching = true; action() } }
            .onEnded { _ in touching = false })
    }
}

/// Round typewriter keycap: metal ring, glass-like top, visible stem and travel.
private struct Cap: View {
    let label: String
    let size: CGFloat
    let isDown: Bool
    let action: () -> Void

    var body: some View {
        ZStack {
            Circle().fill(.black.opacity(0.6)).frame(width: size, height: size).offset(y: 4)          // stem well
            Circle().fill(LinearGradient(colors: [Palette.metalLight, Palette.metalDark], startPoint: .top, endPoint: .bottom))
                .frame(width: size, height: size)
            Circle().fill(RadialGradient(colors: [Palette.keyTop, Palette.keyTopShade], center: .init(x: 0.38, y: 0.3),
                                         startRadius: 1, endRadius: size * 0.7))
                .frame(width: size - 6, height: size - 6)
            Text(label).font(.custom("AmericanTypewriter-Bold", size: size * 0.42)).foregroundColor(Palette.keyLegend)
        }
        .frame(width: size, height: size + 4)
        .offset(y: isDown ? 3.5 : 0)
        .shadow(color: .black.opacity(isDown ? 0.2 : 0.5), radius: isDown ? 1 : 3, y: isDown ? 1 : 3)
        .contentShape(Circle())
        .modifier(PressModifier(action: action))
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { action() }
    }
}

private struct ControlKey: View {
    let id: String
    let symbol: String?
    let width: CGFloat
    let height: CGFloat
    let isDown: Bool
    let label: String
    let action: () -> Void

    var body: some View {
        ZStack {
            Capsule().fill(.black.opacity(0.6)).frame(width: width, height: height).offset(y: 4)
            Capsule().fill(LinearGradient(colors: [Palette.metalLight, Palette.metalDark], startPoint: .top, endPoint: .bottom))
                .frame(width: width, height: height)
            Capsule().fill(LinearGradient(colors: [Palette.keyTop, Palette.keyTopShade], startPoint: .top, endPoint: .bottom))
                .frame(width: width - 6, height: height - 6)
            if let symbol { Image(systemName: symbol).font(.system(size: height * 0.38, weight: .bold)).foregroundColor(Palette.keyLegend) }
        }
        .frame(width: width, height: height + 4)
        .offset(y: isDown ? 3.5 : 0)
        .shadow(color: .black.opacity(isDown ? 0.2 : 0.5), radius: isDown ? 1 : 3, y: isDown ? 1 : 3)
        .contentShape(Capsule())
        .modifier(PressModifier(action: action))
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { action() }
    }
}
