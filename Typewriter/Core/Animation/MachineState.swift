import SwiftUI

/// Purely visual state of the machine (not persisted). Driven only by `MechanicalEvent`s, so the
/// animation can never disagree with the audio/haptic timeline.
@MainActor
final class MachineState: ObservableObject {
    @Published var pressedKeys: Set<String> = []
    /// Animated carriage column (fractional while moving).
    @Published var carriageCol: CGFloat = 4
    /// Animated paper row sitting on the platen (fractional while feeding).
    @Published var feedRow: CGFloat = 0
    /// 0...1 typebar strike pulse; the view maps it to a hop.
    @Published var strikePulse: CGFloat = 0
    @Published var bellFlash = false
    @Published var jamShake: CGFloat = 0
    /// Paper replacement slide: 0 = seated, -1 = ejected upward, +1 = waiting below.
    @Published var paperSlide: CGFloat = 0

    var reduceMotion = false

    func reset(to document: PaperDocument) {
        pressedKeys = []
        carriageCol = CGFloat(document.col)
        feedRow = CGFloat(document.row)
    }

    func apply(_ event: MechanicalEvent) {
        switch event {
        case .keyDown(let id):
            withAnimation(.easeOut(duration: 0.04)) { _ = pressedKeys.insert(id) }
        case .keyUp(let id):
            withAnimation(.interpolatingSpring(stiffness: 700, damping: 28)) { _ = pressedKeys.remove(id) }
        case .typebarStrike:
            strikePulse = 1
            withAnimation(reduceMotion ? nil : .interpolatingSpring(stiffness: 520, damping: 20)) { strikePulse = 0 }
        case .carriageMoved(let col):
            withAnimation(reduceMotion ? nil : .interpolatingSpring(stiffness: 600, damping: 30)) { carriageCol = CGFloat(col) }
        case .carriageReturn(_, let toCol, let duration):
            withAnimation(reduceMotion ? nil : .timingCurve(0.2, 0.7, 0.3, 1, duration: duration)) { carriageCol = CGFloat(toCol) }
        case .lineFeed(let row, let duration):
            withAnimation(reduceMotion ? nil : .easeInOut(duration: duration)) { feedRow = CGFloat(row) }
        case .bellRung:
            bellFlash = true
            Task { try? await Task.sleep(nanoseconds: 350_000_000); bellFlash = false }
        case .blocked:
            jamShake = 1
            withAnimation(reduceMotion ? nil : .interpolatingSpring(stiffness: 800, damping: 10)) { jamShake = 0 }
        case .sound, .haptic:
            break
        }
    }
}
