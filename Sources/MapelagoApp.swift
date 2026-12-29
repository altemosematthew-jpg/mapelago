import AVFoundation
import SwiftUI

@main
struct MapelagoApp: App {
    @StateObject private var store = Store()

    init() {
        // Game sounds mix with the player's own music and stay quiet when the phone is on silent.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    var body: some Scene {
        WindowGroup {
            GameView(store: store)
                .background(Color("Ground").ignoresSafeArea())
                .preferredColorScheme(.dark)
                .task { await store.start() }
        }
    }
}
