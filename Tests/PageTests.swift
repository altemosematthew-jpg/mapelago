import WebKit
import XCTest
@testable import Mapelago

/// Opens every page in the app's own web view and looks for script errors, missing files and broken saves.
@MainActor
final class PageTests: XCTestCase {
    var game: GameController!
    var window: UIWindow!
    var memory: UserDefaults!

    override func setUp() async throws {
        await WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
        memory = UserDefaults(suiteName: UUID().uuidString)!
        try await open()
    }

    private func open() async throws {
        game = GameController(store: Store(memory: memory))
        game.saves = saves
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        window = scene.map { UIWindow(windowScene: $0) } ?? UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = game
        window.makeKeyAndVisible()
        try await settle()
    }

    override func tearDown() async throws { window.isHidden = true; window = nil; game = nil }

    lazy var saves = Saves(file: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + "/saves.json"))

    func js(_ code: String) async throws -> Any? { try await game.web.callAsyncJavaScript(code, contentWorld: .page) }

    /// Waits until the page has loaded and its first second of work is done.
    func settle() async throws {
        for _ in 0..<450 { // a simulated iPad on a shared Mac can be very slow
            try await Task.sleep(for: .milliseconds(100))
            if !game.web.isLoading, (try? await js("return document.readyState")) as? String == "complete" { break }
        }
        try await Task.sleep(for: .milliseconds(900))
    }

    func go(_ page: String) async throws {
        game.web.load(URLRequest(url: URL(string: "mapelago://game/" + page)!))
        try await settle()
    }

    func wait(_ what: String, _ condition: String, seconds: Double = 45) async throws {
        for _ in 0..<Int(seconds * 10) {
            if try await js("return !!(\(condition))") as? Bool == true { return }
            try await Task.sleep(for: .milliseconds(100))
        }
        let seen = try await js("return location.href+' | '+document.body.innerText.slice(0,300)+' | '+JSON.stringify(window.__errors)")
        XCTFail("\(what) never came. The page: \(seen ?? "")")
    }

    func testEveryPageOpensWithoutErrors() async throws {
        let pages = ["index.html", "daily.html", "crossings.html", "ballast.html", "fathoms.html", "city.html", "country.html", "games/", "how-to-play/", "about/", "privacy/", "school.html", "past.html", "plus.html", "settings.html"]
        for page in pages {
            try await go(page)
            let r = try await js("return [document.title, document.body.innerText.length, JSON.stringify(window.__errors), !!(window.MXApp&&MXApp.inApp), document.documentElement.scrollWidth-innerWidth, performance.getEntriesByType('resource').filter(e=>!/^mapelago:/.test(e.name)).map(e=>e.name).join()]") as? [Any]
            let v = try XCTUnwrap(r, page)
            XCTAssertFalse((v[0] as? String ?? "").isEmpty, page)
            XCTAssertGreaterThan(v[1] as? Int ?? 0, 60, "\(page) looks empty")
            XCTAssertEqual(v[2] as? String, "[]", page)
            XCTAssertEqual(v[3] as? Bool, true, "\(page): the app layer is missing")
            XCTAssertLessThanOrEqual(v[4] as? Int ?? 99, 0, "\(page) is wider than the screen")
            XCTAssertEqual(v[5] as? String, "", "\(page) reaches outside the app")
        }
    }

    func testAPastDayIsThatDaysPuzzleAndIsSavedApart() async throws {
        let n = try await js("return MXApp.today()") as! Int
        try await go("daily.html?past=\(n - 1)")
        let head = try await js("return document.querySelector('#num').textContent") as? String
        XCTAssertTrue(head?.contains("No. \(n - 1)") == true, head ?? "")
        let seen = try await js("localStorage.setItem('dailycity:probe','x'); return [Object.keys(localStorage).includes('arch:dailycity:probe'), Object.keys(localStorage).includes('dailycity:probe'), new Date().getDate()]") as? [Any]
        XCTAssertEqual(seen?[0] as? Bool, true); XCTAssertEqual(seen?[1] as? Bool, false)
        XCTAssertEqual(seen?[2] as? Int, Calendar.current.component(.day, from: Calendar.current.date(byAdding: .day, value: -1, to: Date())!))
        try await go("daily.html?past=\(n - 10)") // older than the free days
        try await wait("The Plus page", "/plus\\.html/.test(location.href)")
    }

    func testSavesSurviveAClearedWebView() async throws {
        _ = try await js("localStorage.setItem('dailycity:v2','{\"results\":{\"3\":{\"score\":900}}}'); return 1")
        try await Task.sleep(for: .milliseconds(1500))
        XCTAssertTrue(saves.read()?.contains("900") == true, "nothing was written")
        window.isHidden = true; window = nil; game = nil
        await WKWebsiteDataStore.default().removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
        try await Task.sleep(for: .milliseconds(600))
        try await open()
        let back = try await js("return localStorage.getItem('dailycity:v2')") as? String
        XCTAssertTrue(back?.contains("\"3\":{\"score\":900}") == true, back ?? "nothing came back")
    }

    func testMapSchoolLesson() async throws {
        try await go("school.html")
        try await wait("The regions", "document.querySelectorAll('.ms-reg').length===18")
        let locked = try await js("return document.querySelectorAll('.ms-reg.locked').length") as? Int
        XCTAssertEqual(locked, 17)
        _ = try await js("document.querySelector('#go').click(); return 1")
        try await wait("A question", "!document.querySelector('#lesson').hidden && document.querySelectorAll('#opts button').length===4")
        let fits = try await js("return document.documentElement.scrollHeight<=innerHeight+1") as? Bool
        XCTAssertEqual(fits, true, "a lesson should fit the screen")
        _ = try await js("document.querySelector('#opts button').click(); return 1")
        try await wait("The answer", "document.querySelector('#say').textContent.length>5 && document.querySelector('#opts .ok')")
        let errors = try await js("return JSON.stringify(__errors)") as? String
        XCTAssertEqual(errors, "[]")
    }

    func testAMissingPageGoesHome() async throws {
        game.web.load(URLRequest(url: URL(string: "mapelago://game/hints.html")!))
        try await Task.sleep(for: .seconds(1))
        try await settle()
        try await wait("The home page", "/index\\.html$/.test(location.pathname) && document.querySelector('#dvGo')")
    }

    /// iOS can end a page's process at any time to free memory. The player gets the page back, never an empty screen.
    func testAnEmptyScreenNeverStays() async throws {
        game = GameController(store: Store(memory: memory))
        game.saves = saves
        window.rootViewController = game // starts opening its first page
        game.web.stopLoading() // and is stopped before anything has come
        game.webViewWebContentProcessDidTerminate(game.web)
        try await wait("The home page, after a false start", "document.querySelector('#dvGo')")
        try await go("crossings.html")
        game.webViewWebContentProcessDidTerminate(game.web)
        try await settle()
        try await wait("The same page again", "/crossings\\.html$/.test(location.pathname)&&document.body.innerText.length>60")
    }
}
