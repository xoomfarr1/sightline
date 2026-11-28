import SwiftUI
import Foundation

/// Camber from REAL CoreMotion gravity + caster from a ±20° steer sweep.
/// No simulated readouts. No toe computed here. No factory targets claimed.
struct MeasureView: View {
    @EnvironmentObject private var motion: MotionManager
    @EnvironmentObject private var store: SessionStore

    private let corners = ["FL", "FR", "RL", "RR"]
    private let wheels = ["13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "24"]

    @State private var vehicleName = ""
    @State private var wheel = "16"
    @State private var checks = [false, false, false]
    @State private var selectedCorner = 0
    @State private var cornerValues: [String: Double] = [:]
    @State private var flipValue: Double?
    @State private var casterPlus: Double?
    @State private var casterMinus: Double?
    @State private var steer: Double = 20
    @State private var message = ""

    private var settled: Double? {
        Calibration.settledValue(Array(motion.recentSamples.suffix(20)), tolerance: 0.3)
    }
    private var canProceed: Bool {
        checks.allSatisfy { $0 } && motion.isAvailable && settled != nil
    }
    private var flipDelta: Double? {
        guard let flipValue, cornerValues.count == 4 else { return nil }
        let mean = cornerValues.values.reduce(0, +) / 4
        return MathUtil.rounded1(abs(flipValue - mean))
    }
    private var caster: Double? {
        guard let casterPlus, let casterMinus else { return nil }
        return Calibration.casterEstimate(camberAtPlusSteer: casterPlus,
                                          camberAtMinusSteer: casterMinus,
                                          steerAngleDegrees: steer)
    }

    var body: some View {
        Form {
            Section("1 · Setup check (user attested, not measured)") {
                TextField("Vehicle name", text: $vehicleName)
                AttestationRow(title: "Parking surface is level",
                               detail: "A sloped driveway skews camber and caster.",
                               value: $checks[0])
                AttestationRow(title: "Phone seated flat on the rigid mount",
                               detail: "Camera bump fully seated, no magnets touching.",
                               value: $checks[1])
                AttestationRow(title: "Wheel clean and free to turn",
                               detail: "Brake dust and a stuck wheel spoil the sweep.",
                               value: $checks[2])
            }

            Section("2 · Fit the arm") {
                Picker("Wheel diameter (in)", selection: $wheel) {
                    ForEach(wheels, id: \.self) { Text($0 + "\"") .tag($0) }
                }
                Text("Extension figures are geometry guides, not certified tolerances. Above 22\" use extension collars.")
                    .font(.caption).foregroundStyle(Brand.muted)
            }

            Section("3 · Live camber — gravity estimate") {
                if !motion.isAvailable {
                    Text(motion.errorMessage ?? "Sensors unavailable. No reading will be produced.")
                        .foregroundStyle(Brand.magenta)
                } else {
                    HStack(spacing: 12) {
                        ValueReadout(label: "LIVE · °",
                                     value: motion.liveCamberDegrees.map { String(format: "%.1f", $0) } ?? "—",
                                     accent: Brand.cyan)
                        ValueReadout(label: "SETTLED · °",
                                     value: settled.map { String(format: "%.1f", $0) } ?? "—",
                                     accent: Brand.acid)
                    }
                    Text("Settle then lock a settled average — never a single jittery instant. Repeat spread is not accuracy.")
                        .font(.caption).foregroundStyle(Brand.muted)
                    Picker("Corner", selection: $selectedCorner) {
                        ForEach(0..<4, id: \.self) { Text(corners[$0]).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    Button("Lock \(corners[selectedCorner])") {
                        if let settled { cornerValues[corners[selectedCorner]] = settled }
                    }
                    .buttonStyle(.borderedProminent).tint(Brand.acid)
                    .disabled(!canProceed)
                    Button("Retake this corner") { cornerValues.removeValue(forKey: corners[selectedCorner]) }
                        .foregroundStyle(Brand.magenta)
                }
            }

            Section("4 · 180° flip check") {
                Text("Flip the mount on the same spot, settle, then record the flipped reading. A large delta suggests an unstable cradle reference.")
                    .font(.caption).foregroundStyle(Brand.muted)
                TextField("Flipped camber (°)", value: $flipValue, format: .number)
                    .keyboardType(.decimalPad)
                if let flipDelta {
                    Text("Flip delta: \(String(format: "%.1f", flipDelta))° — heuristic limit 0.5° (unvalidated)")
                        .font(.caption).monospaced()
                        .foregroundStyle(flipDelta <= 0.5 ? Brand.acid : Brand.magenta)
                }
            }

            Section("5 · Caster sweep — APPROXIMATE / UNVALIDATED") {
                HStack {
                    TextField("Camber at +steer (°)", value: $casterPlus, format: .number).keyboardType(.decimalPad)
                    TextField("Camber at −steer (°)", value: $casterMinus, format: .number).keyboardType(.decimalPad)
                }
                TextField("Steer angle (±°)", value: $steer, format: .number).keyboardType(.decimalPad)
                if let caster {
                    ValueReadout(label: "CASTER ESTIMATE · °", value: String(format: "%.1f", caster), accent: Brand.cyan)
                }
                ProvenanceBadge(text: "CASTER · APPROXIMATE · UNVALIDATED · NOT A RACK READING")
                Text(Disclosure.caster).font(.caption).foregroundStyle(Brand.muted)
            }

            Section("Results") {
                ForEach(corners, id: \.self) { corner in
                    HStack {
                        Text(corner).monospaced().foregroundStyle(Brand.text)
                        Spacer()
                        Text(cornerValues[corner].map { String(format: "%.1f°", $0) } ?? "—")
                            .monospaced().foregroundStyle(Brand.text)
                    }
                }
                ProvenanceBadge(text: "CAMBER ESTIMATE · GRAVITY · NO ACCURACY CLAIM")
                Button("Save local session") { save() }
                    .buttonStyle(.borderedProminent).tint(Brand.acid)
                    .disabled(vehicleName.isEmpty || cornerValues.count != 4)
                if !message.isEmpty { Text(message).font(.caption).foregroundStyle(Brand.acid) }
            }

            Section { DisclaimerFooter() }
        }
        .navigationTitle("Measure")
        .onAppear { motion.prepare(); motion.startStreaming() }
        .onDisappear { motion.stopStreaming() }
    }

    private func save() {
        store.addSession(AlignmentSession(vehicleName: vehicleName,
                                          assumedTireSize: nil,
                                          camberCorners: cornerValues,
                                          casterApproximate: caster,
                                          notes: "Wheel \(wheel)\"; flip delta \(flipDelta.map { String($0) } ?? "n/a")°"))
        message = "Saved on this iPhone only."
    }
}
