import Foundation

/// Small numeric helpers shared by the measurement logic.
enum MathUtil {
    /// Prototype uses Math.round(v * 10) / 10 — 0.1° display steps, no implied extra precision.
    static func rounded1(_ value: Double) -> Double {
        (value * 10).rounded() / 10
    }

    static func clamp(_ value: Double, min low: Double, max high: Double) -> Double {
        Swift.min(Swift.max(value, low), high)
    }

    static func isValid(_ value: Double) -> Bool {
        value.isFinite
    }
}
