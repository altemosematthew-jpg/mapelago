import XCTest
@testable import Mapelago

final class BundleTests: XCTestCase {
    func url(_ s: String) -> URL { URL(string: "mapelago://game/" + s)! }

    func testFindsPagesAndFiles() {
        for (address, file) in ["index.html": "index.html", "": "index.html", "games/": "games/index.html", "daily.html?past=12": "daily.html", "site.js?v=0.15.91": "site.js", "daily.html#day-3": "daily.html", "fonts/anton-latin-400-normal.woff2": "fonts/anton-latin-400-normal.woff2"] {
            XCTAssertEqual(BundleHandler.file(for: url(address))?.path, BundleHandler.root.appendingPathComponent(file).path, address)
        }
    }

    func testNeverLeavesTheGames() {
        for address in ["../Info.plist", "%2e%2e/Info.plist", "..%2FInfo.plist", "games/../../Info.plist", "nothing.html", "fonts"] {
            XCTAssertNil(BundleHandler.file(for: url(address)), address)
        }
    }

    func testTypes() {
        for (name, type) in ["a.html": "text/html; charset=utf-8", "a.js": "text/javascript; charset=utf-8", "a.svg": "image/svg+xml", "a.woff2": "font/woff2", "a.jpg": "image/jpeg", "a.png": "image/png"] {
            XCTAssertEqual(BundleHandler.type(of: URL(fileURLWithPath: "/" + name)), type)
        }
    }

    func testSavesComeBackAndRefuseRubbish() throws {
        let saves = Saves(file: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + "/saves.json"))
        XCTAssertNil(saves.read())
        XCTAssertTrue(saves.write(#"{"dailycity:v2":"{\"results\":{}}"}"#))
        XCTAssertFalse(saves.write("not json")); XCTAssertFalse(saves.write("")); XCTAssertFalse(saves.write(#"{"a":1}"#))
        XCTAssertEqual(saves.read(), #"{"dailycity:v2":"{\"results\":{}}"}"#)
    }

    @MainActor func testShareItems() throws {
        let game = GameController(store: Store(memory: UserDefaults(suiteName: #function)!))
        let png = Data([137, 80, 78, 71]).base64EncodedString()
        let items = game.shareItems(["text": "Mapelago No. 45", "url": "", "files": [["name": "../../card.png", "data": png]]])
        XCTAssertEqual(items.count, 2)
        XCTAssertEqual((items[0] as? URL)?.lastPathComponent, "card.png")
        XCTAssertEqual((items[0] as? URL)?.deletingLastPathComponent().standardizedFileURL, FileManager.default.temporaryDirectory.standardizedFileURL)
        XCTAssertEqual(items[1] as? String, "Mapelago No. 45")
        XCTAssertTrue(game.shareItems(["url": "javascript:alert(1)"]).isEmpty)
    }

    func testRemindersClampAndRemember() async {
        let r = Reminders(memory: UserDefaults(suiteName: UUID().uuidString)!)
        let off = await r.set(on: false, hour: 99, minute: -4)
        XCTAssertEqual(off["on"] as? Bool, false); XCTAssertEqual(off["h"] as? Int, 23); XCTAssertEqual(off["m"] as? Int, 0); XCTAssertNil(off["denied"])
    }
}
