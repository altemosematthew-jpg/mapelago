import Foundation
import StoreKit
import UIKit

/// Mapelago Plus: one purchase that never expires. The App Store is the only judge of who has it.
@MainActor
final class Store: ObservableObject {
    static let plusID = "com.mattaltemose.mapelago.plus"

    @Published private(set) var plus: Bool
    @Published private(set) var price: String
    private var product: Product?
    private var watcher: Task<Void, Never>?
    private let memory: UserDefaults

    init(memory: UserDefaults = .standard) {
        self.memory = memory
        plus = memory.bool(forKey: "plus") // last known answer, so Plus works at once and offline
        price = memory.string(forKey: "price") ?? ""
    }

    deinit { watcher?.cancel() }

    func start() async {
        // Purchases that finish by themselves (Ask to Buy, another device, a refund) arrive here.
        watcher = watcher ?? Task { [weak self] in
            for await update in Transaction.updates {
                if case .verified(let t) = update { await t.finish() }
                await self?.refresh()
            }
        }
        await refresh()
        await load()
    }

    @discardableResult
    func load() async -> Product? {
        if let product { return product }
        guard let found = try? await Product.products(for: [Self.plusID]).first else { return nil }
        product = found
        price = found.displayPrice
        memory.set(price, forKey: "price")
        return found
    }

    func refresh() async {
        var owned = false
        for await entitlement in Transaction.currentEntitlements {
            if case .verified(let t) = entitlement, t.productID == Self.plusID, t.revocationDate == nil { owned = true }
        }
        // An empty answer isn't a refund: a player who paid keeps Plus until the App Store says it was taken back.
        if !owned, plus {
            var takenBack = false
            if case .verified(let t)? = await Transaction.latest(for: Self.plusID) { takenBack = t.revocationDate != nil }
            owned = !takenBack
        }
        #if DEBUG
        if memory.bool(forKey: "pretendPlus") { owned = true } // the store pictures: -pretendPlus YES
        #endif
        plus = owned
        memory.set(owned, forKey: "plus")
    }

    func buy(from host: UIViewController?) async -> [String: Any] {
        guard let product = await load() else { return ["plus": plus, "error": "The App Store didn't answer. Nothing was charged."] }
        do {
            let result: Product.PurchaseResult
            if #available(iOS 18.2, *), let host { result = try await product.purchase(confirmIn: host) } else { result = try await product.purchase() }
            switch result {
            case .success(.verified(let t)):
                await t.finish()
                await refresh()
                return ["plus": plus]
            case .success(.unverified):
                return ["plus": plus, "error": "The App Store couldn't confirm this purchase. Try Restore purchase."]
            case .pending: return ["plus": plus, "pending": true]
            case .userCancelled: return ["plus": plus, "cancelled": true]
            @unknown default: return ["plus": plus]
            }
        } catch {
            return ["plus": plus, "error": "The purchase didn't go through. Nothing was charged."]
        }
    }

    func restore() async -> [String: Any] {
        do { try await AppStore.sync() } catch StoreKitError.userCancelled { return ["plus": plus, "error": "Restore was cancelled."] } catch { /* the check below still finds what this device knows */ }
        await refresh()
        return ["plus": plus]
    }
}
