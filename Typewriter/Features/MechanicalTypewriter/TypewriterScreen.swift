import SwiftUI

struct TypewriterScreen: View {
    @ObservedObject var model: TypewriterViewModel
    @ObservedObject var settings: AppSettings
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var showLibrary = false
    @State private var showSettings = false
    @State private var shareURL: URL?
    @State private var exportError: String?

    var body: some View {
        ZStack {
            Palette.body.ignoresSafeArea()
            VStack(spacing: 0) {
                toolbar
                PaperAreaView(model: model, machine: model.machine, stock: settings.stock)
                    .padding(.top, 4)
                KeyboardView(model: model, machine: model.machine)
                    .frame(height: 300)
                    .frame(maxWidth: 720)
            }
            HardwareKeyboardCapture { inputs in inputs.forEach { model.press($0) } }
                .frame(width: 1, height: 1).opacity(0.01).allowsHitTesting(false)
        }
        .preferredColorScheme(.dark)
        .onAppear { model.machine.reduceMotion = reduceMotion }
        .onChange(of: reduceMotion) { _, new in model.machine.reduceMotion = new }
        .onChange(of: scenePhase) { _, phase in if phase != .active { model.saveNow() } }
        .sheet(isPresented: $showLibrary) { LibraryView(model: model) }
        .sheet(isPresented: $showSettings) { SettingsView(settings: settings, model: model) }
        .sheet(item: Binding(get: { shareURL.map(IdentifiableURL.init) }, set: { if $0 == nil { shareURL = nil } })) { item in
            ActivityView(items: [item.url])
        }
        .alert("Typewriter", isPresented: Binding(get: { model.errorMessage != nil || exportError != nil },
                                                  set: { if !$0 { model.errorMessage = nil; exportError = nil } })) {
            Button("OK", role: .cancel) {}
        } message: { Text(model.errorMessage ?? exportError ?? "") }
    }

    private var toolbar: some View {
        HStack(spacing: 22) {
            ToolButton(symbol: "doc.badge.plus", label: "New paper") { model.replacePaper() }
            ToolButton(symbol: "tray.full", label: "Papers") { model.saveNow(); showLibrary = true }
            Spacer()
            Menu {
                ForEach(ExportFormat.allCases) { f in
                    Button(f.title) { export(f) }
                }
            } label: { ToolIcon(symbol: "square.and.arrow.up") }
                .accessibilityLabel("Export")
            Menu {
                ForEach(WritingMode.allCases) { m in
                    Button { settings.mode = m } label: {
                        Label(m.title, systemImage: settings.mode == m ? "checkmark" : "")
                    }
                }
            } label: { ToolIcon(symbol: "switch.2") }
                .accessibilityLabel("Writing mode")
            ToolButton(symbol: "slider.horizontal.3", label: "Settings") { showSettings = true }
        }
        .padding(.horizontal, 20)
        .frame(height: 44)
    }

    private func export(_ format: ExportFormat) {
        do { shareURL = try PaperExporter.export(model.document, format: format, stock: settings.stock) }
        catch { exportError = "Export failed." }
    }
}

struct IdentifiableURL: Identifiable { let url: URL; var id: URL { url } }

struct ToolIcon: View {
    let symbol: String
    var body: some View {
        Image(systemName: symbol).font(.system(size: 18, weight: .regular))
            .foregroundColor(.white.opacity(0.75)).frame(width: 36, height: 36)
    }
}

struct ToolButton: View {
    let symbol: String
    let label: String
    let action: () -> Void
    var body: some View {
        Button(action: action) { ToolIcon(symbol: symbol) }.accessibilityLabel(label)
    }
}

struct ActivityView: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: items, applicationActivities: nil) }
    func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}
