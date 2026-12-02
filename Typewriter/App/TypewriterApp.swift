import SwiftUI

@main
struct TypewriterApp: App {
    @StateObject private var settings: AppSettings
    @StateObject private var model: TypewriterViewModel

    init() {
        let s = AppSettings()
        _settings = StateObject(wrappedValue: s)
        _model = StateObject(wrappedValue: TypewriterViewModel(settings: s))
    }

    var body: some Scene {
        WindowGroup {
            RootView(settings: settings, model: model)
        }
    }
}

struct RootView: View {
    @ObservedObject var settings: AppSettings
    @ObservedObject var model: TypewriterViewModel

    var body: some View {
        switch settings.mode {
        case .mechanicalTypewriter: TypewriterScreen(model: model, settings: settings)
        case .chineseMovableType: ChineseMovableTypeView(settings: settings)
        }
    }
}
