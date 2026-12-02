import SwiftUI

struct SettingsView: View {
    @ObservedObject var settings: AppSettings
    @ObservedObject var model: TypewriterViewModel
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("Feedback") {
                    Toggle("Sound", isOn: $settings.soundEnabled)
                    if settings.soundEnabled {
                        Slider(value: $settings.volume, in: 0.1...1) { Text("Volume") }
                    }
                    Toggle("Haptics", isOn: $settings.hapticsEnabled)
                }
                Section("Paper") {
                    Picker("Stock", selection: $settings.stock) {
                        ForEach(PaperStock.allCases) { Text($0.title).tag($0) }
                    }
                    Stepper("Left margin: \(settings.page.leftMargin)", value: $settings.page.leftMargin, in: 0...20)
                    Stepper("Right margin: \(settings.page.rightMargin)", value: $settings.page.rightMargin, in: 0...20)
                    Stepper("Columns: \(settings.page.columns)", value: $settings.page.columns,
                            in: PageSetup.minColumns...PageSetup.maxColumns, step: 2)
                    Picker("At right margin", selection: $settings.page.marginBehavior) {
                        Text("Return automatically").tag(MarginBehavior.autoReturn)
                        Text("Lock keys").tag(MarginBehavior.lock)
                    }
                }
                Section("Mode") {
                    Picker("Writing mode", selection: $settings.mode) {
                        ForEach(WritingMode.allCases) { Text($0.title).tag($0) }
                    }
                }
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .onChange(of: settings.page) { _, new in
                settings.page = new.validated()
                model.applyPageSettings()
            }
        }
    }
}
