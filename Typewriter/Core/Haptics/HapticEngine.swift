import CoreHaptics
import UIKit

/// Dedicated haptic engine. Uses Core Haptics where the hardware supports it and falls back to
/// UIKit feedback generators otherwise (older devices, iPad without a Taptic Engine, Simulator).
@MainActor
final class HapticEngine {
    private var engine: CHHapticEngine?
    private let supportsCoreHaptics = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let notify = UINotificationFeedbackGenerator()

    var isEnabled = true

    init() {
        if supportsCoreHaptics { startEngine() }
        light.prepare(); medium.prepare()
    }

    private func startEngine() {
        do {
            let e = try CHHapticEngine()
            e.isAutoShutdownEnabled = true
            e.resetHandler = { [weak self] in Task { @MainActor in self?.startEngine() } }
            e.stoppedHandler = { _ in }
            try e.start()
            engine = e
        } catch {
            engine = nil
        }
    }

    func play(_ cue: HapticCue) {
        guard isEnabled else { return }
        if supportsCoreHaptics, playCore(cue) { return }
        fallback(cue)
    }

    private func transient(_ t: TimeInterval, _ intensity: Float, _ sharpness: Float) -> CHHapticEvent {
        CHHapticEvent(eventType: .hapticTransient,
                      parameters: [.init(parameterID: .hapticIntensity, value: intensity),
                                   .init(parameterID: .hapticSharpness, value: sharpness)],
                      relativeTime: t)
    }

    private func playCore(_ cue: HapticCue) -> Bool {
        if engine == nil { startEngine() }
        guard let engine else { return false }
        var events: [CHHapticEvent]
        switch cue {
        case .key:          events = [transient(0, 0.55, 0.85)]                      // crisp strike
        case .space:        events = [transient(0, 0.75, 0.35)]                      // duller, heavier
        case .lever:        events = [transient(0, 0.9, 0.5),
                                      CHHapticEvent(eventType: .hapticContinuous,
                                                    parameters: [.init(parameterID: .hapticIntensity, value: 0.35),
                                                                 .init(parameterID: .hapticSharpness, value: 0.2)],
                                                    relativeTime: 0.03, duration: 0.25)] // lever + carriage rumble
        case .carriageStop: events = [transient(0, 1.0, 0.3)]
        case .bell:         events = [transient(0, 0.5, 1.0), transient(0.07, 0.3, 1.0)]
        case .jam:          events = [transient(0, 0.4, 0.1)]
        }
        do {
            let pattern = try CHHapticPattern(events: events, parameters: [])
            let player = try engine.makePlayer(with: pattern)
            try player.start(atTime: CHHapticTimeImmediate)
            return true
        } catch {
            return false
        }
    }

    private func fallback(_ cue: HapticCue) {
        switch cue {
        case .key: light.impactOccurred(intensity: 0.6); light.prepare()
        case .space: medium.impactOccurred(intensity: 0.6); medium.prepare()
        case .lever: medium.impactOccurred(intensity: 1.0)
        case .carriageStop: heavy.impactOccurred(intensity: 0.8)
        case .bell: notify.notificationOccurred(.warning)
        case .jam: light.impactOccurred(intensity: 0.3)
        }
    }
}
