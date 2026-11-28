import Foundation

/// Where a number came from. Every displayed measurement carries one of these so
/// a user can never mistake a provisional/assumed value for a factory or rack value.
struct Provenance: Codable, Hashable {
    enum Source: String, Codable {
        case coreMotionGravity   // camber estimate from accelerometer/gravity
        case toePlatesTape       // tape distances + diameter, no yaw
        case steerSweep          // caster estimate, approximate/unvalidated
        case userTarget          // provisional user-entered spec, not factory
        case driftDecision       // repeatability/stability heuristic
    }

    let source: Source
    let label: String
    let assumedTireSize: Bool
    let factoryVerified: Bool   // always false in this build — by design

    static let camber = Provenance(source: .coreMotionGravity,
                                   label: "CAMBER ESTIMATE · GRAVITY · NO ACCURACY CLAIM",
                                   assumedTireSize: false, factoryVerified: false)
    static let toeAssumed = Provenance(source: .toePlatesTape,
                                       label: "TOE PLATES · ESTIMATE · ASSUMED D · NOT FACTORY-VERIFIED",
                                       assumedTireSize: true, factoryVerified: false)
    static let toeMeasuredDiameter = Provenance(source: .toePlatesTape,
                                                label: "TOE PLATES · ESTIMATE · USER DIAMETER · NOT RACKED",
                                                assumedTireSize: false, factoryVerified: false)
    static let caster = Provenance(source: .steerSweep,
                                   label: "CASTER · APPROXIMATE · UNVALIDATED",
                                   assumedTireSize: false, factoryVerified: false)
    static let userTarget = Provenance(source: .userTarget,
                                       label: "USER TARGET · PROVISIONAL · NOT FACTORY-VERIFIED",
                                       assumedTireSize: false, factoryVerified: false)
    static let drift = Provenance(source: .driftDecision,
                                  label: "REPEATABILITY HEURISTIC · UNVALIDATED",
                                  assumedTireSize: false, factoryVerified: false)
}

/// A locally stored session. `isSimulated` must always be false for real captures;
/// it exists only so an imported/demo record could never be silently presented as field data.
struct AlignmentSession: Codable, Identifiable, Hashable {
    let id: UUID
    let createdAt: Date
    let vehicleName: String
    let assumedTireSize: Double?
    let camberCorners: [String: Double]   // FL, FR, RL, RR — empty if not measured
    let toe: ToeMath.ToeResult?
    let casterApproximate: Double?
    let notes: String
    let isSimulated: Bool
    let schemaVersion: Int

    init(id: UUID = UUID(),
         createdAt: Date = Date(),
         vehicleName: String,
         assumedTireSize: Double?,
         camberCorners: [String: Double] = [:],
         toe: ToeMath.ToeResult? = nil,
         casterApproximate: Double? = nil,
         notes: String = "",
         isSimulated: Bool = false,
         schemaVersion: Int = 1) {
        self.id = id
        self.createdAt = createdAt
        self.vehicleName = vehicleName
        self.assumedTireSize = assumedTireSize
        self.camberCorners = camberCorners
        self.toe = toe
        self.casterApproximate = casterApproximate
        self.notes = notes
        self.isSimulated = isSimulated
        self.schemaVersion = schemaVersion
    }
}
