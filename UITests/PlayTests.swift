import XCTest

/// Plays the app the way a person does: by touch, on the simulator's screen.
final class PlayTests: XCTestCase {
    var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        app = XCUIApplication()
    }

    private func see(_ e: XCUIElement, _ what: String, _ t: TimeInterval = 60) { XCTAssertTrue(e.waitForExistence(timeout: t), what + " isn't on the screen") }
    private func picture(_ name: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a) }

    func testFromHomeToAGameAndBack() {
        app.launch()
        let play = app.webViews.links["Play today's Daily Voyage"]
        see(play, "The Daily Voyage button")
        picture("home")
        play.tap()
        see(app.webViews.staticTexts.containing(NSPredicate(format: "label CONTAINS 'Stop 1 of 4'")).firstMatch, "The first stop")
        picture("daily")
        app.webViews.links["Mapelago home"].firstMatch.tap()
        see(play, "Home again")
    }

    func testALessonByTouch() {
        app.launchArguments = ["-page", "school.html"]
        app.launch()
        let start = app.webViews.buttons["Start with South America"]
        see(start, "The start button")
        picture("school")
        start.tap()
        see(app.webViews.staticTexts["Which country is this?"], "The first question")
        picture("lesson")
        // A right answer moves on by itself after a second, which a slow simulator can miss. A wrong one stays, so answer until a verdict is seen.
        let verdict = app.webViews.staticTexts.containing(NSPredicate(format: "label BEGINSWITH 'Right' OR label BEGINSWITH 'It'")).firstMatch
        let answer = app.webViews.buttons.element(boundBy: 3) // one of the four answers (after quit, zoom in, zoom out)
        for _ in 0..<6 where !verdict.exists {
            see(answer, "An answer")
            answer.tap()
            if verdict.waitForExistence(timeout: 20) { break }
        }
        XCTAssertTrue(verdict.exists, "The verdict never came in six questions")
        picture("verdict")
    }

    func testALockedRegionShowsPlus() {
        app.launchArguments = ["-page", "school.html", "-plus", "NO"] // the purchase tests before this one may have left Plus on
        app.launch()
        let region = app.webViews.buttons.containing(NSPredicate(format: "label CONTAINS 'Western Europe'")).firstMatch
        see(region, "Western Europe")
        region.tap()
        see(app.webViews.staticTexts["All of Map School"], "The Plus page")
        picture("plus")
    }
}
