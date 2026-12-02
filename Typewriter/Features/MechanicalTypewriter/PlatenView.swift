import SwiftUI

/// Sheet of paper fed through the platen, with the carriage and typebar tracking the print point.
struct PaperAreaView: View {
    @ObservedObject var model: TypewriterViewModel
    @ObservedObject var machine: MachineState
    let stock: PaperStock

    var body: some View {
        GeometryReader { geo in
            let paperWidth = min(geo.size.width - 28, 600)
            let g = PaperGeometry(paperWidth: paperWidth, columns: model.document.page.columns)
            let railY = geo.size.height - 46
            let baseline = railY - 22
            let paperLeft = (geo.size.width - paperWidth) / 2
            let doc = model.document

            ZStack(alignment: .topLeading) {
                // Paper
                Canvas { ctx, size in
                    PaperRenderer.drawSheet(&ctx, size: size, stock: stock, rounded: true)
                    PaperRenderer.drawText(&ctx, document: doc, geometry: g, firstBaselineY: baseline,
                                           feedRow: machine.feedRow, stock: stock, visibleRange: 0...railY)
                    // Margin stop ticks along the top edge of the active line, like a scale.
                    let tick = Path { p in
                        for c in [doc.page.leftMargin, doc.page.rightLimit] {
                            let x = g.x(forColumn: CGFloat(c))
                            p.move(to: CGPoint(x: x, y: baseline + 6)); p.addLine(to: CGPoint(x: x, y: baseline + 12))
                        }
                    }
                    ctx.stroke(tick, with: .color(.black.opacity(0.22)), lineWidth: 1)
                }
                .frame(width: paperWidth, height: geo.size.height)
                .offset(x: paperLeft, y: machine.paperSlide * geo.size.height)
                .overlay(alignment: .topLeading) {
                    // Shadow cast by the platen onto the paper.
                    LinearGradient(colors: [.clear, .black.opacity(0.22)], startPoint: .top, endPoint: .bottom)
                        .frame(width: paperWidth, height: 30).offset(x: paperLeft, y: railY - 30).allowsHitTesting(false)
                }

                // Platen rail
                ZStack {
                    Rectangle()
                        .fill(LinearGradient(stops: [.init(color: Color(white: 0.30), location: 0),
                                                     .init(color: Color(white: 0.05), location: 0.45),
                                                     .init(color: Color(white: 0.12), location: 1)],
                                             startPoint: .top, endPoint: .bottom))
                        .frame(height: 16)
                    Rectangle().fill(.white.opacity(0.18)).frame(height: 1).offset(y: -5)
                    HStack {
                        PlatenKnob(rotation: Double(machine.feedRow) * 90)
                        Spacer()
                        PlatenKnob(rotation: Double(machine.feedRow) * 90)
                    }
                }
                .frame(width: geo.size.width, height: 26)
                .shadow(color: .black.opacity(0.5), radius: 4, y: 3)
                .offset(y: railY - 13)

                // Carriage + typebar
                let cx = paperLeft + g.x(forColumn: machine.carriageCol + 0.5)
                TypebarView(pulse: machine.strikePulse)
                    .frame(width: 14, height: 34)
                    .position(x: cx, y: railY - 24 - machine.strikePulse * 4)
                CarriageView(bell: machine.bellFlash)
                    .frame(width: 58, height: 26)
                    .position(x: cx, y: railY)
            }
            .offset(x: machine.jamShake * 2.5)
        }
        .clipped()
        .accessibilityElement()
        .accessibilityLabel("Paper")
        .accessibilityValue(model.document.plainText().isEmpty ? "Blank" : model.document.plainText())
    }
}

private struct PlatenKnob: View {
    var rotation: Double
    var body: some View {
        ZStack {
            Circle().fill(RadialGradient(colors: [Color(white: 0.34), Color(white: 0.06)], center: .init(x: 0.35, y: 0.3),
                                         startRadius: 1, endRadius: 18))
            ForEach(0..<8) { i in
                Capsule().fill(.black.opacity(0.6)).frame(width: 2, height: 22).rotationEffect(.degrees(Double(i) * 22.5))
            }
        }
        .frame(width: 24, height: 24)
        .rotationEffect(.degrees(rotation))
        .padding(.horizontal, 2)
    }
}

struct CarriageView: View {
    var bell: Bool
    var body: some View {
        ZStack {
            Capsule().fill(LinearGradient(colors: [Palette.carriage, Palette.carriage.opacity(0.7)], startPoint: .top, endPoint: .bottom))
            Capsule().stroke(.white.opacity(0.5), lineWidth: 1)
            HStack(spacing: 5) {
                ForEach(0..<3) { _ in Circle().fill(bell ? Color.orange : Color.black.opacity(0.55)).frame(width: 4, height: 4) }
            }
        }
        .shadow(color: .black.opacity(0.4), radius: 3, y: 2)
        .animation(.easeOut(duration: 0.15), value: bell)
    }
}

/// Black I-beam typebar: stem with top and bottom serifs.
struct TypebarView: View {
    var pulse: CGFloat
    var body: some View {
        Canvas { ctx, size in
            var p = Path()
            let cx = size.width / 2
            p.addRect(CGRect(x: 1, y: 0, width: size.width - 2, height: 3))
            p.addRect(CGRect(x: cx - 1.4, y: 3, width: 2.8, height: size.height - 6))
            p.addRect(CGRect(x: 1, y: size.height - 3, width: size.width - 2, height: 3))
            ctx.fill(p, with: .color(.black.opacity(0.88)))
        }
        .scaleEffect(1 + pulse * 0.08)
        .accessibilityHidden(true)
    }
}
