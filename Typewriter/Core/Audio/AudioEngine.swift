import AVFoundation

/// Independent low-latency sound engine. All buffers are decoded once at start-up; playback is a
/// round-robin over pre-attached player nodes, each with its own pitch (varispeed) unit so repeated
/// strikes never sound identical.
@MainActor
final class AudioEngine {
    private struct Voice {
        let player: AVAudioPlayerNode
        let pitch: AVAudioUnitVarispeed
    }

    private let engine = AVAudioEngine()
    private var voices: [Voice] = []
    private var buffers: [String: AVAudioPCMBuffer] = [:]
    private var nextVoice = 0
    private var rng = SystemRandomNumberGenerator()
    private(set) var isReady = false

    var isEnabled = true
    var volume: Float = 0.8

    static let fileNames = ["key1", "key2", "key3", "key4", "space", "tick", "lever",
                            "slide", "paper", "bell", "jam"]

    init(voiceCount: Int = 10) {
        configureSession()
        loadBuffers()
        guard let format = buffers.values.first?.format else { return }
        for _ in 0..<voiceCount {
            let player = AVAudioPlayerNode(), pitch = AVAudioUnitVarispeed()
            engine.attach(player); engine.attach(pitch)
            engine.connect(player, to: pitch, format: format)
            engine.connect(pitch, to: engine.mainMixerNode, format: format)
            voices.append(Voice(player: player, pitch: pitch))
        }
        engine.prepare()
        startEngine()
        NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.startEngine() }
        }
        NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.startEngine() }
        }
    }

    private func configureSession() {
        let session = AVAudioSession.sharedInstance()
        // .ambient honours the silent switch and mixes with the user's music.
        try? session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? session.setPreferredIOBufferDuration(0.005)   // request ~5 ms; system may choose otherwise
        try? session.setActive(true)
    }

    private func loadBuffers() {
        for name in Self.fileNames {
            guard let url = Bundle.main.url(forResource: name, withExtension: "wav", subdirectory: nil)
                    ?? Bundle.main.url(forResource: name, withExtension: "wav", subdirectory: "Sounds"),
                  let file = try? AVAudioFile(forReading: url),
                  let buf = AVAudioPCMBuffer(pcmFormat: file.processingFormat,
                                             frameCapacity: AVAudioFrameCount(file.length)),
                  (try? file.read(into: buf)) != nil else { continue }
            buffers[name] = buf
        }
    }

    private func startEngine() {
        guard !engine.isRunning else { isReady = true; return }
        do { try engine.start(); isReady = true } catch { isReady = false }
    }

    /// Play a cue immediately.
    func play(_ cue: SoundCue) {
        guard isEnabled, isReady else { return }
        let (name, gain, variation): (String, Float, Float) = {
            switch cue {
            case .key(let v): return ("key\(min(max(v, 0), 3) + 1)", 0.85, 0.05)
            case .space: return ("space", 0.9, 0.04)
            case .tick: return ("tick", 0.5, 0.06)
            case .lever: return ("lever", 0.9, 0.03)
            case .slide: return ("slide", 0.8, 0.02)
            case .paper: return ("paper", 0.6, 0.04)
            case .bell: return ("bell", 0.7, 0.0)
            case .jam: return ("jam", 0.7, 0.05)
            }
        }()
        guard let buffer = buffers[name], !voices.isEmpty else { return }
        let voice = voices[nextVoice]
        nextVoice = (nextVoice + 1) % voices.count
        voice.pitch.rate = 1 + Float.random(in: -variation...variation, using: &rng)
        voice.player.volume = volume * gain * Float.random(in: 0.92...1.0, using: &rng)
        voice.player.scheduleBuffer(buffer, at: nil, options: .interrupts, completionHandler: nil)
        if !voice.player.isPlaying { voice.player.play() }
    }
}
