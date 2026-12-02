import SwiftUI

/// Placeholder for Milestone 3. Provides the mode-switching foundation only.
struct ChineseMovableTypeView: View {
    @ObservedObject var settings: AppSettings

    var body: some View {
        ZStack {
            Palette.body.ignoresSafeArea()
            VStack(spacing: 18) {
                Text("活字").font(.system(size: 64, weight: .regular, design: .serif)).foregroundColor(.white.opacity(0.85))
                Text("Chinese movable type printing")
                    .font(.custom("AmericanTypewriter", size: 17)).foregroundColor(.white.opacity(0.8))
                Text("Planned for Milestone 3. The input, conversion, layout and press modules are scaffolded.")
                    .font(.footnote).multilineTextAlignment(.center).foregroundColor(.white.opacity(0.5))
                    .padding(.horizontal, 40)
                Button("Back to typewriter") { settings.mode = .mechanicalTypewriter }
                    .buttonStyle(.bordered).tint(.white)
            }
        }
        .preferredColorScheme(.dark)
    }
}
