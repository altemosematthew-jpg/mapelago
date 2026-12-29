// The same idea as iphone.js for a machine that can't download Playwright's WebKit: every game in WebKitGTK, the engine Safari
// is built on, driven through WebKitWebDriver in a phone-sized window. Each page must load, take its first move, show no
// script error, not scroll sideways, keep every canvas under 4.2 million pixels (iPhone memory), and draw its share card.
// It is WebKit on Linux, not an iPhone: no iOS memory limit, touch keyboard or Safari toolbar.
// Run: sudo apt-get install webkit2gtk-driver xvfb dbus
//      LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x1000x24" dbus-run-session -- node tests/webkit.js [day] [folder for pictures]
process.env.TZ = "UTC";
const { spawn } = require("child_process"), http = require("http"), path = require("path"), fs = require("fs"), start = require("./server.js");
const DAY = process.argv[2] || "52", OUT = process.argv[3], PORT = 4555, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BROWSER = ["/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser", "/usr/lib/aarch64-linux-gnu/webkit2gtk-4.1/MiniBrowser"].find((f) => fs.existsSync(f));
const call = (m, p, body) => new Promise((res, rej) => { const d = body ? JSON.stringify(body) : ""; const r = http.request({ host: "127.0.0.1", port: PORT, path: p, method: m, headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(d) } }, (x) => { let s = ""; x.on("data", (c) => (s += c)); x.on("end", () => { try { const j = JSON.parse(s); j.value && j.value.error ? rej(new Error(j.value.error + ": " + j.value.message)) : res(j.value); } catch (e) { rej(e); } }); }); r.on("error", rej); r.setTimeout(60000, () => r.destroy(new Error("no answer in 60 s"))); r.end(d); });
// one move in each game, through the localhost-only hooks
const PLAY = {
  "daily.html": "function(){var c=document.querySelector('#pinmap'),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width*.54,clientY:r.top+r.height*.2}));document.querySelector('#lock').click();return /km off/.test(document.querySelector('#say').textContent)}",
  "crossings.html": "function(){var X=__cross,P=X.P(),x=P.from,r=[];while(X.dist[x][P.to]>1){x=X.C.map(function(_,i){return i}).find(function(n){return X.dist[x][n]===1&&X.dist[n][P.to]===X.dist[x][P.to]-1});r.push(x)}r.forEach(function(i){X.guess(i)});return !document.querySelector('#done').hidden}",
  "city.html": "function(){__lf.confirmAt([__lf.P.lon,__lf.P.lat]);return __lf.S().won}", "country.html": "function(){__lf.confirmAt(__lf.home());return __lf.S().won}",
  "ballast.html": "function(){var B=__ballast;B.startDaily();B.flat();B.drop();B.settle();if(B.asked())B.answer(B.asked());return B.height()>0}",
  "fathoms.html": "function(){var q=__fath.S().prompts[0],f=document.querySelector('#fin');f.value=__fath.name(0,q.answers[q.answers.length-1]);f.dispatchEvent(new Event('input'));document.querySelector('#fgo').click();return !document.querySelector('#shown').hidden}"
};
(async () => {
  if (!BROWSER) { console.log("WebKitGTK is not installed: apt-get install webkit2gtk-driver"); process.exit(2); }
  const srv = await start(), drv = spawn("WebKitWebDriver", ["--port=" + PORT, "--host=127.0.0.1"], { stdio: "ignore" }); await wait(1200); let bad = 0;
  const s = await call("POST", "/session", { capabilities: { alwaysMatch: { "webkitgtk:browserOptions": { binary: BROWSER, args: ["--automation"] } } } }), S = "/session/" + s.sessionId;
  const js = (f) => call("POST", S + "/execute/sync", { script: "return (" + f + ")()", args: [] }), later = (f) => call("POST", S + "/execute/async", { script: "var cb=arguments[arguments.length-1];Promise.resolve((" + f + ")()).then(cb,function(e){cb('error: '+e)})", args: [] });
  await call("POST", S + "/timeouts", { script: 30000, pageLoad: 30000, implicit: 0 }); await call("POST", S + "/window/rect", { width: 390, height: 844 });
  const open = async (f) => { await call("POST", S + "/url", { url: srv.url + f }); await js("function(){window.__e=[];addEventListener('error',function(e){__e.push(e.message)});addEventListener('unhandledrejection',function(e){__e.push('rejected: '+e.reason)})}"); await wait(1500); };
  await open("index.html"); await js("function(){localStorage.setItem('dailycity:ballast:v1','{\"tut\":1}');localStorage.setItem('dailycity:dailyvoyage:v1',JSON.stringify({results:{},game:{n:" + DAY + ",at:3,pts:[25,25,0],tries:0}}))}"); // the Daily Voyage at its fourth stop: from MXS.steep that is the pin
  for (const f of ["index.html", "daily.html", "crossings.html", "city.html", "country.html", "ballast.html", "fathoms.html", "how-to-play/", "games/", "hints.html"]) {
    try {
      const game = PLAY[f]; await open(f + (game ? "?wk=1#day-" + DAY : "")); const moved = game ? await js(game) : true; await wait(game ? 2600 : 200);
      const r = await js("function(){return{e:window.__e,over:document.documentElement.scrollWidth-innerWidth,px:[].slice.call(document.querySelectorAll('canvas')).filter(function(x){return x.offsetParent}).map(function(x){return x.width*x.height})}}");
      const card = game ? await later("function(){return MXS.card('Mapelago Daily Voyage No. 20 \\u{1F422} 78 of 100\\n⚓⚓\\nFour stops, one voyage. mapelago.com/daily.html','daily').then(function(c){return c.width+'x'+c.height})}") : "";
      if (OUT) fs.writeFileSync(path.join(OUT, f.replace(/\W/g, "") + ".png"), Buffer.from(await call("GET", S + "/screenshot"), "base64"));
      const ok = moved === true && !r.e.length && r.over <= 0 && r.px.every((x) => x <= 4.2e6) && (!game || card === "1080x1350"); if (!ok) bad++;
      console.log((ok ? "  pass  " : "  FAIL  ") + f + (ok ? "" : " " + JSON.stringify([moved, r, card])));
    } catch (e) { bad++; console.log("  FAIL  " + f + " " + e.message.slice(0, 300)); }
  }
  await call("DELETE", S).catch(() => {}); drv.kill(); srv.close(); console.log(`\nWebKitGTK ${s.capabilities.browserVersion}: ` + (bad ? bad + " failed" : "all pages pass")); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("stopped: " + e.message); process.exit(2); });
