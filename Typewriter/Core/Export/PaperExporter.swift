import Foundation
import SwiftUI

enum ExportFormat: String, CaseIterable, Identifiable {
    case text, image, pdf
    var id: String { rawValue }
    var title: String {
        switch self { case .text: "Plain text"; case .image: "Image (PNG)"; case .pdf: "PDF" }
    }
    var fileExtension: String {
        switch self { case .text: "txt"; case .image: "png"; case .pdf: "pdf" }
    }
}

enum ExportError: Error { case renderFailed }

/// Writes a finished paper to a temporary file ready for the share sheet.
@MainActor
enum PaperExporter {
    static func export(_ document: PaperDocument, format: ExportFormat, stock: PaperStock) throws -> URL {
        let name = "Typewriter-\(document.id.uuidString.prefix(6)).\(format.fileExtension)"
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        switch format {
        case .text:
            try document.plainText().write(to: url, atomically: true, encoding: .utf8)
        case .image:
            let renderer = ImageRenderer(content: ExportPaperView(document: document, stock: stock))
            renderer.scale = 3
            guard let data = renderer.uiImage?.pngData() else { throw ExportError.renderFailed }
            try data.write(to: url, options: .atomic)
        case .pdf:
            let renderer = ImageRenderer(content: ExportPaperView(document: document, stock: stock))
            var ok = false
            renderer.render { size, draw in
                var box = CGRect(origin: .zero, size: size)
                guard let ctx = CGContext(url as CFURL, mediaBox: &box, nil) else { return }
                ctx.beginPDFPage(nil)
                draw(ctx)
                ctx.endPDFPage()
                ctx.closePDF()
                ok = true
            }
            guard ok else { throw ExportError.renderFailed }
        }
        return url
    }
}

/// Whole-sheet rendering used for image/PDF export (same renderer as the live paper).
struct ExportPaperView: View {
    let document: PaperDocument
    let stock: PaperStock

    var body: some View {
        let width: CGFloat = 612   // US Letter width in points
        let geo = PaperGeometry(paperWidth: width, columns: document.page.columns)
        let rows = max(document.lines.count, 12)
        let height = CGFloat(rows) * geo.lineHeight + geo.lineHeight * 4
        Canvas { ctx, size in
            PaperRenderer.drawSheet(&ctx, size: size, stock: stock, rounded: false)
            // Row 0 baseline sits two lines below the top edge.
            PaperRenderer.drawText(&ctx, document: document, geometry: geo,
                                   firstBaselineY: geo.lineHeight * 2.5, feedRow: 0, stock: stock)
        }
        .frame(width: width, height: height)
    }
}
