import SwiftUI

/// Draws printed glyphs on a fixed grid. Line `n` is centred at `topOffset + n * lineHeight`; the caller
/// animates the paper feed by offsetting the whole canvas (Canvas itself is not animatable).
enum ReferenceGlyphs {
    static func draw(_ ctx: inout GraphicsContext, items: [Character], layout: WrappedLayout, metrics m: ReferenceMetrics,
                     seed: UInt32, dark: Bool, topOffset: CGFloat) {
        let font = Font.custom("CourierNewPSMT", size: m.fontSize)
        let color = dark ? ReferencePalette.inkDark : ReferencePalette.ink
        var word = 0
        for (i, g) in items.enumerated() {
            let cell = layout.cells[i]
            if g == " " || g == "\n" || g == "\r\n" { word += 1; continue }
            let ink = InkProfile.sample(seed: seed, word: word, index: i)
            let cx = m.textLeft + (CGFloat(cell.col) + CGFloat(cell.width) / 2) * m.cellWidth + CGFloat(ink.dx) * m.u
            let cy = topOffset + CGFloat(cell.line) * m.lineHeight + CGFloat(ink.dy) * m.u
            var c = ctx
            c.translateBy(x: cx, y: cy)
            c.rotate(by: .degrees(ink.rotation))
            let t = Text(String(g)).font(font)
            // Double strike gives the slightly heavy, bleeding typewriter stroke.
            c.draw(t.foregroundColor(color.opacity(ink.density * 0.55)), at: CGPoint(x: 0.5 * m.u, y: 0.3 * m.u), anchor: .center)
            c.draw(t.foregroundColor(color.opacity(ink.density)), at: .zero, anchor: .center)
        }
    }
}

struct ReferenceWriterScreen: View {
    @ObservedObject var model: ReferenceWriterModel
    @ObservedObject var settings: AppSettings
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase
    @State private var shareItems: [Any]?

    var body: some View {
        GeometryReader { geo in
            let m = ReferenceMetrics(size: geo.size, safeTop: geo.safeAreaInsets.top,
                                     keyboardHeight: model.keyboardRequested ? model.keyboardHeight : nil,
                                     isHome: model.screen == .home)
            ZStack(alignment: .topLeading) {
                ReferencePalette.body
                paper(m)
                rail(m)
                carriage(m)
                header(m)
                toolbar(m)
                if model.screen == .home { homeOverlay(m) }
                ReferenceTextInput(model: model)
                    .frame(width: 1, height: 1).opacity(0.01).allowsHitTesting(false)
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
        }
        .ignoresSafeArea()
        .preferredColorScheme(.dark)
        .onAppear { model.reduceMotion = reduceMotion; model.hapticsEnabled = settings.hapticsEnabled }
        .onChange(of: reduceMotion) { _, v in model.reduceMotion = v }
        .onChange(of: settings.hapticsEnabled) { _, v in model.hapticsEnabled = v }
        .onChange(of: scenePhase) { _, p in if p != .active { model.saveNow() } }
        .sheet(item: Binding(get: { shareItems.map(ShareBox.init) }, set: { if $0 == nil { shareItems = nil } })) { box in
            ActivityView(items: box.items)
        }
        .alert("Typewriter", isPresented: Binding(get: { model.message != nil }, set: { if !$0 { model.message = nil } })) {
            Button("OK", role: .cancel) {}
        } message: { Text(model.message ?? "") }
    }

    // MARK: Paper

    private func paper(_ m: ReferenceMetrics) -> some View {
        let home = model.screen == .home
        let dark = model.isDark && !home
        let items = Array(model.text)
        return ZStack(alignment: .topLeading) {
            // Base colour
            Group {
                if home { LinearGradient(colors: [ReferencePalette.homeTop, ReferencePalette.homeBottom], startPoint: .top, endPoint: .bottom) }
                else { (dark ? ReferencePalette.paperDark : ReferencePalette.paperLight) }
            }
            // Fine grain and specks (deterministic)
            Canvas { ctx, size in
                var rng = SplitMix64(seed: 42)
                for i in 0..<Int(size.width * size.height / 900) {
                    let x = rng.unit() * size.width, y = rng.unit() * size.height
                    let d: CGFloat = (i % 5 == 0 ? 1.3 : 0.7) * m.u
                    ctx.fill(Path(ellipseIn: CGRect(x: x, y: y, width: d, height: d)),
                             with: .color((i % 3 == 0 ? Color.white : Color(red: 0.24, green: 0.08, blue: 0.16)).opacity(dark ? 0.10 : 0.30)))
                }
            }
            // Lamp cone: apex on the print head, follows it horizontally.
            LampConeShape(u: m.u, height: m.railY - m.paperTop + 12 * m.u)
                .fill(RadialGradient(colors: [ReferencePalette.coneCore, ReferencePalette.coneEdge.opacity(0.78)],
                                     center: .init(x: 0.5, y: 1), startRadius: 0, endRadius: 230 * m.u))
                .frame(width: m.width, height: m.paperHeight)
                .blur(radius: 5 * m.u)
                .offset(x: (model.hasContent ? m.carriageX(col: model.carriageCol) : m.width / 2) - m.width / 2,
                        y: (m.railY - m.paperTop - 5 * m.u) - m.paperHeight)
                .opacity(dark ? 1 : 0)
                .allowsHitTesting(false)
            // Printed text (canvas static; the feed is an animated offset)
            Canvas { ctx, size in
                ReferenceGlyphs.draw(&ctx, items: items, layout: model.layout, metrics: m, seed: model.page.seed, dark: dark, topOffset: m.lineHeight / 2)
                if !items.isEmpty {     // underscore caret, observed after the last glyph
                    let x = m.textLeft + (CGFloat(model.layout.caret.col) + 0.5) * m.cellWidth
                    let y = CGFloat(model.layout.caret.line) * m.lineHeight + m.lineHeight / 2 + m.fontSize * 0.45
                    ctx.fill(Path(CGRect(x: x - m.cellWidth * 0.4, y: y, width: m.cellWidth * 0.8, height: 1.3 * m.u)),
                             with: .color((dark ? ReferencePalette.inkDark : ReferencePalette.ink).opacity(0.8)))
                }
            }
            .frame(width: m.width, height: max(CGFloat(model.layout.lineCount + 2) * m.lineHeight, 10))
            .offset(y: m.activeLineY - model.feedLine * m.lineHeight - m.lineHeight / 2)
            .accessibilityHidden(true)
            // Placeholder (original wording)
            if !model.hasContent && !home {
                VStack(spacing: 14 * m.u) {
                    Text("a clean sheet").font(.custom("CourierNewPSMT", size: 7 * m.u))
                    Text("Type to print.").font(.custom("CourierNewPS-BoldMT", size: 12 * m.u))
                }
                .foregroundColor(Color(red: 0.24, green: 0.12, blue: 0.2).opacity(dark ? 0.5 : 0.55))
                .position(x: m.width / 2, y: m.railY - m.paperTop - 80 * m.u)
            }
        }
        .frame(width: m.width, height: m.paperHeight, alignment: .topLeading)
        .clipShape(ReferencePaperShape(rx: 36 * m.u, ry: 100 * m.u, progress: home || (!m.withKeyboard) ? 0 : 1))
        .offset(x: m.originX, y: m.paperTop)
        .accessibilityElement()
        .accessibilityLabel("Paper")
        .accessibilityValue(model.text.isEmpty ? "Blank" : model.text)
    }

    // MARK: Platen rail, carriage, print head

    private func rail(_ m: ReferenceMetrics) -> some View {
        let dark = model.isDark && model.screen != .home
        return ZStack {
            Rectangle().fill(LinearGradient(colors: [dark ? Color(red: 0.17, green: 0.13, blue: 0.16) : Color(red: 0.42, green: 0.40, blue: 0.43),
                                                     dark ? ReferencePalette.railDark : ReferencePalette.railLight,
                                                     Color(red: 0.04, green: 0.03, blue: 0.045)], startPoint: .top, endPoint: .bottom))
                .frame(width: m.width, height: 11 * m.u)
                .shadow(color: .black.opacity(0.35), radius: 3 * m.u, y: 2 * m.u)
            HStack {
                RoundedRectangle(cornerRadius: 3 * m.u).fill(Color(white: 0.05)).frame(width: 14 * m.u, height: 22 * m.u)
                Spacer()
                RoundedRectangle(cornerRadius: 3 * m.u).fill(Color(white: 0.05)).frame(width: 14 * m.u, height: 22 * m.u)
            }
            .padding(.horizontal, 2 * m.u)
        }
        .frame(width: m.width, height: 24 * m.u)
        .position(x: m.originX + m.width / 2, y: m.railY)
    }

    private func carriage(_ m: ReferenceMetrics) -> some View {
        let home = model.screen == .home
        let dark = model.isDark && !home
        let x = (home || !model.hasContent) ? m.originX + m.width / 2 : m.originX + m.carriageX(col: model.carriageCol)
        return ZStack {
            // Capsule
            Capsule()
                .fill(LinearGradient(colors: dark ? [Color(red: 0.29, green: 0.22, blue: 0.27), ReferencePalette.capsuleDark]
                                                  : [Color(red: 0.98, green: 0.91, blue: 0.95), ReferencePalette.capsule, Color(red: 0.91, green: 0.77, blue: 0.84)],
                                     startPoint: .top, endPoint: .bottom))
                .overlay(Capsule().stroke(.white.opacity(dark ? 0.1 : 0.6), lineWidth: 1))
                .frame(width: 88 * m.u, height: 36 * m.u)
                .shadow(color: .black.opacity(dark ? 0.6 : 0.3), radius: 4 * m.u, y: 3 * m.u)
            // Three dots (meaning of colours is PROVISIONAL: amber flash on keystroke, amber pair in lamp mode)
            HStack(spacing: 6 * m.u) {
                Circle().fill(dark ? Color(red: 0.94, green: 0.56, blue: 0.18) : (model.dotHit ? Color(red: 0.93, green: 0.48, blue: 0.26) : Color(red: 0.73, green: 0.76, blue: 0.42))).frame(width: 5 * m.u, height: 5 * m.u)
                Circle().fill(dark ? Color(red: 0.94, green: 0.56, blue: 0.18) : Color(red: 0.23, green: 0.19, blue: 0.22)).frame(width: 5 * m.u, height: 5 * m.u)
                Circle().fill(Color(red: 0.23, green: 0.19, blue: 0.22)).frame(width: 5 * m.u, height: 5 * m.u)
            }
            .offset(x: -22 * m.u)
            // Print head: I-beam on a post
            PrintHead()
                .fill(Color(red: 0.08, green: 0.06, blue: 0.08))
                .frame(width: 22 * m.u, height: 38 * m.u)
                .offset(y: -37 * m.u - 18 * m.u * model.headLift)
        }
        .position(x: x, y: m.railY)
        .accessibilityHidden(true)
    }

    // MARK: Header / toolbar / home

    private func header(_ m: ReferenceMetrics) -> some View {
        HStack {
            Button { model.goHome() } label: { Image(systemName: "chevron.backward").font(.system(size: 20 * m.u, weight: .regular)) }
                .accessibilityLabel("Back")
            Spacer()
            Text(model.counterText).font(.custom("CourierNewPS-BoldMT", size: 12 * m.u)).accessibilityLabel("\(model.graphemeCount) of 3000 characters")
            Button { shareItems = model.exportItems(stockIsDark: model.isDark) } label: { Image(systemName: "square.and.arrow.up").font(.system(size: 19 * m.u)) }
                .padding(.leading, 12 * m.u).accessibilityLabel("Share")
        }
        .foregroundColor(ReferencePalette.headerGlyph)
        .padding(.horizontal, 38 * m.u)
        .frame(width: m.width, height: 48 * m.u)
        .offset(x: m.originX, y: m.safeTop + 9 * m.u)
        .opacity(model.screen == .home ? 0 : 1)
        .allowsHitTesting(model.screen != .home)
    }

    private func toolbar(_ m: ReferenceMetrics) -> some View {
        let dark = model.isDark && model.screen != .home
        // Measured icon centres as fractions of the pill width.
        let items: [(String, CGFloat, String, () -> Void)] = [
            ("chevron.right", 0.066, "Hide keyboard", { model.keyboardRequested.toggle() }),   // PROVISIONAL
            ("tray.fill", 0.198, "Pages", { model.goHome() }),                                    // PROVISIONAL
            ("camera.macro", 0.339, "Paper", {}),                                                 // behaviour unknown
            ("doc", 0.476, "New page", { model.openNewPage() }),                                  // PROVISIONAL
            ("magnifyingglass", 0.61, "Find", {}),                                                // behaviour unknown
            ("lamp.desk", 0.757, "Lamp", { model.toggleLamp() }),                                 // PROVISIONAL mapping
            ("circle.inset.filled", 0.93, "Options", {}),                                         // behaviour unknown
        ]
        let w = m.width - 32 * m.u
        return ZStack {
            Capsule().fill(dark ? ReferencePalette.toolbarDark : ReferencePalette.toolbar)
                .overlay(Capsule().stroke(.white.opacity(0.4), lineWidth: 1))
                .shadow(color: Color(red: 0.24, green: 0.08, blue: 0.2).opacity(0.2), radius: 8 * m.u, y: 2 * m.u)
            ForEach(0..<items.count, id: \.self) { i in
                toolIcon(items[i].0, m)
                    .overlay {
                        if items[i].2 == "Options" {      // PROVISIONAL: mode switch lives behind the last icon
                            Menu {
                                ForEach(WritingMode.allCases) { mode in Button(mode.title) { settings.mode = mode } }
                            } label: { Color.clear.frame(width: 34 * m.u, height: 34 * m.u) }
                        } else {
                            Button(action: items[i].3) { Color.clear.frame(width: 34 * m.u, height: 34 * m.u) }
                        }
                    }
                    .position(x: w * items[i].1, y: m.toolbarHeight / 2)
                    .accessibilityLabel(items[i].2)
            }
        }
        .frame(width: w, height: m.toolbarHeight)
        .offset(x: m.originX + 16 * m.u, y: m.toolbarTop)
        .opacity(model.screen == .home ? 0 : 1)
        .allowsHitTesting(model.screen != .home)
    }

    private func toolIcon(_ name: String, _ m: ReferenceMetrics) -> some View {
        Image(systemName: name).font(.system(size: 17 * m.u, weight: .regular))
            .foregroundColor(Color(red: 0.16, green: 0.12, blue: 0.15)).frame(width: 34 * m.u, height: 34 * m.u)
    }

    private func homeOverlay(_ m: ReferenceMetrics) -> some View {
        ZStack(alignment: .topLeading) {
            VStack(alignment: .leading, spacing: 6 * m.u) {
                Text("PAGES").font(.custom("CourierNewPS-BoldMT", size: 11 * m.u)).tracking(1)
                Text("nothing written yet.").font(.custom("CourierNewPSMT", size: 7 * m.u)).foregroundColor(Color(red: 0.42, green: 0.37, blue: 0.49))
            }
            .foregroundColor(Color(red: 0.16, green: 0.13, blue: 0.2))
            .offset(x: m.originX + 34 * m.u, y: 118 * m.u)

            Button {
                model.openNewPage()
            } label: { Image(systemName: "plus").font(.system(size: 22 * m.u, weight: .light)).foregroundColor(Color(red: 0.36, green: 0.31, blue: 0.42)).frame(width: 60 * m.u, height: 60 * m.u) }
                .position(x: m.originX + m.width / 2, y: m.railY - 66 * m.u)
                .accessibilityLabel("New page")
            if model.hasSavedPages {
                Button("continue last page") { model.continueLastPage() }
                    .font(.custom("CourierNewPSMT", size: 9 * m.u)).foregroundColor(Color(red: 0.36, green: 0.31, blue: 0.42))
                    .position(x: m.originX + m.width / 2, y: m.railY + 70 * m.u)
            }
        }
        .transition(.opacity)
    }
}

/// I-beam print head with a short post (measured proportions: ~20 u wide, ~18 u tall bar + post).
struct PrintHead: Shape {
    func path(in r: CGRect) -> Path {
        let sx = r.width / 22, sy = r.height / 38
        func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> CGRect { CGRect(x: r.minX + x * sx, y: r.minY + y * sy, width: w * sx, height: h * sy) }
        var p = Path()
        p.addRect(rect(1, 1, 20, 4))          // top bar
        p.addRect(rect(9, 5, 4, 22))          // stem
        p.addRect(rect(6, 27, 10, 4))         // bottom bar
        p.addRoundedRect(in: rect(8.2, 29, 5.6, 9), cornerSize: CGSize(width: sx, height: sx))   // post
        return p
    }
}

struct ShareBox: Identifiable { let id = UUID(); let items: [Any] }
