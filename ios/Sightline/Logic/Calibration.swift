import Foundation

/// Calibration / repeatability / caster helpers ported from the static prototype.
/// All thresholds in here are HEURISTIC and UNVALIDATED — they are workflow gates,
/// not accuracy or safety certifications.
enum Calibration {

    // MARK: - Settled-window capture (repeatability, not accuracy)

    /// Hold still, average a window, and lock only when its spread is small.
    /// A settled average is used instead of a single jittery instant.
    static func settledValue(_ samples: [Double],
                             tolerance: Double,
                             minimumSamples: Int = 8) -> Double? {
        guard samples.count >= minimumSamples,
              samples.allSatisfy(MathUtil.isValid) else { return nil }
        let spread = (samples.max() ?? 0) - (samples.min() ?? 0)
        guard spread <= tolerance else { return nil }
        return MathUtil.rounded1(samples.reduce(0, +) / Double(samples.count))
    }

    // MARK: - Single-phone zero / 30-second drift decision

    struct DriftDecision: Equatable {
        let maxAbsDegrees: Double
        let meanAbsDegrees: Double
        let zeroDegrees: Double?
        let sampleCount: Int
        let go: Bool
    }

    /// Prototype rule: requires a locked zero and exactly 30 samples;
    /// go when round1(max |drift|) <= 0.25°. Heuristic, not a validated tolerance.
    static func driftDecision(samples: [Double],
                              zeroLocked: Bool,
                              zeroDegrees: Double? = nil,
                              threshold: Double = 0.25) -> DriftDecision? {
        guard zeroLocked, samples.count == 30,
              samples.allSatisfy(MathUtil.isValid) else { return nil }
        let maxAbs = samples.map(abs).max() ?? 0
        let meanAbs = samples.map(abs).reduce(0, +) / Double(samples.count)
        let maxRounded = MathUtil.rounded1(maxAbs)
        return DriftDecision(
            maxAbsDegrees: maxRounded,
            meanAbsDegrees: MathUtil.rounded1(meanAbs),
            zeroDegrees: zeroDegrees,
            sampleCount: samples.count,
            go: maxRounded <= threshold
        )
    }

    // MARK: - Mount bench (five refits + flip + flex)

    struct MountVerdict: Equatable {
        let spread: Double
        let mean: Double
        let flipDelta: Double
        let flexDelta: Double
        let pass: Bool
        let warn: Bool
    }

    /// Prototype thresholds: pass spread<=0.4, flip<=0.5, flex<=0.3 (degrees);
    /// warn band spread<=0.8, flip<=0.9, flex<=0.6. Prototype heuristic only.
    static func mountVerdict(fiveRefits: [Double], flip: Double?, flex: Double?) -> MountVerdict? {
        guard fiveRefits.count == 5, fiveRefits.allSatisfy(MathUtil.isValid),
              let flip = flip, MathUtil.isValid(flip),
              let flex = flex, MathUtil.isValid(flex) else { return nil }
        let spread = MathUtil.rounded1((fiveRefits.max() ?? 0) - (fiveRefits.min() ?? 0))
        let mean = fiveRefits.reduce(0, +) / Double(fiveRefits.count)
        let flipDelta = MathUtil.rounded1(abs(flip - mean))
        let flexDelta = MathUtil.rounded1(abs(flex - mean))
        let pass = spread <= 0.4 && flipDelta <= 0.5 && flexDelta <= 0.3
        let warn = !pass && spread <= 0.8 && flipDelta <= 0.9 && flexDelta <= 0.6
        return MountVerdict(spread: spread,
                            mean: MathUtil.rounded1(mean),
                            flipDelta: flipDelta,
                            flexDelta: flexDelta,
                            pass: pass,
                            warn: warn)
    }

    // MARK: - Camber estimate from gravity (CoreMotion input)

    /// Sign convention: iPhone screen-up on the rigid mount, device X axis across
    /// the wheel; returns the roll of that axis from horizontal in degrees.
    /// This convention MUST be confirmed on a real car before it means anything.
    /// It is an estimate from gravity, not a certified angle.
    static func camberEstimate(gravityX: Double, gravityZ: Double) -> Double? {
        guard MathUtil.isValid(gravityX), MathUtil.isValid(gravityZ) else { return nil }
        let magnitude = hypot(gravityX, gravityZ)
        guard magnitude > 0.5 else { return nil } // no usable gravity vector
        return MathUtil.rounded1(atan2(gravityX, -gravityZ) * 180 / .pi)
    }

    // MARK: - Caster from ±steer camber change (APPROXIMATE, UNVALIDATED)

    /// Simplified kinematic approximation:
    ///   camber(θ) ≈ atan(tan(caster) · sin θ)
    /// so with symmetric ±θ steer stops:
    ///   caster ≈ atan( tan((c+ − c−)/2) / sin θ ).
    /// Assumes symmetric steer, a rigid mount datum, and no bump steer or compliance.
    /// NOT a rack caster reading. Always display with the "approximate / unvalidated" tag.
    static func casterEstimate(camberAtPlusSteer: Double,
                               camberAtMinusSteer: Double,
                               steerAngleDegrees: Double) -> Double? {
        guard MathUtil.isValid(camberAtPlusSteer), MathUtil.isValid(camberAtMinusSteer),
              MathUtil.isValid(steerAngleDegrees) else { return nil }
        let steer = steerAngleDegrees * .pi / 180
        let sine = sin(steer)
        guard abs(sine) > 1e-6 else { return nil }
        let halfDelta = ((camberAtPlusSteer - camberAtMinusSteer) / 2) * .pi / 180
        let casterRadians = atan(tan(halfDelta) / sine)
        return MathUtil.rounded1(casterRadians * 180 / .pi)
    }
}
