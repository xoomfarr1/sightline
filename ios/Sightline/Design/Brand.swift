import SwiftUI

/// Inherited brand tokens. Exact hex values from the static prototype — do not re-tint.
enum Brand {
    static let ink     = Color(hex: 0x0D0E10)
    static let ink2    = Color(hex: 0x12161B)
    static let ink3    = Color(hex: 0x171C22)
    static let line    = Color(hex: 0x26313A)
    static let text    = Color(hex: 0xEEF3F5)
    static let muted   = Color(hex: 0xA9B9C4)
    static let acid    = Color(hex: 0xA3E04C) // primary / pass / active
    static let cyan    = Color(hex: 0x31E4FF) // focus / live sensor
    static let magenta = Color(hex: 0xFF4FD8) // attention / out-of-spec
}

extension Color {
    init(hex: UInt32) {
        self.init(
            .sRGB,
            red:   Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue:  Double(hex & 0xFF) / 255,
            opacity: 1
        )
    }
}

/// Honest disclosure strings reused across the app so the wording cannot drift.
enum Disclosure {
    static let notARack = "A phone-based check is a DIY reference aid for comparison and tuning. It is not a substitute for a professional alignment rack. Verify safety-critical or persistent-pull cases with a qualified shop."
    static let camber = "Camber is an estimate from the phone's gravity sensor on a rigid wheel mount. No accuracy figure is claimed."
    static let caster = "Caster is a simplified steer-sweep estimate. APPROXIMATE — UNVALIDATED. It is not a rack caster reading."
    static let toe = "Every toe value comes from your front/rear tape distances and tire diameter (toe plates). Phone yaw is not used as a toe measurement in single-device mode."
    static let tire = "ASSUMED tire size — NOT FACTORY-VERIFIED. Override with the real sidewall diameter whenever you know it."
    static let twoPhone = "Two-phone swap mode is dormant framework only. It is not available in this app."
}
