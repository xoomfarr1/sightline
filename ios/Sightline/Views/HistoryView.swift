import SwiftUI
import Foundation
import UniformTypeIdentifiers

/// Local JSON export for the system share sheet — no upload, no sync.
struct SessionExport: Transferable {
    let data: Data
    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(contentType: .json) { export in export.data }
                           importing: { data in SessionExport(data: data) }
    }
}

/// Local session history. Sharing uses the system share sheet on locally exported
/// JSON — no account, no upload, no sync.
struct HistoryView: View {
    @EnvironmentObject private var store: SessionStore

    var body: some View {
        Form {
            if let error = store.lastError {
                Section { Text(error).foregroundStyle(Brand.magenta).font(.caption) }
            }

            Section("Recorded on this iPhone only") {
                if store.sessions.isEmpty {
                    Text("No sessions yet. Captured sessions appear here; nothing is uploaded.")
                        .font(.caption).foregroundStyle(Brand.muted)
                } else {
                    ForEach(store.sessions) { session in
                        NavigationLink {
                            SessionDetailView(session: session)
                        } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(session.vehicleName).foregroundStyle(Brand.text)
                                Text(session.createdAt.formatted(date: .abbreviated, time: .shortened))
                                    .font(.caption2).monospaced().foregroundStyle(Brand.muted)
                            }
                        }
                    }
                    .onDelete { store.deleteSessions(atOffsets: $0) }
                }
            }

            Section("Profiles") {
                if store.profiles.isEmpty {
                    Text("No profiles saved.").font(.caption).foregroundStyle(Brand.muted)
                } else {
                    ForEach(store.profiles) { profile in
                        VStack(alignment: .leading) {
                            Text(profile.name.isEmpty ? "Untitled" : profile.name).foregroundStyle(Brand.text)
                            Text("ASSUMED D: " + profile.displayTarget(profile.assumedTireSize))
                                .font(.caption2).foregroundStyle(Brand.muted)
                        }
                    }
                }
            }

            Section {
                ShareLink(item: SessionExport(data: store.exportJSON()),
                          preview: SharePreview("Sightline local export",
                                                image: Image(systemName: "square.and.arrow.up"))) {
                    Label("Export my records (local share sheet)", systemImage: "square.and.arrow.up")
                }
                .disabled(store.sessions.isEmpty && store.profiles.isEmpty)
                Text(Disclosure.notARack).font(.caption).foregroundStyle(Brand.muted)
            }
        }
        .navigationTitle("History")
    }
}

struct SessionDetailView: View {
    let session: AlignmentSession
    var body: some View {
        Form {
            Section("Summary") {
                Text("Vehicle: \(session.vehicleName)")
                Text("Recorded: \(session.createdAt.formatted(date: .abbreviated, time: .shortened))")
                Text("Synthetic/simulated: \(session.isSimulated ? "YES — not field data" : "no — real capture")")
                    .foregroundStyle(session.isSimulated ? Brand.magenta : Brand.acid)
            }
            if !session.camberCorners.isEmpty {
                Section("Camber (estimate)") {
                    ForEach(session.camberCorners.keys.sorted(), id: \.self) { key in
                        HStack { Text(key).monospaced(); Spacer()
                            Text(String(format: "%.1f°", session.camberCorners[key] ?? 0)).monospaced() }
                    }
                    ProvenanceBadge(text: Provenance.camber.label)
                }
            }
            if let toe = session.toe {
                Section("Toe (toe plates, no yaw)") {
                    Text("Per wheel \(String(format: "%.1f°", toe.perWheelDegrees)) · total \(String(format: "%.1f°", toe.totalDegrees))")
                    ProvenanceBadge(text: toe.diameterAssumed ? Provenance.toeAssumed.label : Provenance.toeMeasuredDiameter.label)
                }
            }
            if let caster = session.casterApproximate {
                Section("Caster") {
                    Text(String(format: "%.1f° — APPROXIMATE / UNVALIDATED", caster))
                    ProvenanceBadge(text: Provenance.caster.label)
                }
            }
            if !session.notes.isEmpty { Section("Notes") { Text(session.notes).font(.caption) } }
            Section { DisclaimerFooter() }
        }
        .navigationTitle("Session")
    }
}
