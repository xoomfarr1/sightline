import Foundation

/// Provenance-aware vehicle profile. Targets and tolerance are separate fields,
/// never merged into one verdict, and every field is a user-entered provisional
/// value. `nil` means UNKNOWN — never zero.
struct VehicleProfile: Codable, Identifiable, Hashable {
    let id: UUID
    var name: String
    var year: String
    var model: String
    var vin: String
    var assumedTireSize: Double?          // ASSUMED · NOT FACTORY-VERIFIED
    var frontCamberTarget: Double?
    var rearCamberTarget: Double?
    var camberTolerance: Double?
    var frontToeTarget: Double?
    var rearToeTarget: Double?
    var toeTolerance: Double?
    var casterTarget: Double?
    var axleLayout: String                // "independent" / "solid" / ""
    var specAcknowledged: Bool            // user accepts provisional / non-factory status

    init(id: UUID = UUID(), name: String = "", year: String = "", model: String = "",
         vin: String = "", assumedTireSize: Double? = nil,
         frontCamberTarget: Double? = nil, rearCamberTarget: Double? = nil,
         camberTolerance: Double? = nil, frontToeTarget: Double? = nil,
         rearToeTarget: Double? = nil, toeTolerance: Double? = nil,
         casterTarget: Double? = nil, axleLayout: String = "independent",
         specAcknowledged: Bool = false) {
        self.id = id
        self.name = name
        self.year = year
        self.model = model
        self.vin = vin
        self.assumedTireSize = assumedTireSize
        self.frontCamberTarget = frontCamberTarget
        self.rearCamberTarget = rearCamberTarget
        self.camberTolerance = camberTolerance
        self.frontToeTarget = frontToeTarget
        self.rearToeTarget = rearToeTarget
        self.toeTolerance = toeTolerance
        self.casterTarget = casterTarget
        self.axleLayout = axleLayout
        self.specAcknowledged = specAcknowledged
    }

    /// NO cross-source verdict is computed. Unknown targets render as "unknown — not zero".
    func displayTarget(_ value: Double?) -> String {
        guard let value else { return "unknown — not zero" }
        return String(format: "%.1f°", value)
    }
}

/// Optional example preset rows. These are PROVISIONAL / AFTERMARKET-style examples,
/// never factory-verified. Kept here only so the UI can label them honestly.
enum ProvisionalExample {
    static let silverado = "2003 Silverado 2500HD 4x4 — aftermarket target, NOT factory-verified"
    static let c300 = "2008 Mercedes C300 W204 — PROVISIONAL, ride-height dependent; no single fixed target"
    static let note = "EXAMPLE ONLY — do not treat as factory geometry."
}
