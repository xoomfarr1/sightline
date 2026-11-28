import Foundation

/// LOCAL-ONLY storage. Sessions and profiles are JSON files in Application Support.
/// No account, no network, no cloud, no analytics, no telemetry. Ever, in this build.
@MainActor
final class SessionStore: ObservableObject {
    @Published private(set) var sessions: [AlignmentSession] = []
    @Published private(set) var profiles: [VehicleProfile] = []
    @Published private(set) var lastError: String?

    private let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        e.dateEncodingStrategy = .iso8601
        return e
    }()
    private let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()

    private var directory: URL? {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)
            .first?.appendingPathComponent("Sightline", isDirectory: true)
    }
    private var sessionsURL: URL? { directory?.appendingPathComponent("sessions.json") }
    private var profilesURL: URL? { directory?.appendingPathComponent("profiles.json") }

    init() { load() }

    func load() {
        lastError = nil
        do {
            guard let dir = directory else { throw StoreError.noDirectory }
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            sessions = try read([AlignmentSession].self, from: sessionsURL) ?? []
            profiles = try read([VehicleProfile].self, from: profilesURL) ?? []
        } catch {
            lastError = "Local storage unavailable: \(error.localizedDescription)"
        }
    }

    func addSession(_ session: AlignmentSession) {
        guard !session.isSimulated else { return } // never persist a synthetic session as field data
        sessions.insert(session, at: 0)
        persistSessions()
    }

    func deleteSessions(atOffsets offsets: IndexSet) {
        sessions.remove(atOffsets: offsets)
        persistSessions()
    }

    func deleteSession(_ session: AlignmentSession) {
        sessions.removeAll { $0.id == session.id }
        persistSessions()
    }

    func addProfile(_ profile: VehicleProfile) {
        if let index = profiles.firstIndex(where: { $0.id == profile.id }) {
            profiles[index] = profile
        } else {
            profiles.append(profile)
        }
        persistProfiles()
    }

    /// Shareable export of the user's own records — a local share sheet, not an upload.
    func exportJSON() -> Data {
        let envelope = ExportEnvelope(schemaVersion: 1,
                                      exportedAt: Date(),
                                      disclaimer: Disclosure.notARack,
                                      sessions: sessions,
                                      profiles: profiles)
        return (try? encoder.encode(envelope)) ?? Data()
    }

    private struct ExportEnvelope: Codable {
        let schemaVersion: Int
        let exportedAt: Date
        let disclaimer: String
        let sessions: [AlignmentSession]
        let profiles: [VehicleProfile]
    }

    private enum StoreError: LocalizedError {
        case noDirectory
        var errorDescription: String? { "Application Support directory is unavailable." }
    }

    private func read<T: Decodable>(_ type: T.Type, from url: URL?) throws -> T? {
        guard let url, FileManager.default.fileExists(atPath: url.path) else { return nil }
        let data = try Data(contentsOf: url)
        return try decoder.decode(T.self, from: data)
    }

    private func persistSessions() {
        guard let url = sessionsURL else { return }
        do { try encoder.encode(sessions).write(to: url, options: .atomic) }
        catch { lastError = "Could not save session locally: \(error.localizedDescription)" }
    }

    private func persistProfiles() {
        guard let url = profilesURL else { return }
        do { try encoder.encode(profiles).write(to: url, options: .atomic) }
        catch { lastError = "Could not save profile locally: \(error.localizedDescription)" }
    }
}
