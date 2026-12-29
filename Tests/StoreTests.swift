import StoreKit
import StoreKitTest
import XCTest
@testable import Mapelago

/// Buys, restores and refunds Mapelago Plus against Apple's own test store on the simulator.
@MainActor
final class StoreTests: XCTestCase {
    var session: SKTestSession!

    override func setUp() async throws {
        session = try SKTestSession(configurationFileNamed: "Mapelago")
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()
        // The test before this one may have left a purchase that takes a moment to clear.
        for _ in 0..<50 {
            var left = false
            for await _ in Transaction.currentEntitlements { left = true }
            if !left { return }
            try await Task.sleep(for: .milliseconds(100))
        }
    }

    override func tearDown() async throws { session.clearTransactions() }

    private func fresh() -> Store { Store(memory: UserDefaults(suiteName: UUID().uuidString)!) }

    private func wait(_ what: String, until done: () -> Bool) async throws {
        for _ in 0..<80 { if done() { return }; try await Task.sleep(for: .milliseconds(100)) }
        XCTFail(what + " never happened")
    }

    func testPriceBuyAndRememberOffline() async throws {
        let memory = UserDefaults(suiteName: UUID().uuidString)!, store = Store(memory: memory)
        await store.start()
        XCTAssertFalse(store.plus)
        XCTAssertEqual(store.price, "$6.99")
        let r = await store.buy(from: nil)
        XCTAssertEqual(r["plus"] as? Bool, true, "\(r)")
        XCTAssertTrue(store.plus)
        XCTAssertTrue(Store(memory: memory).plus, "Plus should be on at once the next time the app opens")
    }

    func testAnotherInstallFindsThePurchase() async throws {
        try await session.buyProduct(identifier: Store.plusID)
        let store = fresh()
        await store.start()
        try await wait("The purchase from the other device") { store.plus } // the test store takes a moment to pass it on
    }

    func testARefundTakesPlusBack() async throws {
        let store = fresh()
        await store.start()
        _ = await store.buy(from: nil)
        XCTAssertTrue(store.plus)
        let bought = try XCTUnwrap(session.allTransactions().first)
        try session.refundTransaction(identifier: UInt(bought.identifier))
        try await wait("The refund") { !store.plus }
    }

    /// The App Store sometimes answers with nothing (no signal, not signed in yet). That must not lock out someone who paid.
    func testAnEmptyAnswerKeepsPlus() async throws {
        let store = fresh()
        await store.start()
        _ = await store.buy(from: nil)
        XCTAssertTrue(store.plus)
        session.clearTransactions()
        for _ in 0..<50 {
            if await Transaction.latest(for: Store.plusID) == nil { break }
            try await Task.sleep(for: .milliseconds(100))
        }
        await store.refresh()
        XCTAssertTrue(store.plus)
    }

    func testACancelledOrFailedPurchaseChangesNothing() async throws {
        let store = fresh()
        await store.start()
        try await session.setSimulatedError(.generic(.userCancelled), forAPI: .purchase)
        let r = await store.buy(from: nil)
        XCTAssertFalse(store.plus)
        XCTAssertEqual(r["plus"] as? Bool, false)
        try await session.setSimulatedError(nil, forAPI: .purchase)
    }

    func testAskToBuyWaitsThenOpens() async throws {
        session.askToBuyEnabled = true
        let store = fresh()
        await store.start()
        let r = await store.buy(from: nil)
        XCTAssertEqual(r["pending"] as? Bool, true, "\(r)")
        XCTAssertFalse(store.plus)
        let waiting = try XCTUnwrap(session.allTransactions().first)
        try session.approveAskToBuyTransaction(identifier: UInt(waiting.identifier))
        try await wait("The approval") { store.plus }
    }
}
