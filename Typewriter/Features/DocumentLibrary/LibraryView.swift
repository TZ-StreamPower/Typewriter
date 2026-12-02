import SwiftUI

/// Minimal shelf of saved papers.
struct LibraryView: View {
    @ObservedObject var model: TypewriterViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var papers: [PaperDocument] = []

    var body: some View {
        NavigationStack {
            Group {
                if papers.isEmpty {
                    Text("No saved papers yet.").foregroundStyle(.secondary)
                } else {
                    List {
                        ForEach(papers) { doc in
                            Button {
                                model.open(doc); dismiss()
                            } label: {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(preview(doc)).font(.custom("AmericanTypewriter", size: 15)).lineLimit(2)
                                    Text(doc.modifiedAt.formatted(date: .abbreviated, time: .shortened))
                                        .font(.caption).foregroundStyle(.secondary)
                                }
                            }
                            .foregroundStyle(.primary)
                        }
                        .onDelete { idx in
                            idx.map { papers[$0].id }.forEach { model.deletePaper($0) }
                            papers = model.library()
                        }
                    }
                }
            }
            .navigationTitle("Papers")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .onAppear { papers = model.library() }
        }
    }

    private func preview(_ doc: PaperDocument) -> String {
        let t = doc.plainText().trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? "(blank paper)" : t
    }
}
