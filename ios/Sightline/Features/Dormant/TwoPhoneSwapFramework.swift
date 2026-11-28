// DORMANT FRAMEWORK ONLY — COMPILED OUT BY DEFAULT.
//
// Wrapped in an opt-in compilation flag so it has NO UI entry point, NO runtime
// behaviour, and NO shipping surface. This is a protocol skeleton for a future
// two-phone swap procedure. It must NOT be used to derive toe and must NOT be
// described as available or as evidence of toe accuracy. Zach's product reality:
// single iPhone active on a rigid wheel mount; two-phone swap = dormant framework.
//
// Never enable this without a validated swap procedure AND an honest specification
// of what the second device contributes.
#if SIGHTLINE_TWO_PHONE_EXPERIMENT

import Foundation

protocol TwoPhoneSwapTransport: AnyObject {
    func advertise(profileID: UUID) throws
    func connect(to profileID: UUID) throws
    func send(_ payload: Data) throws
    var onPayload: ((Data) -> Void)? { get set }
}

struct TwoPhoneSwapHandshake: Codable {
    let schemaVersion: Int
    let role: String        // "primary" / "secondary" — reserved, not implemented
    let deviceModel: String
    let createdAt: Date
    let caveat: String      // always: "DORMANT FRAMEWORK — no toe claim"
}

enum TwoPhoneSwapStatus {
    case dormant
    case unsupported
}

#endif
