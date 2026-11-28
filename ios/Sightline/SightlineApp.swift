import SwiftUI

@main
@MainActor
struct SightlineApp: App {
    @StateObject private var store = SessionStore()
    @StateObject private var motion = MotionManager()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .environmentObject(motion)
                .preferredColorScheme(.dark)
        }
    }
}
