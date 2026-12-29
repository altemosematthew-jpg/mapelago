import StoreKit
import SwiftUI
import WebKit

struct GameView: UIViewControllerRepresentable {
    let store: Store
    func makeUIViewController(context: Context) -> GameController { GameController(store: store) }
    func updateUIViewController(_ controller: GameController, context: Context) {}
}

/// The games run in a web view that only ever opens files from inside the app. Everything the phone does better
/// (buying, sharing, reminders, taps you can feel, safe saves) happens here; Web/app.js is the other end of the line.
final class GameController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    let store: Store
    private(set) var web: WKWebView!
    var saves = Saves()
    var reminders = Reminders()
    private var watch: [Any] = []
    private let ground = UIColor(named: "Ground") ?? .black

    init(store: Store) { self.store = store; super.init(nibName: nil, bundle: nil) }
    @available(*, unavailable) required init?(coder: NSCoder) { fatalError("not used") }

    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleHandler(), forURLScheme: BundleHandler.scheme)
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "mx")
        config.allowsInlineMediaPlayback = true
        web = WKWebView(frame: view.bounds, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.allowsLinkPreview = false
        web.isOpaque = false
        web.backgroundColor = ground
        web.underPageBackgroundColor = ground
        web.scrollView.showsHorizontalScrollIndicator = false
        #if DEBUG
        web.isInspectable = true
        #endif
        web.translatesAutoresizingMaskIntoConstraints = false
        view.backgroundColor = ground
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor), web.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor), web.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
        ])
        tellNextPages()
        // The App Store's answer can arrive while a page is open (a restored purchase, a refund, the price).
        watch.append(store.objectWillChange.sink { [weak self] _ in DispatchQueue.main.async { self?.stateChanged() } })
        open()
    }

    /// Opens the first page. Now and then a web view starts without a word and shows nothing (a phone short of memory);
    /// nobody should be left looking at an empty screen, so it is asked again until a page has come.
    private var pageCame = false
    private func open(tries: Int = 4) {
        web.load(URLRequest(url: startPage))
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
            if let self, !self.pageCame, tries > 1 { self.open(tries: tries - 1) }
        }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) { pageCame = true }

    private var startPage: URL {
        #if DEBUG
        // For the tests and the store pictures: -page "school.html"
        if let p = UserDefaults.standard.string(forKey: "page"), let u = URL(string: p, relativeTo: BundleHandler.home) { return u.absoluteURL }
        #endif
        return BundleHandler.home
    }

    // MARK: what the pages know

    var facts: [String: Any] {
        ["plus": store.plus, "price": store.price, "reminder": reminders.state,
         "version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""]
    }

    private func json(_ value: Any) -> String {
        guard let d = try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed]), let s = String(data: d, encoding: .utf8) else { return "{}" }
        return s
    }

    /// Pages opened from now on start with today's facts.
    private func tellNextPages() {
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: "window.__MXN=\(json(facts));", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        // The tests read this list: every script error and every file that failed to load.
        scripts.addUserScript(WKUserScript(source: "window.__errors=[];addEventListener('error',function(e){__errors.push(e.message||('did not load: '+(e.target&&(e.target.src||e.target.href))))},true);addEventListener('unhandledrejection',function(e){__errors.push('promise: '+(e.reason&&e.reason.message||e.reason))});", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #endif
    }

    private var told = ""
    private func stateChanged() {
        let now = json(["plus": store.plus, "price": store.price])
        guard now != told else { return }
        told = now
        tellNextPages()
        web.evaluateJavaScript("window.MXApp&&MXApp._set(\(now))")
    }

    // MARK: what the pages ask for

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == BundleHandler.scheme,
              let m = message.body as? [String: Any], let what = m["t"] as? String else { return replyHandler(nil, "not understood") }
        switch what {
        case "save":
            replyHandler(saves.write(m["d"] as? String ?? ""), nil)
        case "copy":
            UIPasteboard.general.string = m["text"] as? String
            replyHandler(true, nil)
        case "tap":
            tap(m["k"] as? String ?? "")
            replyHandler(true, nil)
        case "share":
            share(m) { replyHandler(["done": $0], nil) }
        case "buy":
            Task { let r = await store.buy(from: self); self.stateChanged(); replyHandler(r, nil) }
        case "restore":
            Task { let r = await store.restore(); self.stateChanged(); replyHandler(r, nil) }
        case "remind":
            Task {
                let r = await reminders.set(on: m["on"] as? Bool ?? false, hour: m["h"] as? Int ?? 9, minute: m["m"] as? Int ?? 0)
                self.tellNextPages()
                replyHandler(r, nil)
            }
        case "review":
            if let scene = view.window?.windowScene { AppStore.requestReview(in: scene) }
            replyHandler(true, nil)
        default:
            replyHandler(nil, "not understood")
        }
    }

    private func tap(_ kind: String) {
        switch kind {
        case "win": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "miss": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        case "hit": UIImpactFeedbackGenerator(style: .light).impactOccurred()
        default: UISelectionFeedbackGenerator().selectionChanged()
        }
    }

    /// The text and pictures a page wants to share, as the share sheet takes them.
    func shareItems(_ m: [String: Any]) -> [Any] {
        var items: [Any] = []
        for f in m["files"] as? [[String: Any]] ?? [] {
            guard let name = f["name"] as? String, let b64 = f["data"] as? String, let data = Data(base64Encoded: b64) else { continue }
            let file = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
            if (try? data.write(to: file)) != nil { items.append(file) }
        }
        if let text = m["text"] as? String, !text.isEmpty { items.append(text) }
        if let url = (m["url"] as? String).flatMap(URL.init(string:)), url.scheme == "https" { items.append(url) }
        return items
    }

    private func share(_ m: [String: Any], done: @escaping (Bool) -> Void) {
        let items = shareItems(m)
        guard !items.isEmpty, presentedViewController == nil else { return done(false) }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 60, width: 1, height: 1)
        sheet.completionWithItemsHandler = { _, finished, _, _ in done(finished) }
        present(sheet, animated: true)
    }

    // MARK: moving between pages

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == BundleHandler.scheme || url.absoluteString == "about:blank" { return decisionHandler(.allow) }
        decisionHandler(.cancel) // a website: it opens in the browser, never in here
        if action.navigationType == .linkActivated || action.targetFrame?.isMainFrame == true { leave(to: url) }
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { leave(to: url) }
        return nil
    }

    private func leave(to url: URL) {
        guard let s = url.scheme, ["https", "http", "mailto"].contains(s) else { return }
        UIApplication.shared.open(url)
    }

    /// iOS ended the page's process, usually to free memory. A page that had come is opened again; if none had, the first one is.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView.backForwardList.currentItem == nil { pageCame = false; open() } else { webView.reload() }
    }

    #if DEBUG
    // For the store pictures: -first "script" runs on the first page, then -page opens again and -then "script" runs there.
    private var step = 0
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        let d = UserDefaults.standard
        step += 1
        if step == 1, let first = d.string(forKey: "first") { webView.evaluateJavaScript(first) { _, _ in webView.load(URLRequest(url: self.startPage)) } } else if step <= 2, let then = d.string(forKey: "then") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { webView.evaluateJavaScript(then) }
        }
    }
    #endif

    // MARK: the few boxes a page can open

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (String?) -> Void) {
        if prompt == "mxapp:restore" { return completionHandler(saves.read()) } // app.js, bringing saves back after iOS cleared the web view's storage
        let box = UIAlertController(title: prompt, message: nil, preferredStyle: .alert)
        box.addTextField { $0.text = defaultText }
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(box.textFields?.first?.text) })
        box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        present(box, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        let box = UIAlertController(title: message, message: nil, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(box, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        let box = UIAlertController(title: message, message: nil, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        box.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        present(box, animated: true)
    }
}
