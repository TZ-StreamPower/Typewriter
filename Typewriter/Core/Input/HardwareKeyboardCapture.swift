import SwiftUI
import UIKit

/// Invisible first-responder view that receives Bluetooth / Smart Keyboard presses directly via
/// UIKit `pressesBegan`, bypassing text-field machinery (no autocorrect, no IME, immediate).
struct HardwareKeyboardCapture: UIViewRepresentable {
    var onInput: ([KeyInput]) -> Void

    func makeUIView(context: Context) -> CaptureView {
        let v = CaptureView()
        v.onInput = onInput
        return v
    }

    func updateUIView(_ uiView: CaptureView, context: Context) {
        uiView.onInput = onInput
        if uiView.window != nil, !uiView.isFirstResponder { uiView.becomeFirstResponder() }
    }

    final class CaptureView: UIView {
        var onInput: (([KeyInput]) -> Void)?
        override var canBecomeFirstResponder: Bool { true }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            if window != nil { DispatchQueue.main.async { [weak self] in _ = self?.becomeFirstResponder() } }
        }

        override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
            var inputs: [KeyInput] = []
            var unhandled = Set<UIPress>()
            for press in presses {
                guard let key = press.key else { unhandled.insert(press); continue }
                if key.modifierFlags.contains(.command) || key.modifierFlags.contains(.control) {
                    unhandled.insert(press); continue
                }
                switch key.keyCode {
                case .keyboardReturnOrEnter, .keypadEnter: inputs.append(.carriageReturn)
                case .keyboardDeleteOrBackspace: inputs.append(.backspace)
                case .keyboardLeftArrow: inputs.append(.moveLeft)
                case .keyboardRightArrow: inputs.append(.moveRight)
                case .keyboardTab: inputs.append(contentsOf: KeyInput.sequence(from: "\t"))
                case .keyboardEscape, .keyboardUpArrow, .keyboardDownArrow: unhandled.insert(press)
                default:
                    let typed = KeyInput.sequence(from: key.characters)
                    if typed.isEmpty { unhandled.insert(press) } else { inputs.append(contentsOf: typed) }
                }
            }
            if !inputs.isEmpty { onInput?(inputs) }
            if !unhandled.isEmpty { super.pressesBegan(unhandled, with: event) }
        }
    }
}
