import Foundation

/// The app's own copy of everything the player has saved: results, streaks, lessons and settings.
/// iOS may clear a web view's storage; this file stays, and goes into the device's backup.
struct Saves {
    var file: URL = {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return folder.appendingPathComponent("saves.json")
    }()

    /// Keeps the text only when it is what the games write: one flat JSON object of strings.
    @discardableResult
    func write(_ text: String) -> Bool {
        guard let data = text.data(using: .utf8), (try? JSONSerialization.jsonObject(with: data)) is [String: String] else { return false }
        do {
            try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return true
        } catch { return false }
    }

    func read() -> String? { try? String(contentsOf: file, encoding: .utf8) }
}
