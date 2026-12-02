import SwiftUI

/// Metrics of the monospaced grid for a paper of a given on-screen width.
struct PaperGeometry: Equatable {
    var paperWidth: CGFloat
    var columns: Int

    var cellWidth: CGFloat { paperWidth / CGFloat(columns) }
    /// American Typewriter's advance is roughly 0.6 em.
    var fontSize: CGFloat { cellWidth / 0.60 }
    var lineHeight: CGFloat { fontSize * 1.55 }

    func x(forColumn col: CGFloat) -> CGFloat { col * cellWidth }
}

/// Stateless drawing of the sheet and its printed content. Used by the live view and by export.
enum PaperRenderer {
    static func drawSheet(_ ctx: inout GraphicsContext, size: CGSize, stock: PaperStock, rounded: Bool) {
        let rect = CGRect(origin: .zero, size: size)
        let shape = rounded
            ? UnevenRoundedRectangle(topLeadingRadius: 28, bottomLeadingRadius: 0,
                                     bottomTrailingRadius: 0, topTrailingRadius: 28).path(in: rect)
            : Path(rect)
        ctx.fill(shape, with: .color(stock.paper))
        // Soft vertical light falloff: a little brighter at the top.
        ctx.fill(shape, with: .linearGradient(
            Gradient(colors: [.white.opacity(0.10), .clear, .black.opacity(0.05)]),
            startPoint: .zero, endPoint: CGPoint(x: 0, y: size.height)))
        // Deterministic paper fibres / specks.
        var rng = SplitMix64(seed: 42)
        let count = Int(size.width * size.height / 260)
        for i in 0..<count {
            let x = rng.unit() * size.width, y = rng.unit() * size.height
            let d: CGFloat = i % 5 == 0 ? 1.2 : 0.6
            ctx.fill(Path(ellipseIn: CGRect(x: x, y: y, width: d, height: d)),
                     with: .color(.black.opacity(i % 3 == 0 ? 0.12 : 0.05)))
        }
        if rounded { ctx.stroke(shape, with: .color(.white.opacity(0.22)), lineWidth: 1) }
    }

    /// Draw all printed strikes. Row `r` has its baseline at `firstBaselineY + (r - feedRow) * lineHeight`.
    static func drawText(_ ctx: inout GraphicsContext, document: PaperDocument, geometry g: PaperGeometry,
                         firstBaselineY: CGFloat, feedRow: CGFloat, stock: PaperStock,
                         visibleRange: ClosedRange<CGFloat>? = nil) {
        let font = Font.custom("AmericanTypewriter", size: g.fontSize)
        for (r, line) in document.lines.enumerated() {
            let baseline = firstBaselineY + (CGFloat(r) - feedRow) * g.lineHeight
            if let v = visibleRange, baseline < v.lowerBound - g.lineHeight || baseline > v.upperBound + g.lineHeight { continue }
            for s in line {
                let j = InkJitter.sample(seed: document.seed, row: r, col: s.col, text: s.text)
                let cx = (CGFloat(s.col) + CGFloat(s.width) / 2 + CGFloat(j.dx)) * g.cellWidth
                let cy = baseline - g.fontSize * 0.30 + CGFloat(j.dy) * g.lineHeight
                var c = ctx
                c.translateBy(x: cx, y: cy)
                c.rotate(by: .degrees(j.rotation))
                let text = Text(s.text).font(font)
                // Ink bleed halo, then the core strike.
                c.draw(text.foregroundColor(stock.ink.opacity(j.density * 0.28)), at: CGPoint(x: 0.5, y: 0.4), anchor: .center)
                c.draw(text.foregroundColor(stock.ink.opacity(j.density)), at: .zero, anchor: .center)
            }
        }
    }
}
