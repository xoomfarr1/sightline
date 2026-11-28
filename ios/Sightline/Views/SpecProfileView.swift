import SwiftUI
import Foundation

/// Provenance-aware profile: target and tolerance are separate rows, every value
/// is a user-entered provisional target, and unknown fields render as unknown.
struct SpecProfileView: View {
    @EnvironmentObject private var store: SessionStore

    @State private var name = ""
    @State private var year = ""
    @State private var model = ""
    @State private var assumedTireSize: Double?
    @State private var frontCamber: Double?
    @State private var camberTolerance: Double?
    @State private var frontToe: Double?
    @State private var toeTolerance: Double?
    @State private var caster: Double?
    @State private var axleLayout = "independent"
    @State private var acknowledged = false
    @State private var message = ""

    private var profile: VehicleProfile {
        VehicleProfile(name: name, year: year, model: model,
                       assumedTireSize: assumedTireSize,
                       frontCamberTarget: frontCamber,
                       camberTolerance: camberTolerance,
                       frontToeTarget: frontToe,
                       toeTolerance: toeTolerance,
                       casterTarget: caster,
                       axleLayout: axleLayout,
                       specAcknowledged: acknowledged)
    }

    var body: some View {
        Form {
            Section("Identity — local draft only") {
                TextField("Vehicle name", text: $name)
                TextField("Year", text: $year).keyboardType(.numberPad)
                TextField("Model", text: $model)
                Text("Nothing here is decoded from a VIN or verified against factory data.")
                    .font(.caption).foregroundStyle(Brand.muted)
            }

            Section("Provisional user targets (separate from tolerance)") {
                TextField("ASSUMED factory tire size (override if known)", value: $assumedTireSize, format: .number).keyboardType(.decimalPad)
                TextField("Front camber target (°)", value: $frontCamber, format: .number).keyboardType(.decimalPad)
                TextField("Camber tolerance (±°)", value: $camberTolerance, format: .number).keyboardType(.decimalPad)
                TextField("Front toe target (°)", value: $frontToe, format: .number).keyboardType(.decimalPad)
                TextField("Toe tolerance (±°)", value: $toeTolerance, format: .number).keyboardType(.decimalPad)
                TextField("Caster target (°)", value: $caster, format: .number).keyboardType(.decimalPad)
                Picker("Axle layout", selection: $axleLayout) {
                    Text("independent").tag("independent"); Text("solid").tag("solid")
                }.pickerStyle(.segmented)
                ProvenanceBadge(text: "USER TARGET · PROVISIONAL · NOT FACTORY-VERIFIED")
            }

            Section("Example presets — examples only") {
                Text(ProvisionalExample.silverado).font(.caption).foregroundStyle(Brand.muted)
                Text(ProvisionalExample.c300).font(.caption).foregroundStyle(Brand.muted)
                Text(ProvisionalExample.note).font(.caption).foregroundStyle(Brand.magenta)
                Text("No cross-source verdict is computed. Unknown means unknown — not zero.")
                    .font(.caption).foregroundStyle(Brand.muted)
            }

            Section("Acknowledgement") {
                AttestationRow(title: "These are provisional user targets",
                               detail: "I am not claiming factory-verified alignment specs or a verified tire size.",
                               value: $acknowledged)
                Button("Save profile locally") {
                    store.addProfile(profile)
                    message = "Saved on this iPhone only."
                }
                .buttonStyle(.borderedProminent).tint(Brand.acid)
                .disabled(name.isEmpty || !acknowledged)
                if !message.isEmpty { Text(message).font(.caption).foregroundStyle(Brand.acid) }
            }

            Section { DisclaimerFooter() }
        }
        .navigationTitle("Vehicle / spec")
    }
}
