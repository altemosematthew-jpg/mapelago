import Foundation
import UserNotifications

/// One optional note a day, set on the device. Off until the player turns it on.
struct Reminders {
    static let id = "daily"
    var memory: UserDefaults = .standard

    var state: [String: Any] {
        ["on": memory.bool(forKey: "remind"), "h": memory.object(forKey: "remindHour") as? Int ?? 9, "m": memory.object(forKey: "remindMinute") as? Int ?? 0]
    }

    func set(on: Bool, hour: Int, minute: Int) async -> [String: Any] {
        let center = UNUserNotificationCenter.current(), h = min(23, max(0, hour)), m = min(59, max(0, minute))
        memory.set(h, forKey: "remindHour"); memory.set(m, forKey: "remindMinute")
        center.removePendingNotificationRequests(withIdentifiers: [Self.id])
        var allowed = false
        if on {
            allowed = (try? await center.requestAuthorization(options: [.alert, .sound])) ?? false
            if allowed {
                try? await center.add(UNNotificationRequest(identifier: Self.id, content: Self.note, trigger: UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: h, minute: m), repeats: true)))
            }
        }
        memory.set(on && allowed, forKey: "remind")
        var out = state
        if on && !allowed { out["denied"] = true }
        return out
    }

    static var note: UNNotificationContent {
        let c = UNMutableNotificationContent()
        c.title = "Today's voyage is ready"
        c.body = "Four stops, a few minutes. The same puzzles for everyone."
        c.sound = .default
        return c
    }
}
