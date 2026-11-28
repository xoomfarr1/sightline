import Foundation

/// Toe from toe-plates tape geometry — a direct port of the static prototype's
/// `effectiveDiameter` / `tapeCalc` / `tapeValid` functions.
///
/// Convention: a taut tape spans like-side sidewalls at the front (F) and rear (R)
/// of the same tire pair, separated by tire diameter D. Positive delta (R − F)
/// means toe-in under this convention. Tape units and D units MUST match.
///
/// Not modelled: sidewall bulge, tape sag, camber, left/right asymmetry.
/// Result is an estimate in 0.1° steps, NOT a rack-certified alignment.
/// NO phone yaw is used here, and no two-phone swap is involved.
enum ToeMath {
    struct TapeInputs {
        let frontTape: Double
        let rearTape: Double
        let diameterOverride: Double?
        let assumedDiameter: Double?

        init(frontTape: Double, rearTape: Double,
             diameterOverride: Double? = nil, assumedDiameter: Double? = nil) {
            self.frontTape = frontTape
            self.rearTape = rearTape
            self.diameterOverride = diameterOverride
            self.assumedDiameter = assumedDiameter
        }
    }

    struct ToeResult: Equatable, Codable {
        let delta: Double             // rounded to 0.1, R − F, same units as D
        let perWheelDegrees: Double   // rounded to 0.1
        let totalDegrees: Double      // rounded to 0.1
        let diameter: Double          // effective D used
        let diameterAssumed: Bool     // true when D came from the ASSUMED preset
    }

    /// Explicit override wins; otherwise the ASSUMED size; otherwise unavailable.
    static func effectiveDiameter(override: Double?, assumed: Double?) -> (value: Double, assumed: Bool) {
        if let o = override, MathUtil.isValid(o), o > 0 { return (o, false) }
        if let a = assumed, MathUtil.isValid(a), a > 0 { return (a, true) }
        return (0, false)
    }

    /// per-wheel ≈ atan(Δ / (2D)) in degrees; total ≈ 2 × per-wheel.
    /// Returns nil for any missing/non-positive input — never a fabricated number.
    static func tapeCalc(_ inputs: TapeInputs) -> ToeResult? {
        let dInfo = effectiveDiameter(override: inputs.diameterOverride,
                                      assumed: inputs.assumedDiameter)
        let d = dInfo.value
        guard MathUtil.isValid(d), d > 0,
              MathUtil.isValid(inputs.frontTape), inputs.frontTape > 0,
              MathUtil.isValid(inputs.rearTape), inputs.rearTape > 0 else { return nil }

        let delta = MathUtil.rounded1(inputs.rearTape - inputs.frontTape)
        let perRadians = atan(delta / (2 * d))
        let perDegrees = perRadians * 180 / .pi
        return ToeResult(
            delta: delta,
            perWheelDegrees: MathUtil.rounded1(perDegrees),
            totalDegrees: MathUtil.rounded1(perDegrees * 2),
            diameter: d,
            diameterAssumed: dInfo.assumed
        )
    }

    /// Sanity gate from the prototype: |R − F| may not exceed half the diameter.
    static func tapesValid(_ inputs: TapeInputs) -> Bool {
        let d = effectiveDiameter(override: inputs.diameterOverride,
                                  assumed: inputs.assumedDiameter).value
        guard MathUtil.isValid(d), d > 0,
              MathUtil.isValid(inputs.frontTape), inputs.frontTape > 0,
              MathUtil.isValid(inputs.rearTape), inputs.rearTape > 0 else { return false }
        return abs(inputs.rearTape - inputs.frontTape) <= d * 0.5
    }

    /// ASSUMED placeholders carried over from the prototype. NOT factory-verified.
    static func assumedPreset(for key: String) -> Double? {
        ["miata": 25.0, "silverado": 33.0, "c300": 26.0][key.lowercased()]
    }
}
