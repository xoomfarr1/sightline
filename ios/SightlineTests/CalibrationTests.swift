import XCTest
@testable import Sightline

/// Synthetic vectors for the calibration heuristics. These exercise workflow
/// gates only; they are NOT accuracy validation and NOT rack comparisons.
final class CalibrationTests: XCTestCase {

    // MARK: - Settled window

    func testSettledValueAveragesAStableWindow() {
        let samples = [1.0, 1.05, 0.95, 1.02, 0.98, 1.01, 0.99, 1.0]
        XCTAssertEqual(Calibration.settledValue(samples, tolerance: 0.1, minimumSamples: 8), 1.0)
    }

    func testSettledValueRejectsJitterAndShortWindows() {
        XCTAssertNil(Calibration.settledValue([0.0, 0.5, 1.0, 0.2, 0.9, 0.1, 0.8, 0.3],
                                              tolerance: 0.2, minimumSamples: 8))
        XCTAssertNil(Calibration.settledValue([1.0, 1.0], tolerance: 0.1, minimumSamples: 8))
    }

    // MARK: - Drift decision

    func testDriftDecisionRequiresLockedZeroAndExactlyThirtySamples() {
        XCTAssertNil(Calibration.driftDecision(samples: Array(repeating: 0, count: 29), zeroLocked: true))
        XCTAssertNil(Calibration.driftDecision(samples: Array(repeating: 0, count: 30), zeroLocked: false))
        XCTAssertNotNil(Calibration.driftDecision(samples: Array(repeating: 0, count: 30), zeroLocked: true))
    }

    func testDriftDecisionAtHeuristicLimit() {
        let atLimit = Calibration.driftDecision(samples: Array(repeating: 0.25, count: 30), zeroLocked: true)
        XCTAssertEqual(atLimit?.maxAbsDegrees, 0.25)
        XCTAssertTrue(atLimit?.go ?? false)
        XCTAssertEqual(atLimit?.sampleCount, 30)
    }

    func testDriftDecisionAboveHeuristicLimitIsNoGo() {
        let over = Calibration.driftDecision(samples: Array(repeating: 0.26, count: 30), zeroLocked: true)
        XCTAssertEqual(over?.maxAbsDegrees, 0.3)
        XCTAssertFalse(over?.go ?? true)
    }

    func testDriftDecisionReportsMaxAndMeanSeparately() {
        var samples = Array(repeating: 0.0, count: 29)
        samples.append(0.3)
        let d = Calibration.driftDecision(samples: samples, zeroLocked: true, zeroDegrees: 1.2)
        XCTAssertEqual(d?.maxAbsDegrees, 0.3)
        XCTAssertEqual(d?.meanAbsDegrees, 0.0) // 0.3/30 = 0.01 → 0.0 at 0.1 steps
        XCTAssertEqual(d?.zeroDegrees, 1.2)
        XCTAssertFalse(d?.go ?? true)
    }

    // MARK: - Mount bench

    func testMountVerdictPassBand() {
        let v = Calibration.mountVerdict(fiveRefits: [0.0, 0.1, 0.2, 0.1, 0.0], flip: 0.6, flex: 0.4)
        XCTAssertEqual(v?.spread, 0.2)
        XCTAssertEqual(v?.flipDelta, 0.5)
        XCTAssertEqual(v?.flexDelta, 0.3)
        XCTAssertTrue(v?.pass ?? false)
        XCTAssertFalse(v?.warn ?? true)
    }

    func testMountVerdictWarnBand() {
        let v = Calibration.mountVerdict(fiveRefits: [0.0, 0.2, 0.4, 0.2, 0.0], flip: 0.9, flex: 0.16)
        XCTAssertFalse(v?.pass ?? true)
        XCTAssertTrue(v?.warn ?? false)
    }

    func testMountVerdictNeedsAllInputs() {
        XCTAssertNil(Calibration.mountVerdict(fiveRefits: [0, 0, 0, 0], flip: 0, flex: 0))
        XCTAssertNil(Calibration.mountVerdict(fiveRefits: [0, 0, 0, 0, 0], flip: nil, flex: 0))
    }

    // MARK: - Gravity camber and caster approximations

    func testCamberEstimateConvention() {
        XCTAssertEqual(Calibration.camberEstimate(gravityX: 0, gravityZ: -1), 0)
        XCTAssertEqual(Calibration.camberEstimate(gravityX: sin(10 * .pi / 180),
                                                  gravityZ: -cos(10 * .pi / 180)), 10.0, accuracy: 0.05)
        XCTAssertNil(Calibration.camberEstimate(gravityX: 0, gravityZ: 0))
    }

    func testCasterEstimateRecoversKnownApproximation() {
        let value = Calibration.casterEstimate(camberAtPlusSteer: 1.714,
                                               camberAtMinusSteer: -1.714,
                                               steerAngleDegrees: 20)
        XCTAssertEqual(value, 5.0, accuracy: 0.1) // approximate kinematic model, unvalidated
    }

    func testCasterEstimateRejectsZeroSteer() {
        XCTAssertNil(Calibration.casterEstimate(camberAtPlusSteer: 2, camberAtMinusSteer: -2,
                                               steerAngleDegrees: 0))
    }

    // MARK: - Honesty invariants

    func testProvenanceNeverClaimsFactoryVerification() {
        XCTAssertFalse(Provenance.camber.factoryVerified)
        XCTAssertFalse(Provenance.caster.factoryVerified)
        XCTAssertFalse(Provenance.userTarget.factoryVerified)
        XCTAssertTrue(Provenance.toeAssumed.assumedTireSize)
    }
}
