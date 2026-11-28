import SwiftUI
import Foundation

/// The "yaw decision" wizard becomes an honest 30-second STABILITY test.
/// It is a go/no-go workflow gate — it does NOT derive toe and does NOT
/// claim a phone-established straight datum. Two-phone swap stays dormant.
struct StabilityView: View {
    @EnvironmentObject private var motion: MotionManager
    @State private var zeroLocked = false
    @State private var zeroValue: Double?
    @State private var isCapturing = false
    @State private var captured: [Double]?

    private var decision: Calibration.DriftDecision? {
        guard let captured else { return nil }
        return Calibration.driftDecision(samples: captured,
                                         zeroLocked: zeroLocked,
                                         zeroDegrees: zeroValue)
    }

    var body: some View {
        Form {
            Section("Single-phone drift / stability decision") {
                Text("Lock a settled zero, then hold the phone still for 30 one-second samples. Rule: round(max |drift|) ≤ 0.25°. This is a heuristic, not a calibrated tolerance.")
                    .font(.caption).foregroundStyle(Brand.muted)
                if let zero = zeroValue {
                    Text("Locked zero: \(String(format: "%.1f", zero))°").monospaced().foregroundStyle(Brand.acid)
                } else {
                    Text("No zero locked — no decision is produced.").font(.caption).foregroundStyle(Brand.magenta)
                }
                Button("Lock live reading as zero") {
                    zeroValue = motion.liveCamberDegrees
                    if zeroValue != nil { zeroLocked = true }
                }
                .buttonStyle(.bordered).tint(Brand.cyan)
                .disabled(motion.liveCamberDegrees == nil)

                Button(isCapturing ? "Capturing 30 s…" : "Start 30 s drift capture") {
                    guard let zeroValue, !isCapturing else { return }
                    isCapturing = true
                    motion.captureDrift(zeroDegrees: zeroValue) { samples in
                        captured = samples
                        isCapturing = false
                    }
                }
                .buttonStyle(.borderedProminent).tint(Brand.acid)
                .disabled(zeroValue == nil || isCapturing || !motion.isAvailable)
            }

            Section("Decision") {
                if let d = decision {
                    HStack(spacing: 8) {
                        ValueReadout(label: "MAX |DRIFT| °", value: String(format: "%.1f", d.maxAbsDegrees), accent: Brand.cyan)
                        ValueReadout(label: "MEAN |DRIFT| °", value: String(format: "%.1f", d.meanAbsDegrees), accent: Brand.cyan)
                    }
                    Text(d.go ? "GO (heuristic)" : "NO-GO (heuristic)")
                        .font(.headline.monospaced())
                        .foregroundStyle(d.go ? Brand.acid : Brand.magenta)
                } else {
                    Text("Complete the capture to see a decision.")
                        .font(.caption).foregroundStyle(Brand.muted)
                }
                ProvenanceBadge(text: "REPEATABILITY HEURISTIC · UNVALIDATED")
            }

            Section("Boundaries") {
                Text("Toe is NOT inferred from phone yaw in single-device mode. Use the Toe plates task for tape-derived toe.")
                    .font(.caption).foregroundStyle(Brand.text)
                Text(Disclosure.twoPhone).font(.caption).foregroundStyle(Brand.muted)
            }

            Section { DisclaimerFooter() }
        }
        .navigationTitle("Stability test")
        .onAppear { motion.prepare(); motion.startStreaming() }
        .onDisappear { motion.stopStreaming() }
    }
}
