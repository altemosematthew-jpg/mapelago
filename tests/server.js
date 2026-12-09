// A tiny static server for the site folder (one level up), so the tests need nothing else.
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json", ".txt": "text/plain", ".md": "text/plain" };
const REDIRECTS = () => { try { return fs.readFileSync(path.join(ROOT, "_redirects"), "utf8").split("\n").filter((l) => l.trim() && l[0] !== "#").map((l) => l.trim().split(/\s+/)); } catch (e) { return []; } };
module.exports = function start(opt) {
  const zlib = require("zlib");
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split("?")[0]);
      if (p.endsWith("/")) p += "index.html";
      let f = path.join(ROOT, p);
      // like GitHub Pages and the Cloudflare previews, /bigger serves bigger.html
      if (!path.extname(f) && !fs.existsSync(f) && fs.existsSync(f + ".html")) f += ".html";
      // like Cloudflare Pages: the _redirects file first (unless a test asks to see the page without it)
      if (!(opt && opt.noRedirects)) { const r = REDIRECTS().find((x) => x[0] === p); if (r) { res.writeHead(+r[2] || 302, { Location: r[1] }); res.end(); return; } }
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        // a missing page gets the site's 404 page, as on the live host; a missing file gets plain text
        if (/\.html$|^[^.]*$/.test(p) && fs.existsSync(path.join(ROOT, "404.html"))) { res.writeHead(404, { "Content-Type": "text/html" }); fs.createReadStream(path.join(ROOT, "404.html")).pipe(res); return; }
        res.writeHead(404); res.end("not found"); return;
      }
      const type = TYPES[path.extname(f)] || "application/octet-stream";
      // the speed test serves text compressed, as the live host does
      if (opt && opt.gzip && /text|json|svg|manifest/.test(type)) { res.writeHead(200, { "Content-Type": type, "Content-Encoding": "gzip" }); res.end(zlib.gzipSync(fs.readFileSync(f))); return; }
      res.writeHead(200, { "Content-Type": type });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ url: `http://localhost:${srv.address().port}/`, close: () => srv.close() }));
  });
};
