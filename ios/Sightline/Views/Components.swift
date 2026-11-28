import SwiftUI

/// Small shared UI pieces. Semantic colours come only from Brand tokens.
struct ProvenanceBadge: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.caption2.weight(.semibold))
            .monospaced()
            .foregroundStyle(Brand.magenta)
            .padding(.horizontal, 8).padding(.vertical, 4)
            .background(Brand.magenta.opacity(0.12))
            .clipShape(RoundedRectangle(cornerRadius: 6))
            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Brand.magenta.opacity(0.5), lineWidth: 1))
    }
}

struct DisclaimerFooter: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(Disclosure.notARack)
                .font(.caption)
                .foregroundStyle(Brand.muted)
            Text("Sightline is an approved product name. No trademark clearance has been performed.")
                .font(.caption2)
                .foregroundStyle(Brand.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(Brand.ink2)
        .clipShape(RoundedRectangle(cornerRadius: 10))
    }
}

struct SectionTitle: View {
    let title: String
    let detail: String
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.headline).foregroundStyle(Brand.text)
            Text(detail).font(.caption).foregroundStyle(Brand.muted)
        }
    }
}

struct AttestationRow: View {
    let title: String
    let detail: String
    @Binding var value: Bool
    var body: some View {
        Toggle(isOn: $value) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline).foregroundStyle(Brand.text)
                Text(detail).font(.caption2).foregroundStyle(Brand.muted)
            }
        }
        .tint(Brand.acid)
        .padding(.vertical, 4)
    }
}

struct ValueReadout: View {
    let label: String
    let value: String
    let accent: Color
    var body: some View {
        VStack(spacing: 2) {
            Text(value).font(.system(.title, design: .monospaced, weight: .semibold)).foregroundStyle(accent)
            Text(label).font(.caption2).monospaced().foregroundStyle(Brand.muted)
        }
        .frame(maxWidth: .infinity)
        .padding(12)
        .background(Brand.ink3)
        .clipShape(RoundedRectangle(cornerRadius: 10))
    }
}
