import SwiftUI
import UIKit

/// Invisible `UITextView` that owns the SYSTEM keyboard and text input (IME composition, dictation,
/// hardware keyboards, autocapitalisation, selection, undo). The visible text is drawn separately by
/// `ReferenceGlyphs`; this view only receives input and reports text + caret.
/// Limitation: the keyboard's tint is controlled by iOS; only `.light` / `.dark` appearance is available
/// via public API, so the footage's pink-tinted keyboard cannot be reproduced exactly.
struct ReferenceTextInput: UIViewRepresentable {
    @ObservedObject var model: ReferenceWriterModel

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.delegate = context.coordinator
        tv.backgroundColor = .clear
        tv.textColor = .clear
        tv.tintColor = .clear
        tv.autocorrectionType = .no
        tv.spellCheckingType = .no
        tv.smartQuotesType = .no
        tv.smartDashesType = .no
        tv.autocapitalizationType = .sentences
        tv.isScrollEnabled = false
        tv.accessibilityLabel = "Writing area"
        tv.text = model.text
        return tv
    }

    func updateUIView(_ tv: UITextView, context: Context) {
        let appearance: UIKeyboardAppearance = model.isDark ? .dark : .light
        if tv.keyboardAppearance != appearance {
            tv.keyboardAppearance = appearance
            if tv.isFirstResponder { tv.reloadInputViews() }
        }
        // Reflect external changes (new page / load) but never touch text during IME composition.
        if tv.markedTextRange == nil, tv.text != model.text { tv.text = model.text }
        if model.keyboardRequested, !tv.isFirstResponder { tv.becomeFirstResponder() }
        if !model.keyboardRequested, tv.isFirstResponder { tv.resignFirstResponder() }
    }

    func makeCoordinator() -> Coordinator { Coordinator(model: model) }

    final class Coordinator: NSObject, UITextViewDelegate {
        let model: ReferenceWriterModel
        init(model: ReferenceWriterModel) { self.model = model }

        func textView(_ tv: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
            if tv.markedTextRange != nil { return true }                   // never interfere with composition
            let current = tv.text as NSString
            let proposed = current.replacingCharacters(in: range, with: text)
            return proposed.count <= WrappedText.characterLimit || text.isEmpty
        }

        func textViewDidChange(_ tv: UITextView) {
            var text = tv.text ?? ""
            if tv.markedTextRange == nil, text.count > WrappedText.characterLimit {   // paste / dictation overflow
                text = WrappedText.clamped(text); tv.text = text
            }
            model.textDidChange(text, caretIndex: characterOffset(in: tv))
        }

        func textViewDidChangeSelection(_ tv: UITextView) {
            model.caretDidMove(to: characterOffset(in: tv))
        }

        /// UTF-16 selection offset -> Character (grapheme) offset.
        private func characterOffset(in tv: UITextView) -> Int {
            let text = tv.text ?? ""
            let utf16 = min(tv.selectedRange.location, (text as NSString).length)
            let idx = String.Index(utf16Offset: utf16, in: text)
            return text.distance(from: text.startIndex, to: idx)
        }
    }
}
