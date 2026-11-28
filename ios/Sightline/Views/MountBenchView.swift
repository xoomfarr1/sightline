import SwiftUI
import Foundation

/// Five refits + flip + flex. Thresholds are prototype heuristics — unvalidated.
struct MountBenchView: View {
    @State private var five: [Double?] = Array(repeating: nil, count: 5)
    @State private var flip: Double?
    @State private var flex: Double?

    private var values: [Double]? {
        let compacted = five.compactMap { $0 }
        return compacted.count == 5 ? compacted : nil
    }
    private var verdict: Calibration.MountVerdict? {
        guard let values else { return nil }
        return Calibration.mountVerdict(fiveRefits: values, flip: flip, flex: flex)
    }

    var body: some View {
        Form {
            Section("Bench repeatability — heuristic, not certification") {
                Text("Remove and re-seat the rigid mount five times. Settle each, then record the value. Compare a flipped fit and a light flex trial against the five-refit mean.")
                    .font(.caption).foregroundStyle(Brand.muted)
                ForEach(0..<5, id: \.self) { i in
                    TextField("Refit \(i + 1) (°)", value: $five[i], format: .number).keyboardType(.decimalPad)
                }
                TextField("Flip trial (°)", value: $flip, format: .number).keyboardType(.decimalPad)
                TextField("Flex trial (°)", value: $flex, format: .number).keyboardType(.decimalPad)
            }

            Section("Verdict") {
                if let v = verdict {
                    HStack(spacing: 8) {
                        ValueReadout(label: "SPREAD °", value: String(format: "%.1f", v.spread), accent: Brand.cyan)
                        ValueReadout(label: "FLIP Δ °", value: String(format: "%.1f", v.flipDelta), accent: Brand.cyan)
                        ValueReadout(label: "FLEX Δ °", value: String(format: "%.1f", v.flexDelta), accent: Brand.cyan)
                    }
                    Text(v.pass ? "WITHIN PROTOTYPE BAND" : (v.warn ? "WARN BAND" : "OUTSIDE PROTOTYPE BAND"))
                        .font(.headline.monospaced())
                        .foregroundStyle(v.pass ? Brand.acid : Brand.magenta)
                    Text("Mean \(String(format: "%.1f", v.mean))°. Pass: spread ≤ 0.4°, flip ≤ 0.5°, flex ≤ 0.3°. Warn: ≤ 0.8° / 0.9° / 0.6°.")
                        .font(.caption).foregroundStyle(Brand.muted)
                } else {
                    Text("Enter all five refits, flip and flex to see a result. Nothing is fabricated for missing inputs.")
                        .font(.caption).foregroundStyle(Brand.muted)
                }
                ProvenanceBadge(text: "REPEATABILITY HEURISTIC · UNVALIDATED")
            }

            Section { DisclaimerFooter() }
        }
        .navigationTitle("Mount bench")
    }
}
