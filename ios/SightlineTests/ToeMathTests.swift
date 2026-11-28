import XCTest
@testable import Sightline

/// Synthetic inputs used only to check the arithmetic. These are NOT field
/// measurements and are never presented as real car data.
final class ToeMathTests: XCTestCase {

    func testPerWheelAndTotalUseAtanOverTwiceDiameter() {
        let result = ToeMath.tapeCalc(.init(frontTape: 60, rearTape: 62, diameterOverride: 25))
        XCTAssertNotNil(result)
        XCTAssertEqual(result?.delta, 2.0)
        XCTAssertEqual(result?.perWheelDegrees, 2.3, accuracy: 0.05) // atan(2/50) = 2.2906°
        XCTAssertEqual(result?.totalDegrees, 4.6, accuracy: 0.05)
        XCTAssertFalse(result?.diameterAssumed ?? true)
    }

    func testZeroDeltaGivesZeroToe() {
        let result = ToeMath.tapeCalc(.init(frontTape: 60, rearTape: 60, diameterOverride: 25))
        XCTAssertEqual(result?.delta, 0)
        XCTAssertEqual(result?.perWheelDegrees, 0)
        XCTAssertEqual(result?.totalDegrees, 0)
    }

    func testNegativeDeltaIsToeOutUnderConvention() {
        let result = ToeMath.tapeCalc(.init(frontTape: 62, rearTape: 60, diameterOverride: 25))
        XCTAssertEqual(result?.delta, -2.0)
        XCTAssertEqual(result?.perWheelDegrees, -2.3, accuracy: 0.05)
        XCTAssertEqual(result?.totalDegrees, -4.6, accuracy: 0.05)
    }

    func testMillimetreInputsWorkWhenDiameterIsAlsoMillimetres() {
        let result = ToeMath.tapeCalc(.init(frontTape: 1500, rearTape: 1503, diameterOverride: 635))
        XCTAssertEqual(result?.delta, 3.0)
        XCTAssertEqual(result?.perWheelDegrees, 0.1, accuracy: 0.05)
        XCTAssertEqual(result?.totalDegrees, 0.3, accuracy: 0.05)
    }

    func testOverrideWinsOverAssumedDiameter() {
        let effective = ToeMath.effectiveDiameter(override: 26, assumed: 33)
        XCTAssertEqual(effective.value, 26)
        XCTAssertFalse(effective.assumed)
    }

    func testAssumedDiameterIsFlagged() {
        let effective = ToeMath.effectiveDiameter(override: nil, assumed: 33)
        XCTAssertEqual(effective.value, 33)
        XCTAssertTrue(effective.assumed)

        let result = ToeMath.tapeCalc(.init(frontTape: 60, rearTape: 62, assumedDiameter: 33))
        XCTAssertTrue(result?.diameterAssumed ?? false)
        XCTAssertEqual(result?.diameter, 33)
    }

    func testMissingInputsNeverFabricateANumber() {
        XCTAssertNil(ToeMath.tapeCalc(.init(frontTape: 0, rearTape: 62, diameterOverride: 25)))
        XCTAssertNil(ToeMath.tapeCalc(.init(frontTape: 60, rearTape: -1, diameterOverride: 25)))
        XCTAssertNil(ToeMath.tapeCalc(.init(frontTape: 60, rearTape: 62)))
        XCTAssertNil(ToeMath.tapeCalc(.init(frontTape: .nan, rearTape: 62, diameterOverride: 25)))
    }

    func testTapeSanityGateUsesHalfDiameter() {
        XCTAssertTrue(ToeMath.tapesValid(.init(frontTape: 60, rearTape: 72.5, diameterOverride: 25)))
        XCTAssertFalse(ToeMath.tapesValid(.init(frontTape: 60, rearTape: 72.6, diameterOverride: 25)))
    }

    func testAssumedPresetsAreTheDocumentedPlaceholders() {
        XCTAssertEqual(ToeMath.assumedPreset(for: "miata"), 25.0)
        XCTAssertEqual(ToeMath.assumedPreset(for: "silverado"), 33.0)
        XCTAssertEqual(ToeMath.assumedPreset(for: "c300"), 26.0)
        XCTAssertNil(ToeMath.assumedPreset(for: "unknown"))
    }
}
