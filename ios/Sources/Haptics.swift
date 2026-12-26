import UIKit

/// Traduit `navigator.vibrate(durée)` ou `navigator.vibrate([durée, pause, durée…])`.
enum Haptics {
    static func play(_ pattern: [Double]) {
        var delay = 0.0
        for (index, ms) in pattern.prefix(20).enumerated() {
            if index.isMultiple(of: 2), ms > 0 {
                DispatchQueue.main.asyncAfter(deadline: .now() + delay / 1000) {
                    UIImpactFeedbackGenerator(style: style(ms)).impactOccurred()
                }
            }
            delay += ms
        }
    }

    private static func style(_ ms: Double) -> UIImpactFeedbackGenerator.FeedbackStyle {
        ms < 10 ? .light : ms < 20 ? .medium : .heavy
    }
}
