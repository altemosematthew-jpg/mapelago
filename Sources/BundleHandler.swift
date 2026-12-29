import Foundation
import UniformTypeIdentifiers
import WebKit

/// Serves the games to the web view from inside the app, at mapelago://game/. Nothing is loaded from the internet.
final class BundleHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "mapelago"
    static let home = URL(string: "mapelago://game/index.html")!
    static let root = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true).standardizedFileURL

    /// The file behind an address, or nil when there is none. "games/" means games/index.html; nothing outside Web is ever served.
    static func file(for url: URL) -> URL? {
        var path = url.path(percentEncoded: false)
        if path.isEmpty || path.hasSuffix("/") || url.absoluteString.split(separator: "?")[0].split(separator: "#")[0].hasSuffix("/") {
            path += path.hasSuffix("/") ? "index.html" : "/index.html"
        }
        let file = root.appendingPathComponent(String(path.drop { $0 == "/" })).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/") else { return nil }
        var isFolder: ObjCBool = false
        guard FileManager.default.fileExists(atPath: file.path, isDirectory: &isFolder), !isFolder.boolValue else { return nil }
        return file
    }

    static func type(of file: URL) -> String {
        switch file.pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "svg": return "image/svg+xml"
        case "woff2": return "font/woff2"
        default: return UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        // The files are small and local, so each is answered at once; a task can't be cancelled halfway.
        guard let file = Self.file(for: url), let data = try? Data(contentsOf: file) else {
            // A page the app doesn't have (the website has more than the app) leads back to the games; anything else is simply missing.
            let isPage = url.pathExtension.isEmpty || url.pathExtension == "html"
            task.didReceive(HTTPURLResponse(url: url, statusCode: isPage ? 200 : 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/html; charset=utf-8"])!)
            if isPage { task.didReceive(Data("<!doctype html><script>location.replace('/index.html')</script>".utf8)) }
            task.didFinish()
            return
        }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": Self.type(of: file), "Content-Length": String(data.count), "Cache-Control": "no-cache",
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
