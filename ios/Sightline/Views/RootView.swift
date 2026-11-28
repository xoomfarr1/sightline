import SwiftUI

struct RootView: View {
    var body: some View {
        VStack(spacing: 0) {
            Text("DIY REFERENCE ONLY · NOT A RACK · NO FACTORY CLAIMS")
                .font(.caption2.weight(.bold))
                .monospaced()
                .foregroundStyle(Brand.magenta)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 6)
                .background(Brand.magenta.opacity(0.12))

            TabView {
                NavigationStack { MeasureView() }
                    .tabItem { Label("Measure", systemImage: "scope") }
                NavigationStack { ToePlatesView() }
                    .tabItem { Label("Toe plates", systemImage: "ruler") }
                NavigationStack { MountBenchView() }
                    .tabItem { Label("Bench", systemImage: "wrench.and.screwdriver") }
                NavigationStack { StabilityView() }
                    .tabItem { Label("Stability", systemImage: "waveform.path.ecg") }
                NavigationStack { SpecProfileView() }
                    .tabItem { Label("Profile", systemImage: "car.fill") }
                NavigationStack { HistoryView() }
                    .tabItem { Label("History", systemImage: "clock.arrow.circlepath") }
            }
            .tint(Brand.acid)
        }
        .background(Brand.ink.ignoresSafeArea())
    }
}
