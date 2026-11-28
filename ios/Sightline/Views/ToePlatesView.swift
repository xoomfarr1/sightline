import SwiftUI
import Foundation

/// Toe from toe-plates tape geometry ONLY. There is no yaw-based toe here,
/// and no two-phone mode. Every number is traceable to user-entered tape + D.
struct ToePlatesView: View {
    @EnvironmentObject private var store: SessionStore

    private enum Axle { case front, rear }
    @State private var unit = "in"
    @State private var assumedTireSize: Double? = nil      // ASSUMED · not factory-verified
    @State private var frontDiameterOverride: Double? = nil
    @State private var rearDiameterOverride: Double? = nil
    @State private var frontF: Double?
    @State private var frontR: Double?
    @State private var rearF: Double?
    @State private var rearR: Double?
    @State private var vehicleName = ""
    @State private var message = ""

    private func inputs(_ axle: Axle) -> ToeMath.TapeInputs {
        axle == .front
            ? ToeMath.TapeInputs(frontTape: frontF ?? 0, rearTape: frontR ?? 0,
                                 diameterOverride: frontDiameterOverride, assumedDiameter: assumedTireSize)
            : ToeMath.TapeInputs(frontTape: rearF ?? 0, rearTape: rearR ?? 0,
                                 diameterOverride: rearDiameterOverride, assumedDiameter: assumedTireSize)
    }
    private func result(_ axle: Axle) -> ToeMath.ToeResult? { ToeMath.tapeCalc(inputs(axle)) }
    private func valid(_ axle: Axle) -> Bool { ToeMath.tapesValid(inputs(axle)) }

    var body: some View {
        Form {
            Section("1 · Tire data") {
                Picker("Tape units", selection: $unit) {
                    Text("inches").tag("in"); Text("millimetres").tag("mm")
                }.pickerStyle(.segmented)
                TextField("ASSUMED factory tire size — override if known", value: $assumedTireSize, format: .number)
                    .keyboardType(.decimalPad)
                Text(Disclosure.tire).font(.caption).foregroundStyle(Brand.magenta)
                HStack {
                    Button("Miata 25.0 ASSUMED") { assumedTireSize = ToeMath.assumedPreset(for: "miata") }
                    Button("Silverado 33.0 ASSUMED") { assumedTireSize = ToeMath.assumedPreset(for: "silverado") }
                    Button("C300 26.0 ASSUMED") { assumedTireSize = ToeMath.assumedPreset(for: "c300") }
                }.font(.caption2).buttonStyle(.bordered).tint(Brand.ink3)
                TextField("Front D override (blank = assumed)", value: $frontDiameterOverride, format: .number).keyboardType(.decimalPad)
                TextField("Rear D override (blank = assumed)", value: $rearDiameterOverride, format: .number).keyboardType(.decimalPad)
                Text("Positive Δ (R − F) means toe-in under this convention. Tape and D units must match.")
                    .font(.caption).foregroundStyle(Brand.muted)
            }

            ForEach([Axle.front, .rear], id: \.self) { axle in
                Section(axle == .front ? "2 · Front tapes" : "3 · Rear tapes") {
                    TextField("Front tape F (\(unit))", value: axle == .front ? $frontF : $rearF, format: .number)
                        .keyboardType(.decimalPad)
                    TextField("Rear tape R (\(unit))", value: axle == .front ? $frontR : $rearR, format: .number)
                        .keyboardType(.decimalPad)
                    if let r = result(axle) {
                        HStack(spacing: 8) {
                            ValueReadout(label: "Δ \(unit)", value: String(format: "%.1f", r.delta), accent: Brand.cyan)
                            ValueReadout(label: "PER WHEEL °", value: String(format: "%.1f", r.perWheelDegrees), accent: Brand.acid)
                            ValueReadout(label: "TOTAL °", value: String(format: "%.1f", r.totalDegrees), accent: Brand.acid)
                        }
                        let prov = r.diameterAssumed ? Provenance.toeAssumed : Provenance.toeMeasuredDiameter
                        ProvenanceBadge(text: prov.label)
                        Text("D = \(String(format: "%.1f", r.diameter)) \(unit) (\(r.diameterAssumed ? "ASSUMED — not factory-verified" : "user override")).")
                            .font(.caption).foregroundStyle(Brand.muted)
                        if !valid(axle) {
                            Text("Sanity check failed: |R − F| exceeds half the diameter. Check the tapes.")
                                .font(.caption).foregroundStyle(Brand.magenta)
                        }
                    } else {
                        Text("Enter positive tapes and a usable D. No value is invented if inputs are missing.")
                            .font(.caption).foregroundStyle(Brand.muted)
                    }
                }
            }

            Section("4 · Method note") {
                Text("per-wheel ≈ atan(Δ / 2D); total ≈ 2 × per-wheel, rounded to 0.1°. Assumes a taut tape across like-side sidewalls and symmetric left/right toe. Sidewall bulge, tape sag, camber and asymmetry are not modelled.")
                    .font(.caption).foregroundStyle(Brand.muted)
                Text(Disclosure.toe).font(.caption).foregroundStyle(Brand.text)
            }

            Section("5 · Save") {
                TextField("Vehicle name", text: $vehicleName)
                Button("Save local session") {
                    guard let f = result(.front) else { return }
                    store.addSession(AlignmentSession(vehicleName: vehicleName,
                                                      assumedTireSize: assumedTireSize,
                                                      toe: f,
                                                      notes: "Toe \(unit). Rear: " +
                                                        (result(.rear).map { "per \($0.perWheelDegrees)°, total \($0.totalDegrees)°" } ?? "not captured") +
                                                        ". D assumed: \(f.diameterAssumed)"))
                    message = "Saved on this iPhone only."
                }
                .buttonStyle(.borderedProminent).tint(Brand.acid).disabled(vehicleName.isEmpty)
                if !message.isEmpty { Text(message).font(.caption).foregroundStyle(Brand.acid) }
            }

            Section { DisclaimerFooter() }
        }
        .navigationTitle("Toe plates")
    }
}
