import SwiftUI

@main
struct TypewriterApp: App {
    @StateObject private var settings: AppSettings
    @StateObject private var model: TypewriterViewModel
    @StateObject private var reference = ReferenceWriterModel()

    init() {
        let s = AppSettings()
        _settings = StateObject(wrappedValue: s)
        _model = StateObject(wrappedValue: TypewriterViewModel(settings: s))
    }

    var body: some Scene {
        WindowGroup {
            RootView(settings: settings, model: model, reference: reference)
        }
    }
}

struct RootView: View {
    @ObservedObject var settings: AppSettings
    @ObservedObject var model: TypewriterViewModel
    @ObservedObject var reference: ReferenceWriterModel

    var body: some View {
        switch settings.mode {
        case .referenceWriter: ReferenceWriterScreen(model: reference, settings: settings)
        case .mechanicalTypewriter: TypewriterScreen(model: model, settings: settings)
        case .chineseMovableType: ChineseMovableTypeView(settings: settings)
        }
    }
}
