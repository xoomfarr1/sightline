import Foundation
import CoreMotion

/// Real CoreMotion input. There are NO simulated/synthetic readings in this build.
/// One iPhone active. If sensors are unavailable we fail clearly and give no number.
@MainActor
final class MotionManager: ObservableObject {
    @Published private(set) var isAvailable = false
    @Published private(set) var authorizationNote = "Not requested"
    @Published private(set) var liveCamberDegrees: Double?
    @Published private(set) var gravityMagnitude: Double = 0
    @Published private(set) var errorMessage: String?
    @Published private(set) var recentSamples: [Double] = []

    private let motion = CMMotionManager()
    private let activity = CMMotionActivityManager()
    private let updateQueue = OperationQueue()
    private var streaming = false

    /// Motion activity authorization is requested for transparency even though raw
    /// device motion itself does not require it. Fails closed with a clear reason.
    func prepare() {
        guard motion.isDeviceMotionAvailable else {
            errorMessage = "Device motion is not available on this iPhone. No reading will be produced."
            isAvailable = false
            return
        }
        isAvailable = true
        guard CMMotionActivityManager.isActivityAvailable() else {
            authorizationNote = "Motion activity history unavailable on this device"
            return
        }
        activity.requestAuthorization { [weak self] status in
            Task { @MainActor in
                switch status {
                case .authorized: self?.authorizationNote = "Motion access authorized"
                case .denied: self?.authorizationNote = "Motion access denied — no reading will be produced"
                case .restricted: self?.authorizationNote = "Motion access restricted"
                @unknown default: self?.authorizationNote = "Motion access unknown"
                }
            }
        }
    }

    func startStreaming() {
        guard isAvailable, !streaming else { return }
        motion.deviceMotionUpdateInterval = 1.0 / 20.0
        streaming = true
        motion.startDeviceMotionUpdates(to: updateQueue) { [weak self] data, error in
            guard let data, error == nil else { return }
            let camber = Calibration.camberEstimate(gravityX: data.gravity.x,
                                                    gravityZ: data.gravity.z)
            let magnitude = sqrt(data.gravity.x * data.gravity.x +
                                 data.gravity.y * data.gravity.y +
                                 data.gravity.z * data.gravity.z)
            Task { @MainActor in
                guard let self, self.streaming else { return }
                self.gravityMagnitude = magnitude
                guard let camber else { return }
                self.liveCamberDegrees = camber
                self.recentSamples.append(camber)
                if self.recentSamples.count > 60 { self.recentSamples.removeFirst() }
            }
        }
    }

    func stopStreaming() {
        streaming = false
        motion.stopDeviceMotionUpdates()
    }

    /// Captures 30 one-second camber deltas from the locked zero for the drift
    /// decision test. This is a STABILITY test only — it never derives toe.
    func captureDrift(zeroDegrees: Double,
                      completion: @escaping ([Double]) -> Void) {
        var samples: [Double] = []
        let needed = 30
        Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { timer in
            Task { @MainActor in
                if let live = self.liveCamberDegrees {
                    samples.append(live - zeroDegrees)
                }
                if samples.count >= needed {
                    timer.invalidate()
                    completion(Array(samples.prefix(needed)))
                }
            }
        }
    }

    deinit { motion.stopDeviceMotionUpdates() }
}
