// Mapelago site helpers, loaded by every game page before the game's own script.
// 1. A damaged save never stops a game from starting.
// 2. Dialogs behave like dialogs: focus moves in and stays in, Escape closes only the top one
//    (through its own close button, so the game saves what it needs), and focus goes back after.
// 3. Streaks across all the games: freezes, a note when a streak is waiting, one stats panel, a save code.
(function () {
  "use strict";

  // ---------- 1. repair damaged saves (16.6) ----------
  // Only fills in a missing or broken "results" / "games" list with an empty one. Nothing is deleted.
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      if (!/^dailycity:/.test(key)) continue;
      var raw = localStorage.getItem(key);
      if (!raw || raw.charAt(0) !== "{") continue;
      var save;
      try { save = JSON.parse(raw); } catch (e) { continue; }
      if (!save || typeof save !== "object") continue;
      var fixed = false;
      // The city and country games need both lists; the other games need "results".
      var need = /^dailycity:(v2|country:v1)$/.test(key) ? ["results", "games"] : ["results"];
      ["results", "games"].forEach(function (f) {
        var bad = f in save ? save[f] === null || typeof save[f] !== "object" || Array.isArray(save[f]) : need.indexOf(f) >= 0;
        if (bad) {
          save[f] = {};
          fixed = true;
        }
      });
      if (fixed) localStorage.setItem(key, JSON.stringify(save));
    }
  } catch (e) { /* storage may be blocked; the game copes */ }

  // ---------- 2. dialogs (16.3, 17.7) ----------
  var open = []; // [{ modal, back }]
  function focusables(el) {
    return Array.prototype.filter.call(
      el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      function (e) { return !e.disabled && e.offsetParent !== null; }
    );
  }
  function opened(modal) {
    for (var i = 0; i < open.length; i++) if (open[i].modal === modal) return;
    open.push({ modal: modal, back: document.activeElement });
    setTimeout(function () {
      if (modal.hidden) return;
      var f = focusables(modal);
      var first = modal.querySelector("[data-focus]") || f.filter(function (e) { return !e.classList.contains("x"); })[0] || f[0];
      if (first) first.focus({ preventScroll: true });
    }, 40);
  }
  function closed(modal) {
    for (var i = open.length - 1; i >= 0; i--) {
      if (open[i].modal !== modal) continue;
      var back = open[i].back;
      open.splice(i, 1);
      var top = open[open.length - 1];
      if (top) { var f = focusables(top.modal); if (f[0] && !top.modal.contains(document.activeElement)) f[0].focus({ preventScroll: true }); }
      else if (back && document.contains(back) && back.focus && back !== document.body) back.focus({ preventScroll: true });
      return;
    }
  }
  function isModal(el) { return el && el.classList && el.classList.contains("modal"); }
  new MutationObserver(function (list) {
    list.forEach(function (r) {
      if (!isModal(r.target)) return;
      if (r.target.hidden) closed(r.target); else opened(r.target);
    });
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  function scanOpen() { Array.prototype.forEach.call(document.querySelectorAll(".modal:not([hidden])"), opened); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scanOpen); else scanOpen();

  // Runs before the game's own key handler (this file loads first, and listens in the capture phase).
  window.addEventListener("keydown", function (e) {
    while (open.length && open[open.length - 1].modal.hidden) open.pop();
    var top = open[open.length - 1];
    if (!top) return;
    var m = top.modal;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      var x = m.querySelector(".x") || m.querySelector('[id^="close"]');
      if (x) x.click(); else m.hidden = true;
      return;
    }
    if (e.key === "Tab") {
      var f = focusables(m);
      if (!f.length) return;
      var a = f[0], z = f[f.length - 1], act = document.activeElement;
      if (!m.contains(act)) { e.preventDefault(); a.focus(); }
      else if (e.shiftKey && act === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && act === z) { e.preventDefault(); a.focus(); }
    }
  }, true);

  // ---------- 3. streaks across all the games (5.1, 5.2, 5.3, 5.4) ----------
  var GAMES = [
    // Mystery: one game with a City and a Country mode. Each mode keeps its own daily puzzle and save; the Country mode's
    // days count toward Mystery's one streak and stats.
    { id: "city", name: "Mystery", key: "dailycity:v2", url: "city.html", icon: "\u{1F3D9}\uFE0F", about: "One clue, five pins: find today's city, or today's country." },
    { id: "country", parent: "city", name: "Mystery (Country)", key: "dailycity:country:v1", url: "country.html", icon: "\u{1F30D}", about: "Mystery's Country mode: the same, with a country to find." },
    { id: "daily", name: "Daily Voyage", key: "dailycity:dailyvoyage:v1", url: "daily.html", icon: "\u2693", about: "Four stops from the best games, one score out of 100." },
    // Bigger? (from No. 14) is Bigger city? and Bigger country? as one game. From 0.15.88 it is a Daily Voyage stop only
    // (item W1): its page hands over to the Daily Voyage, and its days (and Bigger country?'s) count for the Daily Voyage
    // streak. A "stop" counts for its parent's streak but never marks the parent done today.
    { id: "bigger", parent: "daily", stop: true, name: "Bigger?", key: "dailycity:bigger:v1", url: "bigger.html", pages: ["bigger-city.html"], /* a round finished on the old Bigger city? page counts as Bigger? done (scorecard 4) */ icon: "\u{1F465}", about: "Ten pairs, cities and countries in turn: tap the bigger one." },
    { id: "bigcountry", parent: "daily", stop: true, name: "Bigger country?", key: "dailycity:bigcountry:v1", url: "bigger-country.html", icon: "\u{1F5FA}\uFE0F", about: "Ten pairs: tap the country with more land." },
    // Voyage retired on No. 14: its best question is a Daily Voyage stop, and its days count toward the Daily Voyage streak
    { id: "voyage", parent: "daily", stop: true, name: "Voyage", key: "dailycity:voyage:v1", url: "voyage.html", icon: "\u26F5", about: "Ten islands of trivia. Sail on or drop anchor." },
    // Atlas is Fathoms. Stamps retired in 0.15.88 (item W1): its page hands over to Fathoms, and its days count toward
    // Atlas's streak and stats.
    { id: "fathoms", name: "Atlas", key: "dailycity:fathoms:v1", url: "fathoms.html", icon: "\u{1F30A}", about: "Seven prompts, many right answers: name the one nobody else would." },
    { id: "stamps", parent: "fathoms", stop: true, name: "Stamps", key: "dailycity:stamps:v1", url: "stamps.html", icon: "\u{1F4EE}", about: "Atlas's Stamps mode: spin, answer, and fill a page of stamps." },
    { id: "crossings", name: "Crossings", key: "dailycity:crossings:v1", url: "crossings.html", icon: "\u{1F9ED}", about: "Name the countries between two others, border by border." }
  ];
  var FREEZE_EVERY = 7, FREEZE_MAX = 2;
  function today() {
    var d = new Date();
    return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 10, 14)) / 864e5) + 1;
  }
  // Worked out fresh from the days already saved, so nothing new is stored and old saves count as they are.
  // Every 7th day played earns a freeze (hold up to 2). A missed day while a streak is running spends one
  // instead of ending the streak. Today only counts as missed once it is over.
  function streak(results, now) {
    var days = Object.keys(results || {}).map(Number).filter(function (n) { return n > 0; }).sort(function (a, b) { return a - b; });
    var out = { cur: 0, best: 0, freezes: 0, frozen: [], played: days.length, days: days };
    if (!days.length) return out;
    var set = {}; days.forEach(function (d) { set[d] = 1; });
    var end = Math.max(now, days[days.length - 1]), count = 0;
    for (var d = days[0]; d <= end; d++) {
      if (set[d]) {
        out.cur++; count++;
        if (count % FREEZE_EVERY === 0) out.freezes = Math.min(FREEZE_MAX, out.freezes + 1);
      } else if (d < now) {
        if (out.cur > 0 && out.freezes > 0) { out.freezes--; out.frozen.push(d); } else out.cur = 0;
      }
      out.best = Math.max(out.best, out.cur);
    }
    return out;
  }
  function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function plural(n, a, b) { return n + " " + (n === 1 ? a : b); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // a game that became part of another (it has a parent) is not listed on its own: its days count for the parent
  // a save is parsed again only when its text has changed: the result watchers ask for every game's results many times a
  // second while a game is busy (Ballast's frame rate, scorecard 5), and the saves (Ballast's above all) are large
  var RCACHE = {};
  function results(g) {
    var raw = null; try { raw = localStorage.getItem(g.key); } catch (e) {}
    var c = RCACHE[g.key]; if (c && c.raw === raw) return c.res;
    var save = null; try { save = JSON.parse(raw); } catch (e) {}
    var res = (save && save.results) || {}; RCACHE[g.key] = { raw: raw, res: res }; return res;
  }
  function info() {
    var now = today();
    return GAMES.filter(function (g) { return !g.parent; }).map(function (g) {
      var res = results(g), kids = GAMES.filter(function (k) { return k.parent === g.id; });
      // Mystery is done today only when both its modes are (scorecard 6); its streak still counts either one
      // playedToday: either mode counts, for the streak warnings, the streak sheet, today's copied results and the count
      var played = res[now] || kids.some(function (k) { return !k.stop && results(k)[now]; });
      var mine = g.id === "city" ? res[now] && kids.every(function (k) { return k.stop || results(k)[now]; }) : played;
      if (kids.length) { var all = {}; kids.forEach(function (k) { var r = results(k); Object.keys(r).forEach(function (d) { if (r[d]) all[d] = r[d]; }); }); Object.keys(res).forEach(function (d) { if (res[d]) all[d] = res[d]; }); res = all; }
      var s = streak(res, now);
      s.game = g; s.doneToday = !!mine && (!g.doneIf || g.doneIf(results(g)[now])); s.playedToday = !!played && (!g.doneIf || g.doneIf(results(g)[now])); s.res = res;
      return s;
    });
  }
  // ---------- sourced country areas (in use from No. 17) ----------
  // Source for every figure: UN Statistics Division, Demographic Yearbook 2023, Table 3, surface area in km2
  // (see review/areas-sourced.md). Sudan, Kosovo and Taiwan are not in the source and keep their earlier figure.
  var AREA_FROM = 17, MXAREA = {};
  "AF=652864;AL=28748;DZ=2381741;AD=468;AO=1246700;AG=442;AR=2796427;AM=29743;AU=7692024;AT=83878;AZ=86600;BS=13940;BH=778;BD=148460;BB=431;BY=207600;BE=30528;BZ=22965;BJ=114763;BT=38394;BO=1098581;BA=51209;BW=577852;BR=8510417;BN=5765;BG=110372;BF=272969;BI=27834;CV=4033;KH=181035;CM=475650;CA=9984670;CF=622984;TD=1284000;CL=756102;CN=9600000;CO=1141748;KM=2235;CR=51100;HR=56594;CU=109884;CY=9251;CZ=78871;CI=322462;CD=2345410;DK=42947;DJ=23200;DM=750;DO=48671;EC=257215;EG=1002000;SV=21041;GQ=28051;ER=121144;EE=45399;SZ=17363;ET=1104300;FJ=18272;FI=336884;FR=551500;GA=267668;GM=11295;GE=69700;DE=357581;GH=238537;GR=131957;GD=345;GT=108889;GN=245836;GW=36125;GY=214969;HT=27750;HN=112492;HU=93025;IS=103000;IN=3287263;ID=1892410;IR=1630848;IQ=435052;IE=69825;IL=22072;IT=302068;JM=10991;JP=377930;JO=89318;KZ=2724910;KE=591958;KI=726;KW=17818;KG=199949;LA=236800;LV=64594;LB=10452;LS=30355;LR=111369;LY=1676198;LI=160;LT=65286;LU=2586;MG=587041;MW=117726;MY=330621;MV=300;ML=1240192;MT=315;MH=181;MR=1030700;MU=1979;MX=1964375;FM=702;MD=33847;MC=2;MN=1564116;ME=13888;MA=446550;MZ=799380;MM=676577;NA=825229;NR=21;NP=147181;NL=41543;NZ=268107;NI=130374;NE=1267000;NG=923768;KP=120538;MK=25713;NO=323772;OM=309980;PK=796096;PW=459;PS=6020;PA=75320;PG=462840;PY=406752;PE=1285216;PH=300000;PL=312679;PT=92225;QA=11637;CG=342000;RO=238398;RU=17098246;RW=26338;KN=261;LC=616;VC=389;WS=2842;SM=61;SA=2206714;SN=196712;RS=88444;SC=457;SL=72300;SG=734;SK=49035;SI=20273;SB=28896;SO=637657;ZA=1221037;KR=100444;SS=658841;ES=506009;LK=65610;SR=163820;SE=438574;CH=41291;SY=185180;ST=964;TJ=141400;TZ=947303;TH=513140;TL=14954;TG=56785;TO=747;TT=5127;TN=163610;TM=488100;TV=26;TR=783562;UG=241550;UA=603500;AE=71024;GB=244376;US=9833517;UY=173626;UZ=448969;VU=12189;VA=0.44;VE=929690;VN=331345;YE=527968;ZM=752612;ZW=390757".split(";").forEach(function (x) { var kv = x.split("="); MXAREA[kv[0]] = +kv[1]; });
  // where the source's definition differs from the other common one, a comparison that could flip is never asked
  var AREA_FLAG = { AR: 1, CN: 1, DK: 1, FR: 1, IN: 1, MA: 1, NO: 1, PK: 1, RS: 1, UA: 1, US: 1 };
  function puzzleDay() { var m = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && /#day-(\d+)/.exec(location.hash); return m ? +m[1] : today(); }
  // a game's country table passes through here: from No. 17 every country gets its sourced area
  // Three corrections (from No. 18; see review/facts-to-check.md): Botswana's official language is English (Setswana is
  // the national language); Canada and Denmark share a land border on Hans Island (2022); South Africa's highest
  // point is shown by its usual name, Mafadi, with the Sotho name the country pack uses.
  var FIX_FROM = 18, MAFADI = "Mafadi (Ntheledi)";
  function fixNames(o) { // the fact tables Voyage and Dead Reckoning carry beside the country table
    try { var z = o && o["South Africa"]; if (!z) return o; if (Array.isArray(z)) z.forEach(function (v, i) { if (typeof v === "string") z[i] = v.replace(/^Ntheledi/, MAFADI); }); else Object.keys(z).forEach(function (k) { if (z[k] === "Ntheledi") z[k] = MAFADI; }); } catch (e) {}
    return o;
  }
  if (puzzleDay() >= FIX_FROM) ["VXPACK", "DR_COUNTRIES"].forEach(function (name) { var val = fixNames(window[name]); try { Object.defineProperty(window, name, { configurable: true, enumerable: true, get: function () { return val; }, set: function (v) { val = fixNames(v); } }); } catch (e) {} });
  window.MXA = function (table) {
    window.MXA.names = window.MXA.names || {}; table.forEach(function (c) { if (c.name && c.cid != null) window.MXA.names[c.name.toLowerCase()] = c.cid; });
    if (puzzleDay() >= FIX_FROM) table.forEach(function (c) {
      if (c.cc === "BW" && c.langs) c.langs = ["English"];
      if (c.cc === "CA" && c.next && c.next.indexOf("DK") < 0) c.next = c.next.concat("DK");
      if (c.cc === "DK" && c.next && c.next.indexOf("CA") < 0) c.next = c.next.concat("CA");
    });
    if (puzzleDay() < AREA_FROM) return table;
    window.MXA.byCid = {};
    table.forEach(function (c) { window.MXA.byCid[c.cid] = c; var a = MXAREA[c.cc]; if (!a) return; if (AREA_FLAG[c.cc] && c.area) c.szr = [Math.min(a, c.area), Math.max(a, c.area)]; c.area = a; c.sourced = 1; });
    return table;
  };
  // true when two countries must not be compared: within 2% of each other, or one has two definitions and the answer could flip
  window.MXAclose = function (x, y) {
    var a = x.area || x.pop, b = y.area || y.pop, r = Math.max(a, b) / Math.min(a, b);
    if (r < 1.02) return true;
    var lo = function (c, v) { return c.szr ? c.szr[0] : v; }, hi = function (c, v) { return c.szr ? c.szr[1] : v; };
    return (x.szr || y.szr) ? !(hi(x, a) * 1.02 < lo(y, b) || hi(y, b) * 1.02 < lo(x, a)) : false;
  };
  window.MXAREA = MXAREA;
  /* How often each country's (c) and capital's (p; a: a capital's second name) page on English Wikipedia was read in a month: the middle
   one of December 2025 to November 2026, people only, three figures kept (Wikimedia pageviews API, review/atlas-reads.md). Atlas and
   the Daily Voyage's naming stop rank by it from No. 59. */
  window.MXREAD={c:{"AF":205000,"AL":173000,"DZ":150000,"AD":111000,"AO":90400,"AG":46800,"AR":188000,"AM":178000,"AU":352000,"AT":153000,"AZ":153000,"BS":107000,"BH":136000,"BD":215000,"BB":92800,"BY":153000,"BE":155000,"BZ":104000,"BJ":84400,"BT":113000,"BO":92900,"BA":154000,"BW":76000,"BR":273000,"BN":113000,"BG":137000,"BF":135000,"BI":66200,"CV":135000,"KH":115000,"CM":81700,"CA":354000,"CF":70400,"TD":69000,"CL":117000,"CN":380000,"CO":148000,"KM":53700,"CR":88300,"HR":169000,"CU":140000,"CY":189000,"CZ":217000,"CD":173000,"DK":156000,"DJ":75100,"DM":59800,"DO":125000,"TL":87900,"EC":81500,"EG":186000,"SV":111000,"GQ":84100,"ER":122000,"EE":115000,"SZ":114000,"ET":155000,"FJ":111000,"FI":150000,"FR":284000,"GA":56900,"GM":66700,"GE":193000,"DE":322000,"GH":121000,"GR":158000,"GD":71400,"GT":86200,"GN":56100,"GW":51800,"GY":153000,"HT":121000,"HN":70000,"HU":138000,"IS":155000,"IN":518000,"ID":248000,"IR":341000,"IQ":136000,"IE":140000,"IL":348000,"IT":233000,"CI":94100,"JM":107000,"JP":351000,"JO":126000,"KZ":212000,"KE":99700,"KI":109000,"KW":108000,"KG":141000,"LA":97400,"LV":119000,"LB":153000,"LS":68000,"LR":103000,"LY":112000,"LI":137000,"LT":147000,"LU":134000,"MG":123000,"MW":55000,"MY":198000,"MV":148000,"ML":86300,"MT":182000,"MH":56400,"MR":106000,"MU":201000,"MX":254000,"FM":38700,"MD":106000,"MC":192000,"MN":139000,"ME":154000,"MA":180000,"MZ":77800,"MM":188000,"NA":103000,"NR":93000,"NP":153000,"NL":245000,"NZ":233000,"NI":85000,"NE":78100,"NG":170000,"KP":219000,"MK":124000,"NO":182000,"OM":154000,"PK":268000,"PW":71200,"PA":74200,"PG":119000,"PY":69700,"PE":100000,"PH":261000,"PL":210000,"PT":166000,"QA":136000,"CG":57400,"RO":152000,"RU":337000,"RW":101000,"KN":54900,"LC":62600,"VC":44200,"WS":70000,"SM":97800,"ST":50800,"SA":246000,"SN":91700,"RS":171000,"SC":115000,"SL":78700,"SG":326000,"SK":122000,"SI":133000,"SB":50500,"SO":122000,"ZA":234000,"KR":187000,"SS":94200,"ES":253000,"LK":188000,"SD":106000,"SR":119000,"SE":184000,"CH":207000,"SY":162000,"TJ":90600,"TZ":119000,"TH":178000,"TG":48800,"TO":60700,"TT":95700,"TN":103000,"TM":120000,"TR":293000,"UG":103000,"UA":200000,"AE":265000,"GB":548000,"US":1090000,"UY":98000,"UZ":163000,"VU":79100,"VA":120000,"VE":148000,"VN":200000,"YE":142000,"ZM":65300,"ZW":119000,"TV":62700,"XK":165000},p:{"AF":33800,"AL":26200,"DZ":31200,"AD":10500,"AO":20300,"AG":5960,"AR":66600,"AM":35700,"AU":55900,"AT":88500,"AZ":43300,"BS":30400,"BH":13300,"BD":49700,"BB":10500,"BY":32000,"BE":53400,"BZ":7030,"BJ":6180,"BT":12900,"BO":9850,"BA":52500,"BW":13600,"BR":38900,"BN":11600,"BG":39300,"BF":19500,"BI":5340,"CV":8370,"KH":28400,"CM":12000,"CA":62600,"CF":11900,"TD":11600,"CL":35900,"CN":89900,"CO":43700,"KM":5630,"CR":14200,"HR":34600,"CU":28400,"CY":27000,"CZ":98000,"CD":51000,"DK":68800,"DJ":6420,"DM":3800,"DO":27700,"TL":9620,"EC":25300,"EG":56000,"SV":15400,"GQ":10600,"ER":15000,"EE":40200,"SZ":3240,"ET":49100,"FJ":10700,"FI":46200,"FR":145000,"GA":7770,"GM":8470,"GE":46000,"DE":139000,"GH":25800,"GR":70700,"GD":4200,"GT":16300,"GN":12800,"GW":5470,"GY":17700,"HT":20000,"HN":13600,"HU":79400,"IS":52300,"IN":59800,"ID":89700,"IR":48400,"IQ":46900,"IE":77900,"IL":119000,"IT":113000,"CI":9070,"JM":21000,"JP":131000,"JO":25400,"KZ":38900,"KE":37900,"KI":2770,"KW":15100,"KG":21900,"LA":17500,"LV":34100,"LB":43000,"LS":6740,"LR":19900,"LY":24400,"LI":12600,"LT":35800,"LU":19600,"MG":17900,"MW":6870,"MY":65200,"MV":19400,"ML":13700,"MT":25200,"MH":8840,"MR":15700,"MU":10600,"MX":113000,"FM":4240,"MD":24100,"MC":192000,"MN":48200,"ME":17600,"MA":24200,"MZ":13200,"MM":18000,"NA":21200,"NR":4390,"NP":37600,"NL":88600,"NZ":41600,"NI":9180,"NE":9320,"NG":25700,"KP":42700,"MK":29000,"NO":52400,"OM":29500,"PK":38400,"PW":10100,"PA":24500,"PG":22400,"PY":17600,"PE":35800,"PH":53500,"PL":65300,"PT":61500,"QA":36200,"CG":15400,"RO":44700,"RU":88700,"RW":16500,"KN":6180,"LC":4400,"VC":3550,"WS":7330,"SM":5670,"ST":7610,"SA":57100,"SN":24800,"RS":55600,"SC":7650,"SL":12600,"SG":326000,"SK":43500,"SI":40000,"SB":6190,"SO":33600,"ZA":38900,"KR":70100,"SS":12900,"ES":76100,"LK":27200,"SD":24600,"SR":13900,"SE":61200,"CH":28700,"SY":52200,"TJ":16100,"TZ":10300,"TH":75300,"TG":7460,"TO":6570,"TT":17600,"TN":21300,"TM":22400,"TR":39700,"UG":31200,"UA":48100,"AE":56500,"GB":227000,"US":204000,"UY":29400,"UZ":42500,"VU":6040,"VA":120000,"VE":22600,"VN":41400,"YE":22200,"ZM":10700,"ZW":27500,"TV":6170,"XK":23600},a:{"Mbabane":9100,"La Paz":25700,"Cape Town":64500,"Bloemfontein":27600,"Sri Jayawardenepura Kotte":10100,"Ciudad de la Paz":18200,"Tarawa":16700}};

  // ---------- the weekly arc ----------
  // No. 1 was a Saturday. Monday is the gentlest day and Saturday the hardest; f scales a game's one difficulty dial
  // (above 1 is easier). A game that follows the arc sets window.MX_ARC and its header says the day's level in words.
  function weekLevel(n) { return [["Sun", "medium", 1], ["Mon", "gentlest", 1.3], ["Tue", "easy", 1.2], ["Wed", "fairly easy", 1.1], ["Thu", "medium", 1], ["Fri", "hard", 0.9], ["Sat", "hardest", 0.8]].map(function (w) { return { day: w[0], word: w[1], f: w[2] }; })[(6 + n - 1) % 7]; }
  function arcLabel() { var a = window.MX_ARC, n = document.getElementById("num"); if (a && n && n.textContent && n.textContent.indexOf(a.word) < 0 && /No\. \d+/.test(n.textContent) && !/archive/.test(n.textContent)) /* an archive puzzle says its own day's level, not today's */ n.textContent = n.textContent.replace(/(No\. \d+)/, "$1 \u00b7 " + a.day + " \u00b7 " + a.word); }

  // ---------- the steeper week ----------
  // The first puzzle played by scorecard 6's harder rules: Mystery country by size, Crossings' par by weekday, a stricter
  // Daily Voyage, Atlas's rule of the day, a narrower Ballast deck. Every game reads the number from here, and so does the
  // copy (data-from / data-until, below). To move it, change this line alone, then run `npm run golden` in tests/. It has to
  // be at least two days after the release goes live, and a Monday, so its first week runs from gentlest to hardest.
  var STEEP = 52; // Monday 4 January 2027
  // The first puzzle played by scorecard 7's rules (Atlas by how well known a country is, the closed country in Crossings, the
  // joined-up Daily Voyage, naming the place in Mystery, Ballast's line above any one country). Same conditions as STEEP.
  var NINE = 59; // Monday 11 January 2027
  // Mystery city's place in its list for puzzle n. The list was made with Sunday hardest. From No. 22 Saturday and Sunday
  // trade places; from STEEP the days match the level they show: Friday takes the list's Saturday city (hard), Saturday its
  // Sunday city (hardest) and Sunday its Friday city (medium). The game and the hints page both read this.
  function cityIndex(n) {
    var w = (n - 1) % 7; // 0 Saturday, 1 Sunday ... 6 Friday
    if (n >= STEEP) return w === 6 || w === 0 ? n + 1 : w === 1 ? n - 2 : n;
    return n >= 22 && w < 2 ? (w ? n - 1 : n + 1) : n;
  }
  // Copy that is true only on some days: data-from="45" shows from that number on, data-until="45" before it. "steep"
  // stands for STEEP. Without a script a page shows the newest rules (the data-until half carries "hidden" in the page itself).
  function datedCopy(root) {
    // an archive puzzle's page says the rules of that puzzle's day, not today's
    // (the Mystery games write the number on the page; a finished #yesterday, for one, opens today's puzzle)
    var past = /^#past-(\d+)$/.exec(location.hash), own = document.getElementById("legend"), n = past ? +past[1] : +(own && own.getAttribute("data-no")) || puzzleDay() - (location.hash === "#yesterday" ? 1 : 0), num = function (v) { return v === "steep" ? STEEP : v === "nine" ? NINE : +v; };
    Array.prototype.forEach.call(root.querySelectorAll("[data-from],[data-until]"), function (e) {
      var f = e.getAttribute("data-from"), u = e.getAttribute("data-until");
      e.hidden = !!(f && n < num(f)) || !!(u && n >= num(u)); e.style.display = e.hidden ? "none" : "";
    });
    Array.prototype.forEach.call(root.querySelectorAll("template"), function (t) { if (t.content) datedCopy(t.content); });
  }

  // One streak for the whole site: a day counts when any game was finished that day (freezes work as they do per game).
  function siteStreak() {
    var all = info(), now = today(), days = {}, n = 0;
    all.forEach(function (s) { Object.keys(s.res).forEach(function (d) { if (+d > 0 && s.res[d]) days[d] = 1; }); if (s.playedToday) n++; });
    var st = streak(days, now); st.today = !!days[now]; st.doneToday = n; st.total = all.length; return st;
  }
  function untilNext() { var d = new Date(), m = Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 60000)); return Math.floor(m / 60) + "h " + (m % 60) + "m"; }
  // the line every finish screen carries
  // The best line reads only this player's own saved daily results for this game (one per day, so a game counts once);
  // an archive day, a practice round or a first ever game makes no claim (scorecard 6: "Your best" after a first play).
  function bestText(me, shareEl) {
    if (shareEl && (shareEl.hidden || !shareEl.offsetParent)) return ""; // no share line on show (a Ballast voyage, practice): no daily best either
    var mine = ownResult(shareEl && shareEl.textContent); if (!mine || !me) return "";
    var save = {}; try { save = JSON.parse(localStorage.getItem(me.key) || "{}") || {}; } catch (e) {}
    var res = save.results || {}, now = today(); if (!res[mine.n] || mine.n > now) return "";
    var book = {}; Object.keys(res).forEach(function (d) { var r = res[d], v = r && (r.score != null ? r.score : r.total != null ? r.total : null); if (+d > 0 && +d <= now && typeof v === "number") book[+d] = v; });
    if (book[mine.n] == null) book[mine.n] = mine.score;
    var cur = book[mine.n], before = Object.keys(book).filter(function (d) { return +d !== mine.n; }).map(function (d) { return book[d]; });
    if (!before.length) return "";
    var prev = Math.max.apply(null, before), best = Math.max(prev, cur), y = book[mine.n - 1];
    var u = UNIT[me.id] || function (n) { return Number(n).toLocaleString("en-US") + " points"; }, vs = y == null ? "" : cur > y ? " Beat yesterday's " + u(y) + "." : cur === y ? " Same as yesterday." : " Yesterday: " + u(y) + ".";
    return (cur > prev ? "A new personal best." : cur === prev ? "Equal to your best: " + u(best) + "." : "Your best: " + u(best) + ".") + vs;
  }
  function dailyText() {
    var st = siteStreak();
    return (st.today ? "Played today: day " + st.cur + " of your Mapelago streak." : st.cur ? "Your Mapelago streak: " + st.cur + (st.cur === 1 ? " day." : " days.") : "Finish any game to start a streak.") + " Next puzzles in " + untilNext() + ".";
  }
  function siteText(sst) { return sst.today ? "Played today: " + sst.doneToday + " of " + sst.total + " games. Day " + sst.cur + " of your streak." : sst.cur ? "Your streak is " + sst.cur + (sst.cur === 1 ? " day" : " days") + ": finish any game today to keep it." : "Finish any game today to start your streak."; }
  // what today's list shows, game by game: not played, one Mystery mode played, all done
  function daySig() { return info().map(function (x) { return x.doneToday ? 2 : x.playedToday ? 1 : 0; }).join(""); }
  function dailyLine() {
    // a game was just finished: the list of today's games is drawn again, so no card still says "You're here" or "last game left"
    var sec0 = document.querySelector(".mx-today"), app0 = document.querySelector(".app");
    if (sec0 && app0 && sec0.getAttribute("data-sig") !== daySig()) { sec0.parentNode.removeChild(sec0); today_games(app0); }
    var top = document.querySelector(".mx-site"); if (top) { var tmp = document.createElement("p"); siteLineInto(tmp); if (top.textContent !== tmp.textContent) siteLineInto(top); }
    markPlayed();
    var done = document.getElementById("done"), end = document.getElementById("endModal"), box = null, after = null;
    if (done && !done.hidden) { box = done.querySelector(".panel") || done; after = box.querySelector(".row2"); }
    else if (end && !end.hidden) { box = document.getElementById("endBody"); after = box && box.querySelector(".also"); }
    if (!box) return;
    var bt = bestText(here(), document.getElementById("shareText") || document.querySelector("#endBody .share")), p = box.querySelector(".mx-daily"), t = dailyText() + (bt ? " " + bt : ""), tw = weekLevel(today() + 1); t += " Tomorrow: " + ({ Sun: "Sunday", Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" })[tw.day] + ", " + tw.word + ".";
    if (!p) { p = document.createElement("p"); p.className = "mx-daily"; if (after && after.parentNode === box) box.insertBefore(p, after.nextSibling); else box.appendChild(p); }
    if (p.textContent !== t) p.textContent = t;
    // one stats panel for every game, under the streak line, in the same words (scorecard 5); each game's own streak
    // line is hidden (CSS below), so a result screen has one streak line
    var me = here(), s = me && info().filter(function (x) { return x.game.id === topId(me); })[0];
    if (s) {
      var sp = box.querySelector(".mx-stats"); if (!sp) { sp = document.createElement("p"); sp.className = "mx-stats"; sp.setAttribute("aria-label", "Your stats: " + s.game.name); p.parentNode.insertBefore(sp, p.nextSibling); }
      var html = [[s.played, "Played"], [s.cur, "Streak"], [s.best, "Best streak"], [s.freezes, s.freezes === 1 ? "Freeze" : "Freezes"]].map(function (c) { return "<span><b>" + c[0] + "</b>" + c[1] + "</span>"; }).join("");
      if (sp.innerHTML !== html) sp.innerHTML = html;
    }
  }
  // No trick prompts (scorecard 6). In Atlas and in the Daily Voyage's naming stop, from STEEP on, an answer that turns on a
  // technicality, a dispute or on what counts as "official" costs nothing: the game says why and asks again.
  // Every sentence below has its source in review/atlas-prompts.md.
  var ALMOST = [
    [/exactly one land neighbour/, { CA: "Canada also meets Denmark, on Hans Island.", DK: "Denmark also meets Canada, on Hans Island.", MA: "Morocco also meets Spain, at Ceuta and Melilla." }],
    [/French is an official/, { MU: "French is widely used in Mauritius, but it isn't official there.", LB: "French is widely used in Lebanon, but only Arabic is official.", DZ: "French is widely used in Algeria, but it isn't official.", MA: "French is widely used in Morocco, but it isn't official.", TN: "French is widely used in Tunisia, but only Arabic is official.", IT: "French is official in the Aosta Valley, not in all of Italy." }],
    [/English is an official/, { ER: "Eritrea's constitution names no official language.", SD: "Sources differ on English in Sudan.", MG: "English was official in Madagascar only from 2007 to 2010.", MY: "Malaysia's official language is Malay.", BN: "Brunei's official language is Malay.", LK: "English is Sri Lanka's link language, not an official one." }],
    [/Arabic is an official/, { ER: "Eritrea's constitution names no official language.", IL: "Arabic has had a special status in Israel since 2018, but it isn't official." }],
    [/Swahili is an official/, { CD: "Swahili is a national language in DR Congo, but only French is official." }],
    [/Russian is an official/, { TJ: "Tajikistan's official language is Tajik." }],
    [/German is an official/, { NA: "German is widely recognised in Namibia, but only English is official.", IT: "German is official in South Tyrol, not in all of Italy." }],
    [/Italian is an official/, { SI: "Italian is official in a few of Slovenia's coastal towns, not in the whole country.", HR: "Italian is official in parts of Istria, not in all of Croatia." }],
    [/Spanish is an official/, { BZ: "Spanish is widely spoken in Belize, but English is the official language." }],
    [/uses the US dollar/, { KH: "US dollars are common in Cambodia, but its currency is the riel.", BS: "US dollars are common in the Bahamas, but its currency is the Bahamian dollar.", LB: "US dollars are common in Lebanon, but its currency is the pound.", SO: "US dollars are common in Somalia, but its currency is the shilling." }]
  ];
  // countries on the edge of two continents, with the one the games don't count them in
  var EDGE = { GE: "Europe", AM: "Europe", AZ: "Europe", KZ: "Europe", CY: "Asia", EG: "Asia", TL: "Oceania", ID: "Oceania" };
  // land without inland water, in km², where leaving the water out changes who is bigger (the figures the games show include it)
  var DRY = { BS: 10010, GM: 10120, GW: 28120, JM: 10831, LB: 10230 };
  function withThe(n) { return (/^(Bahamas|Central African Republic|Comoros|Czech Republic|Democratic Republic of the Congo|Dominican Republic|Gambia|Maldives|Marshall Islands|Netherlands|Philippines|Republic of the Congo|Seychelles|Solomon Islands|United Arab Emirates|United Kingdom|United States)$/.test(n) ? "the " : "") + n; }
  // c: the country named, { cc, name, continent, area }. there(continent): would the prompt take it if it lay in that continent?
  // sized(name): the country a size prompt compares with. Returns the reason, or "" when the answer is simply wrong.
  function nearly(ask, c, there, sized) {
    var hit = ALMOST.filter(function (x) { return x[1][c.cc] && x[0].test(ask); })[0], up = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); }, m, o;
    if (hit) return hit[1][c.cc];
    if (EDGE[c.cc] && there(EDGE[c.cc])) return up(withThe(c.name)) + " counts as " + c.continent + " here.";
    if ((m = / in ([A-Z][A-Za-z ]+?) that covers/.exec(ask)) && c.continent.indexOf(m[1]) < 0) return ""; // the wrong continent: simply wrong, whatever its size
    if ((m = /covers (?:more|less) land than (?:the )?(.+)\.$/.exec(ask)) && (o = sized(m[1])) && o.cc !== c.cc) {
      if (Math.abs(o.area - c.area) < o.area * 0.05) return up(withThe(c.name)) + " and " + withThe(o.name) + " are almost the same size.";
      if ((o.area - c.area) * ((DRY[o.cc] || o.area) - (DRY[c.cc] || c.area)) < 0) { var big = o.area > c.area ? o : c; return up(withThe(big.name)) + " is larger than " + withThe(big === o ? c.name : o.name) + " only if you count its water."; }
    }
    return "";
  }
  // A page left open past midnight (0.15.90): back at it on a new day it opens the new day. The home page still said "Done for today" the
  // next morning, and Crossings, Ballast and the Daily Voyage dealt yesterday's puzzle. busy() is true while a game is under way: that
  // one is left alone. (Mystery and Atlas look after themselves.)
  function newDay(busy) {
    var born = today(), look = function () { if (!document.hidden && today() !== born && !(busy && busy())) location.reload(); };
    document.addEventListener("visibilitychange", look); window.addEventListener("pageshow", look); window.addEventListener("focus", look);
    // and a page that stays in view all night, once nobody has touched it for ten minutes: a result is never taken from under someone's eyes
    var used = Date.now(); ["pointerdown", "keydown", "wheel", "scroll"].forEach(function (e) { window.addEventListener(e, function () { used = Date.now(); }, { passive: true, capture: true }); });
    setInterval(function () { if (Date.now() - used > 6e5) look(); }, 60000);
  }
  window.MXS = { newDay: newDay, streak: streak, info: info, today: today, games: GAMES, siteStreak: siteStreak, untilNext: untilNext, weekLevel: weekLevel, puzzleDay: puzzleDay, steep: STEEP, nine: NINE, nearly: nearly, cityIndex: cityIndex, shareCard: function () { return shareImageClick({ id: "daily" }); }, card: function (t, id) { return inkCard(t, id); }, inkOn: function () { return isInk(); }, modeLine: function (g) { return modeLine(g); } };

  var CSS = '.mx-stats~.stats{display:none}.mx-risk{display:block;margin:0 0 10px;line-height:1.45;padding:8px 12px;border:var(--bw,2px) solid var(--line,#000);border-radius:var(--r,12px);background:var(--tint,#dcedf5);color:var(--ink,#000);font-size:14px;font-weight:600}'
    + '.mx-risk a{color:inherit;font-weight:800}'
    + '.mx-link{background:none;border:0;padding:4px 0;font:inherit;font-weight:800;text-decoration:underline;text-underline-offset:3px;color:inherit;cursor:pointer;min-height:44px}'
    + '.mxm{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:12px;background:var(--scrim,rgba(0,0,0,.32))}.mxm[hidden]{display:none}'
    + '.mxs{position:relative;width:min(560px,100%);max-height:calc(100vh - 24px);max-height:calc(100svh - 24px);overflow:auto;background:var(--paper,#fff);color:var(--ink,#000);border:var(--bw,2px) solid var(--line,#000);border-radius:var(--r,12px);padding:18px 18px 22px}'
    + '.mxs h2{margin:0 44px 12px 0;font-size:22px}.mxs h3{margin:18px 0 6px;font-size:16px}.mxs p{margin:6px 0;font-size:14.5px;line-height:1.4}'
    + '.mxs .x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:var(--bw,2px) solid var(--line,#000);border-radius:var(--r-tool,10px);background:var(--paper,#fff);color:inherit;font-size:22px;cursor:pointer}'
    + '.mx-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:8px 0;border-top:1.5px solid var(--rule,#c9e1ec)}'
    + '.mx-row b{font-size:15px}.mx-row .n{font-size:13.5px;color:var(--ink-2,#3d4a52);grid-column:1/-1}'
    + '.mx-cal{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}.mx-cal i{width:13px;height:13px;border:1.5px solid var(--ink,#000);border-radius:3px;font-style:normal;font-size:9px;line-height:10px;text-align:center}'
    + '.mx-cal i.p{background:var(--accent,#b4237d)}.mx-cal i.f{border-style:dashed}.mx-cal i.t{outline:2px solid var(--focus,#b4237d);outline-offset:1px}'
    + '.mxs textarea{width:100%;min-height:76px;box-sizing:border-box;font:12px ui-monospace,monospace;border:1.5px solid var(--line,#000);border-radius:8px;padding:6px}'
    + '.mxs .btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.mxs .btns button{min-height:44px;padding:0 14px;border:var(--bw,2px) solid var(--line,#000);border-radius:var(--r-btn,12px);background:var(--paper,#fff);color:inherit;font:inherit;font-weight:800;cursor:pointer}'
    + '.mxs .btns .go{background:var(--accent,#b4237d);color:var(--on-accent,#fff)}'
    + '.mx-help{border:var(--bw,2px) solid var(--line,#000);border-radius:var(--r,12px);background:var(--paper,#fff);color:var(--ink,#000);width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 24px);max-height:calc(100svh - 24px);box-sizing:border-box;padding:16px;overflow:auto}.mx-help::backdrop{background:rgba(0,0,0,.45)}.mx-help h2{margin:0 0 8px;font-size:21px}.mx-help p,.mx-help li{margin:0 0 8px;font-size:15px;line-height:1.4}.mx-help ul,.mx-help ol{margin:0 0 10px;padding-left:20px}.mx-help .act{width:100%;margin-top:4px}#mxHelpBtn{font-weight:800;font-size:20px}#done .row2>:nth-child(3):last-child{grid-column:1/-1}#doneTitle:focus{outline:none}@keyframes mxPop{0%{transform:scale(1)}40%{transform:scale(1.06)}100%{transform:scale(1)}}@keyframes mxShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}.mx-pop{animation:mxPop .35s ease-out}.mx-shake{animation:mxShake .4s ease-out}@keyframes mxHand{0%,100%{transform:translate(-50%,6px)}50%{transform:translate(-50%,-4px) scale(.92)}}.mx-hand{position:absolute;z-index:40;font-size:34px;line-height:1;pointer-events:none;transform:translate(-50%,0);animation:mxHand 1.1s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.mx-hand{animation:none}}svg.mx-emb{display:inline-block;width:.8em;height:.8em;vertical-align:-.05em;margin-left:.15em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}@media (max-width:420px){svg.mx-emb{display:none}}#storm.banner{padding:6px 10px;margin-bottom:8px;line-height:1.3}@keyframes mxIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}#done:not([hidden]),#shown:not([hidden]),#choice:not([hidden]),#quiz:not([hidden]),.mx-help[open]{animation:mxIn .25s ease-out}@media (prefers-reduced-motion:reduce){#done,#shown,#choice,#quiz,.mx-help{animation:none!important}}canvas.mx-mini{display:block;width:100%;height:72px;margin:6px 0;border-radius:10px}canvas.mx-mini[hidden]{display:none}.app:has(canvas.mx-mini:not([hidden])) .wheelbox.asked{display:none}.act[hidden],.linkbtn[hidden],.mx-img[hidden]{display:none!important}.mx-daily{margin:6px 0;font-size:13.5px;font-weight:700;line-height:1.3}#done .panel>.mx-daily,#endBody>.mx-daily{order:4}#done:has(.mx-daily) .panel>.next,#endBody:has(.mx-daily)>.next{display:none}.mx-site{font-weight:700}'
    + '@keyframes mxFirst{0%,100%{box-shadow:0 0 0 0 transparent}50%{box-shadow:0 0 0 5px var(--accent,#b4237d)}}.mx-fresh [data-first]{animation:mxFirst 1.6s ease-in-out infinite;border-radius:var(--r-btn,12px)}@media (prefers-reduced-motion:reduce){.mx-fresh [data-first]{animation:none;box-shadow:0 0 0 4px var(--accent,#b4237d)}}'
    + '.mx-today{grid-column:1/-1;margin:36px 0 0}.mx-today h2{margin:0 0 10px;font-size:20px}'
    + '.mx-cards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}'
    + '.mx-card a{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;align-items:start;height:100%;box-sizing:border-box;padding:10px 12px;min-height:44px;border:var(--bw,2px) solid var(--line,#000);border-bottom-width:var(--lip,6px);border-radius:var(--r,12px);background:var(--paper,#fff);color:var(--ink,#000);text-decoration:none}'
    + '.mx-card .ic{grid-row:span 3;font-size:26px;line-height:1.1}.mx-card b{font-size:16px;line-height:1.2}.mx-card .ab{font-size:13px;line-height:1.3;color:var(--ink-2,#3d4a52)}.mx-modes{display:block;margin-top:2px;font-size:13px;font-weight:800;color:var(--accent-ink,#b4237d)}'
    + '.mx-card .st{font-size:12.5px;font-weight:800;color:var(--accent-ink,#b4237d)}.mx-card.done a{background:var(--tint,#dcedf5)}.mx-card.here a{outline:3px solid var(--accent,#b4237d);outline-offset:-3px}'
    + '.mx-next{margin:10px 0 0;font-size:15px;font-weight:600}.mx-next a{display:inline-block;padding:4px 0;font-weight:800;color:inherit}'
    + '.mx-passport{margin:18px 0 0}.mx-passport h3{margin:0 0 4px;font-size:17px}.mx-passport p{margin:0 0 8px;font-size:14px}.mx-passport ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}.mx-passport li{display:grid;justify-items:center;gap:2px;padding:6px 2px;border:1.5px dashed var(--line,#000);border-radius:8px;font-size:12px}.mx-passport b{font-size:11px;letter-spacing:-1px;color:var(--accent-ink,#b4237d);word-break:break-all;text-align:center;line-height:1.1}'
    + '.mx-vs{margin:0 0 10px;padding:10px 12px;border:var(--bw,2px) solid var(--line,#000);border-radius:var(--r,12px);background:var(--tint,#dcedf5);color:var(--ink,#000)}.mx-vs-cols{display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center}.mx-vs-cols span{display:block;font-size:13px;font-weight:600}.mx-vs-cols b{font-size:34px;font-weight:800;font-style:var(--num-style,normal)}.mx-vs p{margin:6px 0 0;font-weight:700;text-align:center}.mx-vs .mx-link{display:block;margin:0 auto}'
    + '.mx-ver{margin:14px 0 0;font-size:12px;color:var(--ink-2,#3d4a52)}'
    + '.mx-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:10px 0 0;padding:0;text-align:center}.mx-stats span{display:grid;gap:2px;padding:6px 2px;border:1.5px solid var(--rule,#c9e1ec);border-radius:8px;font-size:12px;font-weight:600;color:var(--ink-2,#3d4a52)}.mx-stats b{font-size:20px;line-height:1;color:var(--ink,#000)}'
    + '#done #streakNote,#done #streak,#endBody #streakNote,#done .streak-note{display:none!important}'
    + '.mx-modes{display:flex;flex-wrap:wrap;gap:0 4px}.mx-tick{color:var(--accent-ink,#b4237d);font-weight:800}'
    + '.mx-past{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}.mx-past li{display:flex;justify-content:space-between;gap:10px;padding:8px 10px;border:1.5px solid var(--rule,#c9e1ec);border-radius:8px}.mx-past a{font-weight:800;color:inherit}';

  // Addresses come with or without ".html" (mapelago.com/bigger and the previews' /bigger work too), and the home
  // page as "/", "/index" or "/index.html". Pages inside a folder (/games/, /about/) are not games.
  function topId(g) { return g && (g.parent || g.id); } // a mode of another game (Mystery's Country) counts as that game
  function pageKey(p) { p = String(p || "").replace(/^\.?\//, "").replace(/\.html$/, ""); return p === "index" ? "" : p; } // the home page ("" or index) is the hub, not a game
  function here() {
    var parts = location.pathname.split("/"), f = parts.pop();
    if (parts.filter(Boolean).length) return undefined;
    return GAMES.filter(function (g) { return pageKey(g.url) === pageKey(f) || (g.pages || []).some(function (u) { return pageKey(u) === pageKey(f); }); })[0];
  }

  // 5.2 a note on every game page when another game's streak is waiting for today
  function riskNote(app) {
    var me = here();
    var risk = info().filter(function (s) { return s.cur >= 3 && !s.playedToday && (!me || s.game.id !== topId(me)); });
    if (!risk.length) return;
    var el = document.createElement("p");
    el.className = "mx-risk"; el.setAttribute("role", "status");
    el.innerHTML = risk.map(function (s) {
      return s.freezes
        ? "Play <a href=\"" + s.game.url + "\">" + esc(s.game.name) + "</a> today to keep your " + s.cur + "-day streak without using a freeze."
        : "Your " + s.cur + "-day <a href=\"" + s.game.url + "\">" + esc(s.game.name) + "</a> streak ends at midnight.";
    }).join("<br>");
    var head = app.querySelector("header");
    if (head && head.parentNode === app) app.insertBefore(el, head.nextSibling); else app.insertBefore(el, app.firstChild);
  }

  // 5.3 one place for every game's streak, with the last 30 days
  function sheet() {
    var m = document.getElementById("mxStreaks");
    if (m) return m;
    m = document.createElement("div");
    m.className = "modal mxm"; m.id = "mxStreaks"; m.hidden = true;
    m.innerHTML = '<div class="mxs" role="dialog" aria-modal="true" aria-labelledby="mxT"><button class="x" id="closeMxs" aria-label="Close">×</button><h2 id="mxT">Your streaks</h2><div id="mxBody"></div>'
      + '<h3>Move your streaks to another device</h3><p>Copy your save code here, then paste it on the other device. Days you have already played there are kept.</p>'
      + '<div class="btns"><button class="go" id="mxCopy">Copy save code</button></div>'
      + '<p><label for="mxPaste">Paste a save code from another device:</label></p><textarea id="mxPaste" spellcheck="false" autocomplete="off"></textarea>'
      + '<div class="btns"><button id="mxLoad">Load it</button></div><p id="mxSay" role="status"></p></div>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) { if (e.target === m) m.hidden = true; });
    m.querySelector("#closeMxs").onclick = function () { m.hidden = true; };
    m.querySelector("#mxCopy").onclick = copyCode;
    m.querySelector("#mxLoad").onclick = loadCode;
    return m;
  }
  function openSheet() {
    var m = sheet(), now = today();
    m.querySelector("#mxBody").innerHTML = info().map(function (s) {
      var cal = "";
      for (var d = now - 29; d <= now; d++) {
        if (d < 1) continue;
        var p = !!s.res[d], f = s.frozen.indexOf(d) >= 0;
        cal += '<i class="' + (p ? "p" : f ? "f" : "") + (d === now ? " t" : "") + '" title="No. ' + d + (p ? ": played" : f ? ": a freeze covered it" : ": not played") + '">' + (f ? "❄" : "") + "</i>";
      }
      return '<div class="mx-row"><b><a href="' + s.game.url + '">' + esc(s.game.name) + "</a></b><span>" + (s.doneToday ? "Done today" : s.playedToday ? "Played today" : "Not played today") + "</span>"
        + '<span class="n">' + plural(s.played, "day", "days") + " played. Streak " + s.cur + ", best " + s.best + (s.freezes ? ". \u{1F9CA} " + plural(s.freezes, "freeze", "freezes") + " ready" : "") + (s.frozen.length ? ". Freezes have saved it " + plural(s.frozen.length, "time", "times") : "") + ".</span>"
        + '<span class="mx-cal" role="img" aria-label="Last 30 days: ' + Object.keys(s.res).filter(function (k) { return k > now - 30; }).length + ' played">' + cal + "</span></div>";
    }).join("") + "<p>Every 7 days you play a game earns a streak freeze for that game (hold up to 2). A freeze covers a day you miss, so one gap doesn't end your streak.</p>";
    m.querySelector("#mxSay").textContent = "";
    m.hidden = false;
  }

  // 5.4 save code: every Mapelago save on this device, compressed when the browser can
  function b64(bytes) { var s = ""; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function unb64(t) { t = t.replace(/-/g, "+").replace(/_/g, "/"); var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  async function pack(text) {
    var bytes = new TextEncoder().encode(text);
    if (window.CompressionStream) {
      var z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
      return "MAPELAGO-Z" + b64(z);
    }
    return "MAPELAGO-J" + b64(bytes);
  }
  async function unpack(code) {
    var m = /MAPELAGO-([ZJ])([A-Za-z0-9_-]+)/.exec(code.replace(/\s+/g, ""));
    if (!m) throw new Error("bad");
    var bytes = unb64(m[2]);
    if (m[1] === "Z") bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  async function copyCode() {
    var all = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^dailycity:/.test(k)) all[k] = localStorage.getItem(k); }
    var code = await pack(JSON.stringify(all)), say = document.getElementById("mxSay");
    try { await navigator.clipboard.writeText(code); say.textContent = "Save code copied. Paste it on your other device."; }
    catch (e) { var t = document.getElementById("mxPaste"); t.value = code; t.select(); say.textContent = "Select the code above and copy it."; }
  }
  // Merge, never overwrite: days already played on this device stay as they are.
  function merge(mine, theirs) {
    if (!mine || typeof mine !== "object") return theirs;
    if (!theirs || typeof theirs !== "object") return mine;
    ["results", "games"].forEach(function (f) {
      if (theirs[f] && typeof theirs[f] === "object") {
        mine[f] = mine[f] && typeof mine[f] === "object" ? mine[f] : {};
        Object.keys(theirs[f]).forEach(function (d) { if (!(d in mine[f])) mine[f][d] = theirs[f][d]; });
      }
    });
    Object.keys(theirs).forEach(function (k) { if (!(k in mine)) mine[k] = theirs[k]; });
    return mine;
  }
  async function loadCode() {
    var say = document.getElementById("mxSay"), data;
    try { data = await unpack(document.getElementById("mxPaste").value); } catch (e) { say.textContent = "That doesn't look like a Mapelago save code. Copy it again and paste the whole thing."; return; }
    var n = 0;
    Object.keys(data).forEach(function (k) {
      if (!/^dailycity:/.test(k) || typeof data[k] !== "string") return;
      var mineRaw = localStorage.getItem(k), theirs = data[k], out = theirs;
      if (mineRaw !== null) {
        var a = null, b = null;
        try { a = JSON.parse(mineRaw); b = JSON.parse(theirs); } catch (e) { a = null; }
        out = a && b && typeof a === "object" ? JSON.stringify(merge(a, b)) : mineRaw;
      }
      localStorage.setItem(k, out); n++;
    });
    say.textContent = "Loaded " + plural(n, "save", "saves") + ". Reloading…";
    setTimeout(function () { location.reload(); }, 900);
  }


  // 18.6 a share image for the games that had none, drawn from their own share text
  var TURTLE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200"><g fill="#9fc98b" stroke="#000000" stroke-width="2.2" stroke-linejoin="round"><path d="M45.5 24h9v12h-9z"/><path d="M50 8c6 0 9.5 5 9.5 10.5S56 28 50 28s-9.5-4-9.5-9.5S44 8 50 8z"/><path d="M32 41C21 30 9 30 8.5 37.5c-.4 5.6 9 10 23.5 12z"/><path d="M68 41c11-11 23-11 23.5-3.5.4 5.6-9 10-23.5 12z"/><path d="M35 73c-9 4-16 11-12 15 4.5 3.8 12-3 17-10z"/><path d="M65 73c9 4 16 11 12 15-4.5 3.8-12-3-17-10z"/><path d="M46.5 80 50 91l3.5-11z"/></g><circle cx="46" cy="16.5" r="1.8" fill="#000000"/><circle cx="54" cy="16.5" r="1.8" fill="#000000"/><rect x="29" y="34" width="42" height="43" rx="15" fill="#ffffff" stroke="#000000" stroke-width="2.4"/><rect x="34.2" y="39.2" width="10.8" height="10.8" fill="#ffffff" stroke="#000000" stroke-width="1.4"/><rect x="45" y="39.2" width="10.8" height="10.8" fill="#dcedf5" stroke="#000000" stroke-width="1.4"/><rect x="55.800000000000004" y="39.2" width="10.8" height="10.8" fill="#a9d3e8" stroke="#000000" stroke-width="1.4"/><rect x="34.2" y="50" width="10.8" height="10.8" fill="#9fc98b" stroke="#000000" stroke-width="1.4"/><rect x="45" y="50" width="10.8" height="10.8" fill="#b4237d" stroke="#000000" stroke-width="1.4"/><path d="M50.4 58.9c-.7-1.4-3-3.3-3-5.2a3 3 0 0 1 6 0c0 1.9-2.3 3.8-3 5.2z" fill="#ffffff"/><circle cx="50.4" cy="53.8" r="1" fill="#b4237d"/><rect x="55.800000000000004" y="50" width="10.8" height="10.8" fill="#f3d98a" stroke="#000000" stroke-width="1.4"/><rect x="34.2" y="60.800000000000004" width="10.8" height="10.8" fill="#a9d3e8" stroke="#000000" stroke-width="1.4"/><rect x="45" y="60.800000000000004" width="10.8" height="10.8" fill="#dcedf5" stroke="#000000" stroke-width="1.4"/><rect x="55.800000000000004" y="60.800000000000004" width="10.8" height="10.8" fill="#ffffff" stroke="#000000" stroke-width="1.4"/></svg>';
  // Ink & Lantern share card: a dark episode cover with the game's panel and a rust score stamp, the same for everyone
  // the address of a drawing in ink/, with the page's own version: after a release nobody sees a saved old picture (0.15.92)
  function inkPic(name) { var l = document.querySelector('link[href*="ink.css"]'); return (l ? l.getAttribute("href") : "ink.css").replace("ink.css", "ink/" + name + ".svg"); }
  // The picture on each result card, drawn from the player's own share line (its marks per round, never an answer):
  // the Daily Voyage's route, Crossings' stepping stones, Dead Reckoning's pins, Fathoms' depths, Bigger?'s ten tiles and
  // Ballast's own stack. On aged chart paper, inked; false when a game has no picture of its own.
  var INK_MARK = { "⚓": "#9FB39A", "\u{1F9ED}": "#D9A55B", "\u{1F30A}": "#7E9C93", "\u{1F3AF}": "#A8442E", "\u{1F4CD}": "#D9A55B", "⛵": "#E3D3A8",
    "\u{1F7E9}": "#9FB39A", "\u{1F7E8}": "#D9A55B", "\u{1F7E7}": "#C9773A", "\u{1F7E5}": "#A8442E", "⬜": "#EFE6CF", "\u{1F7E6}": "#7E9C93", "\u{1F419}": "#3d5650",
    "\u{1F41F}": "#7E9C93", "\u{1F4A1}": "#F3C46B", "\u{1F4E6}": "#C9A257", "\u{1F3D9}": "#D9A55B", "\u{1F5FA}": "#9FB39A", "✅": "#A8442E", "\u{1F97E}": "#C9A257", "❌": "#3a3530", "\u23ED": "#EFE6CF" };
  function inkMarks(line) { return Array.from(line || "").filter(function (c) { return /\S/.test(c) && c !== "️" && c !== "‍"; }); }
  function inkArtFor(id, x, W, H, lines, rnd, art) {
    var marks = inkMarks(lines[1]), col = function (m) { return INK_MARK[m] || "#C9A257"; };
    var paper = function () {
      x.fillStyle = "#CDB98E"; x.fillRect(0, 0, W, H);
      x.strokeStyle = "rgba(20,17,13,.16)"; x.lineWidth = 1.5; for (var gx = 0; gx <= W; gx += 86) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); } for (var gy = 0; gy <= H; gy += 86) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
      x.strokeStyle = "rgba(90,69,32,.35)"; x.lineWidth = 1.2; for (var i = 0; i < 160; i++) { var hx = rnd() * W, hy = rnd() * H, a = -0.7 + (rnd() - .5) * .4, l = 6 + rnd() * 10; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + Math.cos(a) * l, hy + Math.sin(a) * l); x.stroke(); }
    };
    var blob = function (cx, cy, r, fill) { x.beginPath(); for (var i = 0; i <= 14; i++) { var a = i / 14 * Math.PI * 2, rr = r * (1 + (rnd() - .5) * .12); x[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath();
      x.save(); x.translate(-4, 4); x.fillStyle = "rgba(20,17,13,.55)"; x.fill(); x.restore(); x.fillStyle = fill; x.fill(); x.lineWidth = 5; x.strokeStyle = "#14110d"; x.stroke(); };
    var label = function (t, tx, ty, size, align) { x.font = (size || 34) + "px 'Patrick Hand SC', cursive"; x.textAlign = align || "center"; x.lineWidth = 7; x.strokeStyle = "#EFE6CF"; x.strokeText(t, tx, ty); x.fillStyle = "#14110d"; x.fillText(t, tx, ty); x.textAlign = "left"; };
    // a small sign in pen on a stone: a boot, a compass, waves, a lamp (the hint), a cross, a pass
    var SIGN = { "\u{1F97E}": "M-5-8H1V-2C1 1 3 2 6 2.6C8 3 8.5 4.5 8.5 6.5H-5.5V2.5C-5.5 0-4.5-1-5-4ZM-5.5 4.5H8M1-5H-1.5M1-2.5H-1.5", "\u{1F9ED}": "M0-7.5L2.700 0L0 7.5L-2.700 0ZM-7.5 0H-5M5 0H7.5M-2.700 0H2.700", "\u{1F30A}": "M-8-2Q-5.5 2-3-2Q-.5 2 2-2Q4.5 2 7-2M-6 4Q-3.5 8-1 4Q1.5 8 4 4", "\u{1F4A1}": "M-2.5 4C-2.5 1.5-5 .5-5-2.5A5 5 0 0 1 5-2.5C5 .5 2.5 1.5 2.5 4ZM-2 7H2", "\u274C": "M-4.5-4.5L4.5 4.5M4.5-4.5L-4.5 4.5", "\u23ED": "M-5-4.5L0 0L-5 4.5M1-4.5L6 0L1 4.5",
      "\u{1F976}": "M0-8V8M-7-4L7 4M-7 4L7-4M-2.5-6.5L0-4L2.5-6.5M-2.5 6.5L0 4L2.5 6.5", "\u2744": "M0-7V7M-6-3.5L6 3.5M-6 3.5L6-3.5", "\u{1F324}": "M-8 3.5H8M-4.2 3.5A4.2 4.2 0 0 1 4.2 3.5M0-3.5V-6.5M-5-1L-7.2-3.2M5-1L7.2-3.2", "\u2600": "M-3.4 0A3.4 3.4 0 1 0 3.4 0A3.4 3.4 0 1 0-3.4 0M0-5.6V-8M0 5.6V8M-5.6 0H-8M5.6 0H8M-4-4L-5.7-5.7M4-4L5.7-5.7M-4 4L-5.7 5.7M4 4L5.7 5.7", "\u{1F525}": "M0-8C1-4.5 5-2.5 5 2.5A5 5 0 0 1-5 2.5C-5 0-3.5-1.5-2.8-4C-1.5-3.5-.5-5.5 0-8Z", "\u2705": "M-5.5 .5L-1.8 4.5L6-5" };
    var sign = function (m, cx, cy, k) { if (!SIGN[m] || !window.Path2D) return; x.save(); x.translate(cx, cy); x.scale(k, k); x.lineWidth = 1.7; x.lineCap = x.lineJoin = "round"; x.strokeStyle = m === "\u274C" ? "#EFE6CF" : "#14110d"; x.stroke(new Path2D(SIGN[m])); x.restore(); };
    // the player's own marks in order and a line of the share text, on a strip of paper clear of the stamp
    var strip = function (words, marks, ink) {
      var step = Math.min(66, 410 / marks.length), size = 36; x.font = size + "px 'Patrick Hand SC', cursive"; while (x.measureText(words).width > 400 && size > 22) x.font = --size + "px 'Patrick Hand SC', cursive";
      var wide = Math.max(x.measureText(words).width, step * marks.length) + 44;
      x.save(); x.translate(48, 438); x.rotate(-.014); x.fillStyle = "rgba(20,17,13,.6)"; x.fillRect(-7, 7, wide, 130); x.fillStyle = "#EFE6CF"; x.fillRect(0, 0, wide, 130); x.lineWidth = 4; x.strokeStyle = "#14110d"; x.strokeRect(0, 0, wide, 130);
      marks.forEach(function (m, i) { var cx = 22 + step * (i + .5); blob(cx, 88, step * .42, ink[m] || col(m)); sign(m, cx, 88, step * .034); });
      x.fillStyle = "#14110d"; x.font = size + "px 'Patrick Hand SC', cursive"; x.fillText(words, 22, 42); x.restore();
    };
    if (/^(city|country)$/.test(id || "")) { // Mystery: how hot each pin was, in order (never where)
      var pins = lines.slice(2, -1).map(function (l) { return Array.from(l)[0]; }).filter(function (m) { return SIGN[m]; }); if (!art || !pins.length) return false;
      x.drawImage(art, 0, 0, W, H); strip(lines[1].replace(/^[^A-Za-z0-9]+/, ""), pins, { "\u{1F976}": "#6f9bb0", "\u2744": "#b4cdd0", "\u{1F324}": "#E8CF85", "\u2600": "#D9964A", "\u{1F525}": "#C4553A", "\u2705": "#8fac6b" }); return true;
    }
    if (id === "ballast" && window.MX_SHARE_ART) { paper(); try { if (MX_SHARE_ART(x, { x: 40, y: 30, w: W - 80, h: H - 60 })) return true; } catch (e) {} return false; }
    if (!marks.length || !/^(daily|crossings|reckoning|fathoms|bigger)$/.test(id || "")) return false;
    if (id === "crossings" && window.MX_SHARE_CHART && MX_SHARE_CHART(x, W, H, label)) { // the day's own chart with its two ends (crossings.html, 0.15.92); over it the guesses in order, on a strip clear of the stamp
      x.strokeStyle = "#EFE6CF"; x.lineWidth = 27; x.strokeRect(13, 13, W - 26, H - 26); x.strokeStyle = "#14110d"; x.lineWidth = 5; x.strokeRect(26, 26, W - 52, H - 52);
      x.lineWidth = 8; x.setLineDash([67.33, 67.33]); x.strokeRect(15, 15, W - 30, H - 30); x.setLineDash([]);
      strip((lines[2] || "").replace(/^.*? \u00b7 /, ""), marks, { "\u{1F9ED}": "#C9773A", "\u{1F30A}": "#7E9C93" });
      return true;
    }
    if (id !== "fathoms") paper();
    if (id === "daily" || id === "crossings") {
      // a dashed route across the chart, one stop per mark
      var n = marks.length, pts = [];
      for (var i = 0; i < n + (id === "crossings" ? 2 : 0); i++) { var t = (i + .5) / (n + (id === "crossings" ? 2 : 0)); pts.push([60 + t * (W - 120), H * .52 + Math.sin(t * Math.PI * 2.2) * H * .2]); }
      x.setLineDash([18, 14]); x.lineWidth = 6; x.strokeStyle = "#14110d"; x.beginPath(); pts.forEach(function (p, i) { x[i ? "lineTo" : "moveTo"](p[0], p[1]); }); x.stroke(); x.setLineDash([]);
      if (id === "crossings") {
        var ends = /^(.*) to (.*?) ·/.exec(lines[2] || "") || [];
        blob(pts[0][0], pts[0][1], 40, "#C9A257"); blob(pts[pts.length - 1][0], pts[pts.length - 1][1], 40, "#C9A257");
        // the route as dots only: no country names on the image (scorecard 5: the names gave the route away)
        // a guess on a shortest route sits on the path in sand; one off it steps off the path, orange (1 or 2 borders
        // off) or sea green (3 or more), so the route and the detours read apart at a glance
        var OFF = { "\u{1F9ED}": "#C9773A", "\u{1F30A}": "#7E9C93", "\u274C": "#3a3530" };
        marks.forEach(function (m, i) { var p = pts[i + 1]; if (OFF[m]) { p = [p[0], p[1] + 40]; x.setLineDash([6, 6]); x.lineWidth = 3; x.strokeStyle = "#14110d"; x.beginPath(); x.moveTo(pts[i + 1][0], pts[i + 1][1]); x.lineTo(p[0], p[1]); x.stroke(); x.setLineDash([]); } blob(p[0], p[1], 26, OFF[m] || col(m)); });
        // last, so no stone covers them
        if (ends[1]) label(ends[1], pts[0][0] - 30, pts[0][1] - 60, 34, "left"); if (ends[2]) label(ends[2], pts[pts.length - 1][0] + 30, pts[pts.length - 1][1] - 60, 34, "right");
      } else {
        // each stop: its name (from the share line, from No. 16) and how it went: a tick for full marks, a half for some, a cross for none
        var named = / \u00b7 /.test(lines[2] || "") ? lines[2].split(" \u00b7 ").map(function (w) { return w.replace(/[^A-Za-z ]/g, "").trim(); }) : null, names = named || ["PIN", "BIGGER", "CROSSING", "STOP 4"], how = { "\u2693": "\u2713", "\u{1F9ED}": "\u00bd", "\u{1F30A}": "\u2717" }, sea = art && window.MX_SEA;
        if (sea) { x.drawImage(art, 0, 0, W, H); pts = sea.at; } // the Daily Voyage's own sea and islands (daily.js, 0.15.92)
        marks.forEach(function (m, i) { var p = pts[i]; if (!sea) blob(p[0], p[1], 44, col(m)); label(how[m] || String(i + 1), p[0], p[1] + 14, 44); label(String(names[i] || "").toUpperCase(), p[0], p[1] + 92, 30); });
      }
      return true;
    }
    if (id === "reckoning") {
      // five pins pushed into the chart, each ringed by how close it landed
      var spots = [[.16, .35], [.36, .62], [.52, .3], [.7, .58], [.86, .36]], q = { "\u{1F3AF}": 3, "\u{1F4CD}": 2, "\u{1F9ED}": 1, "\u{1F7E9}": 2, "\u{1F7E8}": 1 };
      marks.slice(0, 5).forEach(function (m, i) {
        var cx = spots[i][0] * W, cy = spots[i][1] * H, rings = q[m] || 0;
        for (var r = 3; r >= 1; r--) { x.beginPath(); x.arc(cx, cy, 22 * r, 0, Math.PI * 2); x.strokeStyle = r <= rings ? "#14110d" : "rgba(20,17,13,.25)"; x.lineWidth = r <= rings ? 4 : 2; x.stroke(); }
        x.lineWidth = 5; x.strokeStyle = "#14110d"; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + 26, cy - 70); x.stroke(); blob(cx + 30, cy - 80, 20, col(m));
      });
      return true;
    }
    if (id === "fathoms") {
      // one line sounded per prompt: the deeper the answer, the longer the line. A wrong answer or a pass scores 0: it stays at the surface
      var deep = { "\u{1F7E9}": .25, "\u{1F7E8}": .45, "\u{1F7E7}": .6, "\u{1F7E5}": .75, "\u{1F41F}": .52, "\u{1F419}": .8, "\u{1F30A}": .2, "\u274C": 0, "\u23ED": 0 }, sea = Math.round(H * .18), cell = { "\u{1F30A}": 0, "\u{1F41F}": 1, "\u{1F419}": 2 };
      if (art) x.drawImage(art, 0, 0, W, H, 0, 0, W, H); else { paper(); x.fillStyle = "rgba(126,156,147,.55)"; x.fillRect(0, sea, W, H - sea); }
      marks.forEach(function (m, i) {
        var cx = 78 + i * (416 / Math.max(6, marks.length - 1)), d = deep[m] != null ? deep[m] : .5, cy = sea + d * (H - sea); // clear of the score stamp
        if (d) { [[7, "#14110d"], [3, "#EFE6CF"]].forEach(function (c) { x.lineWidth = c[0]; x.strokeStyle = c[1]; x.beginPath(); x.moveTo(cx, sea); x.lineTo(cx, cy); x.stroke(); }); blob(cx, sea, 12, "#A8442E"); }
        if (cell[m] == null || !art) return blob(cx, cy, d ? 26 : 22, col(m)), d || sign(m, cx, cy, 2.1);
        blob(cx, cy, 33, "#EFE6CF"); x.drawImage(art, cell[m] * 52, 602, 52, 52, cx - 23, cy - 23, 46, 46);
      });
      return true;
    }
    // Bigger?: ten tiles, cities and countries in turn
    marks.slice(0, 10).forEach(function (m, i) { var cx = 90 + (i % 4) * 150, cy = H * [.2, .48, .76][Math.floor(i / 4)]; /* rows of 4, 4 and 2, clear of the score seal */ x.save(); x.translate(cx, cy); x.rotate((rnd() - .5) * .12);
      x.fillStyle = "rgba(20,17,13,.55)"; x.fillRect(-56, -48, 120, 104); x.fillStyle = col(m); x.fillRect(-60, -52, 120, 104); x.lineWidth = 5; x.strokeStyle = "#14110d"; x.strokeRect(-60, -52, 120, 104); x.restore(); });
    return true;
  }
  function inkCard(text, id) {
    var lines = text.split("\n"), W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d"), rnd = inkRand(1126);
    var head = lines[0].split(" \u{1F422} "), title = head[0].replace(/^Mapelago /, ""), score = head[1] || "";
    var no = (title.match(/No\. (\d+)/) || [0, ""])[1], game = title.replace(/ No\. \d+.*$/, "");
    // Mystery in Quick mode: its first line ends "mystery city, quick mode" with no score, and the pins are on the next line
    var quick = /mystery (city|country), quick mode/i.exec(title); if (quick) { game = "Mystery " + quick[1].toLowerCase(); score = ((/([1-5X]\/5)/.exec(lines[1] || "") || [])[1] || "") + " pins"; }
    var last = lines[lines.length - 1] || "", ask = last.replace(/\s*\S+$/, ""), url = (last.match(/\S+$/) || [""])[0].replace(/#.*$/, "");
    var wob = function (pts, w, col) { x.beginPath(); x.lineWidth = w; x.strokeStyle = col; x.lineCap = "round"; pts.forEach(function (p, i) { var px = p[0] + (rnd() - .5) * 5, py = p[1] + (rnd() - .5) * 5; if (i) x.quadraticCurveTo((px + p[0]) / 2 + (rnd() - .5) * 6, (py + p[1]) / 2 + (rnd() - .5) * 6, px, py); else x.moveTo(px, py); }); x.stroke(); };
    var draw = function (art) {
      x.fillStyle = "#101316"; x.fillRect(0, 0, W, H);
      var g = x.createRadialGradient(W * .94, H * .02, 10, W * .94, H * .02, W * .9); g.addColorStop(0, "rgba(255,196,120,.34)"); g.addColorStop(.4, "rgba(255,170,90,.1)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      // the panel's border, inked by hand: each side overshoots the corner
      wob([[30, 58], [W - 40, 50]], 7, "#EFE6CF"); wob([[W - 52, 34], [W - 58, H - 40]], 8, "#EFE6CF"); wob([[W - 30, H - 58], [36, H - 52]], 8, "#EFE6CF"); wob([[54, H - 32], [60, 36]], 7, "#EFE6CF");
      // ink blots in the corners
      [[86, 1270, 22], [1010, 120, 14], [990, 1250, 9]].forEach(function (b) { x.fillStyle = "rgba(0,0,0,.75)"; x.beginPath(); for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2, r = b[2] * (.7 + rnd() * .6); x[i ? "lineTo" : "moveTo"](b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r); } x.fill(); });
      x.textBaseline = "alphabetic";
      x.fillStyle = "#F0B070"; x.font = "56px 'Patrick Hand SC', cursive"; x.fillText("MAPELAGO", 110, 170);
      var ep = no ? "No. " + no : "", cx = 110; x.font = "150px Anton, Impact, sans-serif"; /* "No. N" everywhere, as in the game headers */
      Array.from(ep).forEach(function (ch) { x.save(); x.translate(cx, 320); x.rotate((rnd() - .5) * .07); x.fillStyle = "#000"; x.fillText(ch, 6, 6); x.fillStyle = "#F3EAD3"; x.fillText(ch, 0, 0); x.restore(); cx += x.measureText(ch).width + 2; });
      x.fillStyle = "#EFE6CF"; x.font = "78px Anton, Impact, sans-serif"; x.fillText(game, 112, 420);
      x.save(); x.translate(110, 470); x.rotate(-.012); x.fillStyle = "#000"; x.fillRect(14, 14, 860, 602);
      if (!inkArtFor(id, x, 860, 602, lines, rnd, art) && art) x.drawImage(art, 0, 0, 860, 602);
      x.restore();
      // the score stamp: a round rubber seal, on a sheet of its own so that its bare patches show the card
      var sm = /^([\d,.\/X]+)\s*(.*)$/.exec(score) || [0, score, ""], sc = sm[1], sub = sm[2].toUpperCase(), sl = document.createElement("canvas"), k = sl.getContext("2d"), i, j;
      var bit = function (g, cx, cy, r, n, wide) { g.beginPath(); for (var a = 6.2832 * rnd(), j = 0; j < n; j++) { var q = r * (0.6 + 0.8 * rnd()); g.lineTo(cx + Math.cos(a + j * 6.2832 / n) * q * wide, cy + Math.sin(a + j * 6.2832 / n) * q); } g.fill(); };
      sl.width = sl.height = 460; k.translate(230, 230); k.textAlign = "center"; k.lineJoin = "round";
      [[174, 7], [160, 0], [142, 3]].forEach(function (g) {
        k.fillStyle = k.strokeStyle = g[0] > 150 ? "#A8442E" : "#F6EEDC"; k.lineWidth = g[1]; k.beginPath();
        for (i = 0; i < 72; i++) { var a = i / 72 * Math.PI * 2, r = g[0] * (1 + .012 * Math.sin(3 * a + 1) + (rnd() - .5) * .014); k.lineTo(Math.cos(a) * r, Math.sin(a) * r * .94); } k.closePath(); k[g[1] ? "stroke" : "fill"]();
      });
      k.font = (sc.length > 6 ? 70 : sc.length > 4 ? 92 : 120) + "px Anton, Impact, sans-serif"; k.fillText(sc, 0, sub ? 28 : 40);
      if (sub) { k.font = "40px 'Patrick Hand SC', cursive"; k.fillText(sub, 0, 82); }
      k.globalCompositeOperation = "destination-out"; // the patches, most at the lower left
      for (i = 0; i < 260; i++) { var a = 6.2832 * rnd(), q = 180 * Math.sqrt(rnd()), px = Math.cos(a) * q, py = Math.sin(a) * q; if (rnd() * 520 < 320 + px - py) continue; bit(k, px, py, .8 + 2.4 * rnd() * rnd(), 5, 1.5); }
      x.save(); x.translate(800, 1000); x.rotate(-.2); x.drawImage(sl, -230, -230); x.fillStyle = "#A8442E";
      [[-196, 96, 7], [-206, 118, 4], [190, -112, 6], [204, -84, 3.5], [168, 142, 5]].forEach(function (d) { bit(x, d[0], d[1], d[2], 9, 1); }); // drops beside it
      x.restore(); x.textAlign = "left";
      // the caption box: cream, inked border, hand lettering
      x.fillStyle = "#000"; x.fillRect(118, 1150, 640, 110); x.fillStyle = "#EFE6CF"; x.fillRect(110, 1142, 640, 110);
      wob([[104, 1144], [756, 1140]], 4, "#14110d"); wob([[752, 1136], [754, 1258]], 4, "#14110d"); wob([[758, 1252], [106, 1256]], 4, "#14110d"); wob([[110, 1260], [108, 1136]], 4, "#14110d");
      var cap = ask || (id === "fathoms" ? "How deep can you go?" : "To be continued..."), cs = 44; /* Atlas's text ends in its bare address */ x.font = cs + "px 'Patrick Hand SC', cursive"; while (x.measureText(cap).width > 600 && cs > 26) { cs -= 2; x.font = cs + "px 'Patrick Hand SC', cursive"; }
      x.fillStyle = "#14110d"; x.fillText(cap, 132, 1192);
      x.fillStyle = "#7a2d1c"; x.font = "38px 'Patrick Hand SC', cursive"; x.fillText(url || "mapelago.com", 132, 1236);
      return c;
    };
    var fonts = document.fonts && document.fonts.load ? Promise.all(["150px Anton", "40px 'Patrick Hand SC'"].map(function (f) { return document.fonts.load(f); })).catch(function () {}) : Promise.resolve();
    return fonts.then(function () {
      return new Promise(function (done, fail) {
        var finish = function (img) { try { done(draw(img)); } catch (e) { fail(e); } }; // a drawing error must end the wait, not leave the button spinning
        (id === "daily" && window.MX_SEA ? Promise.resolve(MX_SEA.svg(inkMarks(lines[1]))) : fetch(inkPic(id === "fathoms" ? "sounding" : "art/" + (id || "home"))).then(function (r) { return r.text(); })).then(function (svg) {
          var img = new Image(); img.onload = function () { finish(img); }; img.onerror = function () { finish(null); };
          img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
        }).catch(function () { finish(null); });
      });
    });
  }
  function shareImage(text, me) {
    if (isInk()) return inkCard(text, me && me.id);
    var lines = text.split("\n"), W = 1080, H = 1350, c = document.createElement("canvas");
    c.width = W; c.height = H;
    var x = c.getContext("2d"), font = "Overpass, 'Helvetica Neue', Arial, sans-serif";
    x.fillStyle = "#e6f1f7"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#fff"; x.fillRect(48, 48, W - 96, H - 96); x.lineWidth = 6; x.strokeStyle = "#000"; x.strokeRect(48, 48, W - 96, H - 96);
    x.fillStyle = "#dcedf5"; x.beginPath(); x.moveTo(51, H - 260); x.quadraticCurveTo(W / 2, H - 330, W - 51, H - 260); x.lineTo(W - 51, H - 51); x.lineTo(51, H - 51); x.fill();
    var head = lines[0].split(" \u{1F422} "), title = head[0].replace(/^Mapelago /, ""), score = head[1] || "";
    x.fillStyle = "#000"; x.font = "italic 800 84px " + font; x.fillText(title.replace(/ No\. \d+$/, ""), 300, 190);
    x.font = "600 44px " + font; x.fillStyle = "#3d4a52"; x.fillText("Mapelago · " + (title.match(/No\. \d+$/) || [""])[0], 300, 255);
    x.fillStyle = "#000"; x.font = "italic 800 " + (score.length > 10 ? 120 : 170) + "px " + font; x.fillText(score.replace(/ points$/, ""), 110, 520);
    if (/points$/.test(score)) { x.font = "600 46px " + font; x.fillStyle = "#3d4a52"; x.fillText("points", 116, 590); }
    // marks as shapes, so they read the same on every phone
    var marks = Array.from(lines[1] || "").filter(function (ch) { return /\S/.test(ch) && ch !== "️"; }), size = Math.min(110, Math.floor((W - 220) / Math.max(1, marks.length)) - 12);
    // a game can draw its own picture in place of the marks (Ballast: the outline of the stack)
    var art = false; try { art = !!(window.MX_SHARE_ART && window.MX_SHARE_ART(x, { x: 110, y: 640, w: W - 220, h: 380 })); } catch (e) { art = false; }
    if (art) marks = [];
    marks.forEach(function (m, i) {
      var px = 110 + i * (size + 12), py = 680;
      x.lineWidth = 5; x.strokeStyle = "#000"; x.setLineDash([]);
      var fill = { "✅": "#b4237d", "\u{1F7E6}": "#2c7bb6", "\u{1F7E8}": "#f3d98a", "⬜": "#ffffff", "⚓": "#a9d3e8", "\u{1F4A1}": "#f3d98a", "\u{1F97E}": "#b4237d", "\u{1F9ED}": "#f3d98a", "\u{1F30A}": "#a9d3e8", "\u{1F419}": "#2c7bb6", "\u{1F41F}": "#f3d98a", "\u{1F4CD}": "#b4237d", "\u26F5": "#dcedf5", "\u{1F4E6}": "#c08a50" }[m];
      if (m === "❌") { x.setLineDash([12, 8]); x.strokeRect(px, py, size, size); x.setLineDash([]); x.beginPath(); x.moveTo(px + size * .28, py + size * .28); x.lineTo(px + size * .72, py + size * .72); x.moveTo(px + size * .72, py + size * .28); x.lineTo(px + size * .28, py + size * .72); x.stroke(); return; }
      x.fillStyle = fill || MXFILL[m] || "#ffffff"; x.fillRect(px, py, size, size); x.strokeRect(px, py, size, size); // MXFILL: Logbook's heat marks
      if (m === "✅") { x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.moveTo(px + size * .25, py + size * .52); x.lineTo(px + size * .43, py + size * .7); x.lineTo(px + size * .76, py + size * .3); x.stroke(); }
      if (m === "⚓") { x.fillStyle = "#000"; x.font = "800 " + Math.round(size * .6) + "px " + font; x.fillText("⚓", px + size * .2, py + size * .72); }
    });
    var last = lines[lines.length - 1] || "", ask = last.replace(/\s*\S+$/, ""), url = (last.match(/\S+$/) || [""])[0].replace(/#.*$/, "");
    x.fillStyle = "#000"; x.font = "800 56px " + font; x.fillText(ask, 110, H - 180);
    x.fillStyle = "#b4237d"; x.font = "800 46px " + font; x.fillText(url, 110, H - 110);
    return new Promise(function (done) {
      var img = new Image();
      img.onload = function () { x.drawImage(img, 80, 80, 200, 200); done(c); };
      img.onerror = function () { done(c); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(TURTLE);
    });
  }
  async function shareImageClick(me) {
    var t = document.getElementById("shareText"); if (!t) return;
    // the card takes a moment (fonts, maps): the button says so and can't be pressed twice
    var bt = document.querySelector(".mx-img, #imgBtn"), was = bt && bt.textContent;
    if (bt) { if (bt.disabled) return; bt.disabled = true; bt.textContent = "Making your card…"; bt.setAttribute("aria-busy", "true"); }
    var sorry = "";
    try { return await shareImageMake(me, t); } catch (e) { sorry = "No picture this time: copy the text"; }
    finally { if (bt) { bt.disabled = false; bt.textContent = sorry || was; bt.removeAttribute("aria-busy"); if (sorry) setTimeout(function () { bt.textContent = was; }, 5000); } }
  }
  async function shareImageMake(me, t) {
    var c = await shareImage(t.textContent, me), blob = await new Promise(function (r) { c.toBlob(r, "image/jpeg", 0.86); }); // JPEG (scorecard 5: a PNG card was about 1 MB on an iPhone)
    try {
      var f = new File([blob], "mapelago-" + me.id + ".jpg", { type: "image/jpeg" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: t.textContent }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    var m = document.getElementById("mxImg");
    if (!m) {
      m = document.createElement("div"); m.className = "modal mxm"; m.id = "mxImg"; m.hidden = true;
      m.innerHTML = '<div class="mxs" role="dialog" aria-modal="true" aria-labelledby="mxImgT"><button class="x" id="closeMxImg" aria-label="Close">×</button><h2 id="mxImgT">Your result card</h2><p><span class="mx-touch">Press and hold the image to save it, or download it, then post it.</span><span class="mx-mouse">Download the image, then post it.</span></p><img id="mxImgPic" alt="Your result card" style="width:100%;border:2px solid #000;border-radius:8px"><div class="btns"><a class="go" id="mxImgDl" download="mapelago.png" style="display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:2px solid #000;border-radius:12px;text-decoration:none;font-weight:800">Download</a></div></div>';
      document.body.appendChild(m);
      m.querySelector("#closeMxImg").onclick = function () { m.hidden = true; };
      m.addEventListener("click", function (e) { if (e.target === m) m.hidden = true; });
    }
    var url = c.toDataURL("image/jpeg", 0.86);
    m.querySelector("#mxImgPic").src = url; m.querySelector("#mxImgDl").href = url; m.querySelector("#mxImgDl").download = "mapelago-" + me.id + ".jpg";
    m.hidden = false;
  }
  function addImageButton() {
    var me = here(), btn = document.getElementById("shareBtn");
    if (!me || !btn || document.getElementById("imgBtn") || me.id === "city" || me.id === "country") return; // those two make their own
    var b = document.createElement("button");
    b.className = btn.className + " mx-img"; b.type = "button"; b.textContent = "Share image";
    b.onclick = function () { shareImageClick(me); };
    btn.parentNode.insertBefore(b, btn.nextSibling);
  }

  // 18.7 one message for everything you played today
  function todayText() {
    var t = today(), parts = [];
    info().forEach(function (s) {
      var r = s.res[t]; if (!r || !s.playedToday) return; // a stop played on its own page is not the Daily Voyage
      if (s.game.id === "history") { parts.push(s.game.icon + " " + (r.score != null ? r.score : "✓")); return; } // Logbook
      var id = s.game.id, v =
        id === "city" || id === "country" ? (r.q ? (r.won ? r.pins + "/5 quick" : "X/5 quick") : r.score != null ? r.score : "✓") :
        id === "bigger" || id === "bigcountry" ? (r.score != null ? r.score + "/10" : "✓") :
        id === "daily" ? (r.score != null ? r.score + "/100" : "✓") :
        id === "fathoms" ? (r.total != null ? Number(r.total).toLocaleString("en-US") : "✓") :
        id === "stamps" ? (r.got != null ? r.got + "/6" : "✓") :
        id === "crossings" ? (r.score != null ? r.score : "✓") : id === "reckoning" ? (r.total != null ? r.total : "✓") :
        id === "ballast" ? (r.score != null ? Number(r.score).toLocaleString("en-US") : "✓") : "✓";
      parts.push(s.game.icon + " " + v);
    });
    return { n: parts.length, text: "Mapelago today, No. " + t + " \u{1F422}\n" + parts.join(" · ") + "\nmapelago.com/games/" };
  }


  // 13.4 a real celebration for a perfect game; 15.5 the Stamps passport book
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function perfect(me, text) {
    var line = (text.split("\n")[0] || "") + " " + (text.split("\n")[1] || "");
    if (me.id === "history") return /\b800 points\b/.test(line); // Logbook
    if (me.id === "voyage") return /✅{10}/.test(text.replace(/\s/g, ""));
    if (me.id === "bigger" || me.id === "bigcountry") return /\b10\/10\b/.test(line);
    if (me.id === "stamps") return /\b6 of 6\b/.test(line);
    if (me.id === "fathoms") return /7,000 of 7,000/.test(line);
    if (me.id === "crossings") return /\u{1F422} 1,?000 points/u.test(line);
    if (me.id === "reckoning") return /1,000 of 1,000/.test(line);
    return false;
  }
  function confetti(box) {
    if (reduce || !box.animate) return;
    var cs = getComputedStyle(document.documentElement), cols = ["--accent", "--t8", "--t16", "--t32", "--t4"].map(function (v) { return cs.getPropertyValue(v).trim() || "#b4237d"; });
    var layer = document.createElement("div");
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "position:fixed;left:0;right:0;top:0;height:0;pointer-events:none;z-index:80";
    document.body.appendChild(layer);
    for (var i = 0; i < 30; i++) {
      var c = document.createElement("i");
      c.style.cssText = "position:absolute;top:-12px;width:10px;height:10px;border-radius:2px;left:" + (4 + (i * 37) % 92) + "%;background:" + cols[i % cols.length];
      layer.appendChild(c);
      c.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: "translate(" + ((i % 7) - 3) * 16 + "px," + (420 + (i % 5) * 60) + "px) rotate(" + (i % 2 ? 1 : -1) * (220 + i * 9) + "deg)", opacity: 0 }],
        { duration: 1200 + (i % 6) * 120, delay: (i % 9) * 40, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" });
    }
    setTimeout(function () { layer.remove(); }, 2600);
  }
  function passport(done) {
    if (document.getElementById("mxPassport")) return;
    var save = read("dailycity:stamps:v1"), res = (save && save.results) || {}, t = today(), rows = "";
    for (var d = Math.max(1, t - 13); d <= t; d++) {
      var r = res[d], got = r && r.got != null ? r.got : null;
      rows += '<li title="No. ' + d + (got == null ? ": not played" : ": " + got + " of 6") + '"><span>' + d + "</span><b>" + (got == null ? "·" : "■".repeat(got) + "□".repeat(6 - got)) + "</b></li>";
    }
    var sec = document.createElement("section");
    sec.id = "mxPassport"; sec.className = "mx-passport";
    sec.innerHTML = "<h3>Your passport</h3><p>The last two weeks of pages. Each square is a stamp.</p><ol>" + rows + "</ol>";
    done.appendChild(sec);
  }
  // finish.js (0.15.92) comes after the page has loaded, in the standard look only
  function askFinish() {
    var sc = document.querySelector('script[src*="site.js"]'); if (askFinish.on || !sc || !isInk()) return;
    askFinish.on = true; var s = document.createElement("script"); s.async = true; s.src = sc.getAttribute("src").replace("site.js", "finish.js"); document.head.appendChild(s);
  }
  window.MXS.finish = askFinish;
  // the stamp on a result; it lands with a splash only when the game has just ended
  function stamped(box, num, lost, best, fresh) {
    if (!box || !isInk()) return; box.classList.toggle("mx-lost", lost);
    if (fresh && window.MXFinish && MXFinish.press) MXFinish.press(num, { lost: lost, best: best });
  }
  // Mystery's result is a sheet of its own
  function watchSheet(me) {
    var end = document.getElementById("endModal"), fresh = !results(me)[today()]; if (!end) return;
    new MutationObserver(function () { if (end.hidden) return; var lost = !!end.querySelector(".mascot.sad"); stamped(end, end.querySelector(".score > b"), lost, !lost, fresh); fresh = false; }).observe(end, { attributes: true, attributeFilter: ["hidden"] });
  }
  function watchDone() {
    var me = here(), done = document.getElementById("done");
    if (me && document.querySelector("#done, #endModal")) { if (document.readyState === "complete") setTimeout(askFinish, 300); else window.addEventListener("load", function () { setTimeout(askFinish, 300); }); }
    if (me && (me.id === "city" || me.id === "country")) watchSheet(me);
    if (!me || !done || me.id === "city" || me.id === "country") return;
    var seen = false;
    function check(opened) {
      if (done.hidden) return;
      var t = document.getElementById("shareText"), num = done.querySelector(".score > b"), n = num ? num.textContent.trim() : "", best = !seen && !!t && perfect(me, t.textContent);
      // Crossings' practice and Ballast's levels end on the same card: each of them is stamped anew
      stamped(done, num, n === "0", best || !seen && me.id === "daily" && n === "100", opened !== true && (!seen || me.id === "crossings" || me.id === "ballast"));
      if (seen) return;
      seen = true;
      if (me.id === "stamps") passport(done);
      if (best) {
        if (!isInk()) confetti(done);
        var tm = document.getElementById("logoMascot");
        if (tm && tm.animate && !reduce) tm.animate([{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }, { transform: "translateY(0)" }], { duration: 450, iterations: 3 });
      }
    }
    new MutationObserver(check).observe(done, { attributes: true, attributeFilter: ["hidden"] });
    check(true);
  }

  // 16.5 Today's games: a card for every game with today's status, and what to play next
  // Mystery has two modes, each with its own daily puzzle: the card says which are done today
  var MODES = { city: ["City", "country", "Country"] };
  function modeLine(g) {
    var m = MODES[g.id]; if (!m) return "";
    var t = today(), c = !!results(g)[t], k = !!results(GAMES.filter(function (x) { return x.id === m[1]; })[0])[t];
    return '<span class="mx-modes"><span>' + m[0] + " " + (c ? "\u2713" : "\u25CB") + '</span><span class="sep"> \u00b7 </span><span>' + m[2] + " " + (k ? "\u2713" : "\u25CB") + "</span></span>"; // wraps as two lines in a narrow card (scorecard 5: it was clipped)
  }
  // the one shared streak line, with how many of today's games are played and a medal for all of them
  function siteLineInto(sp) {
    sp.textContent = siteText(siteStreak());
    var five = info().filter(function (x) { return !x.game.quiet; }), got = five.filter(function (x) { return x.playedToday; }).length; // either Mystery mode counts, as in the line above it
    if (got === five.length) { var bd = document.createElement("span"); bd.className = "mx-four"; bd.textContent = "\u{1F3C5} All " + five.length + " played today"; sp.appendChild(document.createTextNode(" ")); sp.appendChild(bd); }
    // (scorecard 6: one streak sentence; the count of today's games is already in it)
  }
  // every list of games marks the ones played today: the menus, the home page's list and the All games page (scorecard 5)
  function markPlayed() {
    var done = {}; info().forEach(function (s) { if (s.playedToday) done[pageKey(s.game.url)] = s.game; });
    Array.prototype.forEach.call(document.querySelectorAll("nav a[href], .feat a[href], section > h2 > a[href]"), function (a) {
      var f = (a.getAttribute("href") || "").split("#")[0].split("/").pop(), g = f && done[pageKey(f)];
      if (!g || a.classList.contains("mx-played") || a.closest(".feat")) return; // the home list marks its own
      a.classList.add("mx-played"); var t = document.createElement("span"); t.className = "mx-tick"; t.textContent = " \u2713"; t.setAttribute("aria-label", ", played today"); a.appendChild(t);
    });
  }
  function today_games(app) {
    var me = here();
    // the home page: its featured list is Today's games (one list, scorecard 5); the shared streak line goes under it
    var feat = document.querySelector("nav.feat");
    if (feat && !me) { var hs = document.querySelector(".mx-site") || document.createElement("p"); hs.className = "mx-next mx-site"; siteLineInto(hs); if (!hs.parentNode) feat.parentNode.insertBefore(hs, feat.nextSibling); return; }
    var all = info().filter(function (s) { return !s.game.quiet || (me && topId(me) === s.game.id); });
    var sec = document.createElement("section");
    sec.className = "mx-today"; sec.setAttribute("aria-labelledby", "mxTodayH");
    var next = nextUp(all, me), meLeft = me && all.some(function (s) { return s.game.id === topId(me) && !s.playedToday; });
    var homeCopy = me && me.id === "city" && window.MXCOPY && MXCOPY.home;
    sec.innerHTML = (homeCopy ? '<h2 id="mxTodayH">' + esc(homeCopy.headline) + '</h2><p class="mx-next">' + esc(homeCopy.line) + "</p>" : '<h2 id="mxTodayH">Today\'s games</h2>') + '<ul class="mx-cards">' + all.map(function (s) {
      var g = s.game, isMe = me && g.id === topId(me);
      var st = s.doneToday ? "\u2713 Done today" : isMe ? "You're here" : s.playedToday ? "Played today" : s.cur >= 2 ? s.cur + "-day streak: play today" : "Play";
      return '<li class="mx-card' + (s.doneToday ? " done" : "") + (isMe ? " here" : "") + '"><a href="' + g.url + '"' + (isMe ? ' aria-current="page"' : "") + '><span class="ic" aria-hidden="true">' + g.icon + "</span><b>" + esc(g.name) + '</b><span class="ab">' + esc((window.MXCOPY && MXCOPY.cards && MXCOPY.cards[g.id]) || g.about) + '</span>' + modeLine(g) + '<span class="st">' + st + "</span></a></li>";
    }).join("") + "</ul>" + (next ? '<p class="mx-next">Next up: <a href="' + next.game.url + '">' + esc(next.game.name) + "</a></p>" : '<p class="mx-next">' + (meLeft ? "This is the last game left today." : "Every game done today. See you tomorrow.") + '</p>');
    // the shared streak, under the heading
    var sp = document.createElement("p"); sp.className = "mx-next mx-site"; siteLineInto(sp);
    sec.insertBefore(sp, sec.querySelector(".mx-cards"));
    var tt = todayText();
    if (tt.n >= 2) {
      var share = document.createElement("p"); share.className = "mx-next";
      share.innerHTML = '<button class="mx-link" type="button" id="mxToday">Copy today\'s results (' + tt.n + " games)</button>";
      sec.appendChild(share);
      share.querySelector("button").onclick = async function () {
        var txt = todayText().text, b = this;
        try { await navigator.clipboard.writeText(txt); b.textContent = "Copied. Paste it in your group chat."; }
        catch (e) { window.prompt("Copy your results:", txt); }
      };
    }
    var foot = app.querySelector("footer");
    sec.setAttribute("data-sig", daySig()); // the same signature the redraw check reads (all games), or it redraws on every change to the page
    if (foot && foot.parentNode === app) app.insertBefore(sec, foot); else app.appendChild(sec);
  }

  // 18.5 a friend's challenge link (#c-<number>-<score>) on the games that had none
  var UNIT = { daily: function (n) { return n + " of 100"; }, bigger: function (n) { return n + " of 10"; }, bigcountry: function (n) { return n + " of 10"; }, voyage: function (n) { return n + " points"; },
    fathoms: function (n) { return Number(n).toLocaleString("en-US") + " fathoms"; }, stamps: function (n) { return n + " of 6 stamps"; }, crossings: function (n) { return n + " points"; } };
  function challenge(app) {
    var me = here(), m = /^#c-(\d+)-(\d+)$/.exec(location.hash);
    if (!me || !m || !UNIT[me.id]) return;
    var n = Number(m[1]), t = today();
    if (Math.abs(n - t) > 1) return;
    var el = document.createElement("p");
    el.className = "mx-risk"; el.setAttribute("role", "status");
    el.textContent = n === t
      ? "A friend scored " + UNIT[me.id](m[2]) + " on No. " + n + ". Try to beat it."
      : "A friend scored " + UNIT[me.id](m[2]) + " on No. " + n + ". That is " + (n < t ? "yesterday's" : "tomorrow's") + " puzzle where you are, so today you get No. " + t + ". Play it and send yours back.";
    var head = app.querySelector("header");
    if (head && head.parentNode === app) app.insertBefore(el, head.nextSibling); else app.insertBefore(el, app.firstChild);
  }
  // ---------- Logbook (history game): start ----------
  // Logbook joins streaks, "Today's games", today's combined message, challenge links and the share image.
  // Its page is history.html; its own code is history.js. Merge notes: review/history-merge-notes.md
  GAMES.push({ id: "history", parent: "daily", stop: true, name: "Logbook", key: "dailycity:history:v1", url: "history.html", icon: "\u{1F4DC}", about: "Eight questions on how the world map has changed since 1800." });
  UNIT.history = function (n) { return n + " points"; };
  var MXFILL = { "\u{1F3AF}": "#7a0177", "\u{1F525}": "#e06a00", "\u{1F321}": "#f3d98a", "\u2744": "#a9d3e8", "\u{1F9CA}": "#dcedf5" };
  // ---------- Logbook: end ----------
  // ---------- Dead Reckoning: start ----------
  // Dead Reckoning joins streaks, "Today's games", today's combined message and challenge links. Its page is
  // dead-reckoning.html; its own code is dead-reckoning.js. Merge notes: review/dead-reckoning-merge-notes.md
  GAMES.push({ id: "reckoning", parent: "daily", stop: true, name: "Dead Reckoning", key: "dailycity:reckoning:v1", url: "dead-reckoning.html", icon: "\u{1F4CD}", about: "Tap five places on a blank map. Closer scores more." });
  UNIT.reckoning = function (n) { return Number(n).toLocaleString("en-US") + " of 1,000"; };
  // ---------- Dead Reckoning: end ----------
  // ---------- Ballast ----------
  // Only the Daily Ballast counts for streaks and "Today's games"; the voyages (levels) keep their stars in the same save.
  GAMES.push({ id: "ballast", name: "Ballast", key: "dailycity:ballast:v1", url: "ballast.html", icon: "\u{1F6A2}", about: "Load a ship with real countries. Name them for bonus points." });
  UNIT.ballast = function (n) { return Number(n).toLocaleString("en-US") + " points"; };
  // the lineup from 0.15.88 (item W1): the Daily Voyage, Crossings, Mystery, Ballast, Atlas; stops and modes after them
  (function () { var ORDER = ["daily", "crossings", "city", "ballast", "fathoms"], at = function (g) { var i = ORDER.indexOf(g.id); return i < 0 ? 99 : i; }, idx = GAMES.slice();
    GAMES.sort(function (a, b) { return at(a) - at(b) || idx.indexOf(a) - idx.indexOf(b); }); })();
  // ---------- Ballast: end ----------

  // The first game not yet played today, in menu order, leaving out the one you're on.
  function nextUp(all, me) { return (all || info()).filter(function (s) { return !s.playedToday && !s.game.quiet && (!me || s.game.id !== topId(me)); })[0]; }
  // Every result's "play next" button goes to the first unplayed game (or to All games once everything is done).
  function nextButtons() {
    var me = here(); if (!me) return;
    var n = nextUp(null, me), btns = document.querySelectorAll("#done .row2 a.act.plain, #endBody a.act.plain.also");
    Array.prototype.forEach.call(btns, function (a) {
      var href = n ? n.game.url : "games/", text = n ? "Play " + n.game.name + " next" : "All done today: see every game";
      if (a.getAttribute("href") !== href) a.setAttribute("href", href);
      if (a.textContent !== text) a.textContent = text;
      if (n && isInk()) a.style.setProperty("--next", 'url("' + new URL(inkPic("art/" + n.game.id), location.href).href + '")'); else a.style.removeProperty("--next"); // its picture on the button (ink.css 19D)
    });
  }
  // A small release line in each game's footer, so a bug report can say which version it was.
  function versionLine() {
    var f = document.querySelector(".app > footer"), sc = document.querySelector('script[src*="site.js?v="]');
    if (!f || !sc || f.querySelector(".mx-ver")) return;
    var v = (/[?&]v=([\w.-]+)/.exec(sc.getAttribute("src")) || [])[1]; if (!v) return;
    var p = document.createElement("p"); p.className = "mx-ver"; p.textContent = "Mapelago release " + v;
    f.appendChild(p);
  }

  // Beat my score. A shared result carries #b-<game>-<puzzle>-<mode>-<score>: a two-letter game code and
  // whole numbers only, nothing about the person and never the answer. Everything read from the address is
  // checked against fixed lists and ranges, and only ever written into the page as text.
  var BEAT = {
    city: { code: "mc", max: 1000, modes: 2 }, country: { code: "mn", max: 1000, modes: 2 },
    bigger: { code: "bc", max: 10, modes: 1 }, bigcountry: { code: "bn", max: 10, modes: 1 },
    voyage: { code: "vy", max: 1000, modes: 1 }, fathoms: { code: "fa", max: 7000, modes: 1 },
    stamps: { code: "st", max: 6, modes: 1 }, crossings: { code: "cr", max: 1000, modes: 1 },
    history: { code: "lb", max: 800, modes: 1 },
    reckoning: { code: "dr", max: 1000, modes: 1 },
    ballast: { code: "bl", max: 60000, modes: 1 }
  };
  function gameByCode(c) { var id = Object.keys(BEAT).filter(function (k) { return BEAT[k].code === c; })[0]; return id ? GAMES.filter(function (g) { return g.id === id; })[0] : null; }
  function gameByPage(page) { var k = pageKey(page) || "city"; /* a link to the home page with a result on it is Mystery city's (it lived there) */ return GAMES.filter(function (g) { return pageKey(g.url) === k; })[0]; }
  // the pin a Quick result found it on, from its score, or 0 if it never did. A miss costs 200; on a Saturday 250 from No. 29
  // and 225 from STEEP, where a find on the fifth pin (100) beats any loss (up to 99); before, it scored 0
  function quickPin(day, score) {
    // from NINE finding it is worth 800, naming it 200 more, and a miss costs 150 (170 on a Saturday)
    if (day >= NINE) { var k = (day - 1) % 7 ? 150 : 170, a = (1000 - score) / k, b = (800 - score) / k; a = a === Math.floor(a) ? a : b; return score >= 100 && a >= 0 && a < 5 && a === Math.floor(a) ? a + 1 : 0; }
    var sat = day >= 29 && (day - 1) % 7 === 0, cost = !sat ? 200 : day >= STEEP ? 225 : 250, missed = (1000 - score) / cost;
    return score >= 100 && missed === Math.floor(missed) && missed < 5 ? missed + 1 : 0;
  }
  function said(id, mode, n, day) {
    if (mode === 1) { var pin = quickPin(day, n); return pin ? "found it on pin " + pin + " of 5 in Quick mode" : "didn't find it in 5 pins in Quick mode"; }
    if (id === "city" || id === "country" || id === "crossings") return Number(n).toLocaleString("en-US") + " points";
    if (UNIT[id]) return UNIT[id](n);
    return String(n);
  }
  function parseBeat(hash) {
    var m = /^#b-([a-z]{2})-(\d{1,5})-([0-9])-(\d{1,5})$/.exec(hash || "");
    if (!m) return null;
    var g = gameByCode(m[1]); if (!g) return null;
    var n = Number(m[2]), mode = Number(m[3]), sc = Number(m[4]), b = BEAT[g.id];
    if (n < 1 || n > today() + 1 || mode >= b.modes || sc > b.max) return null;
    return { game: g, n: n, mode: mode, score: sc };
  }
  // the game's own link, old style (#c-<puzzle>-<score>[-<pins>]) or new, turned into the new style
  var LINK = /(mapelago\.com\/)([\w.-]*)#(?:c-(\d+)-(\d+)(?:-\d+)?|b-[a-z]{2}-\d+-\d-\d+)/;
  function upgrade(text) {
    if (typeof text !== "string") return text;
    return text.replace(new RegExp(LINK.source, "g"), function (all, host, page, n, sc) {
      if (n === undefined) return all;
      var g = gameByPage(page); if (!g || !BEAT[g.id]) return all;
      var mode = BEAT[g.id].modes > 1 && /quick mode/i.test(text) ? 1 : 0;
      return host + page + "#b-" + BEAT[g.id].code + "-" + n + "-" + mode + "-" + sc;
    });
  }
  function ownResult(text) {
    var m = /#b-([a-z]{2})-(\d+)-(\d)-(\d+)/.exec(upgrade(text || ""));
    return m ? { n: Number(m[2]), mode: Number(m[3]), score: Number(m[4]) } : null;
  }
  // every copy and share goes out with the new link
  (function wrap() {
    try {
      var cb = navigator.clipboard;
      if (cb && cb.writeText && !cb.__mx) { var w = cb.writeText.bind(cb); cb.writeText = function (t) { return w(upgrade(t)); }; cb.__mx = 1; }
      if (navigator.share && !navigator.__mxs) { var sh = navigator.share.bind(navigator); navigator.share = function (d) { if (d && d.text) d = Object.assign({}, d, { text: upgrade(d.text) }); return sh(d); }; navigator.__mxs = 1; }
    } catch (e) {}
  })();
  function upgradeShown() {
    Array.prototype.forEach.call(document.querySelectorAll("#shareText, .share"), function (el) {
      if (LINK.test(el.textContent) && /#c-/.test(el.textContent)) el.textContent = upgrade(el.textContent);
    });
  }
  var friend = null;
  function beat(app) {
    var me = here(), f = parseBeat(location.hash);
    if (!me || !f) return;
    if (f.game.id !== me.id) { location.replace(f.game.url + location.hash); return; }
    var t = today(), el = document.createElement("p");
    el.className = "mx-risk mx-beat"; el.setAttribute("role", "status");
    if (f.n === t) {
      friend = f;
      el.textContent = "A friend " + (f.mode === 1 ? "" : "scored ") + said(me.id, f.mode, f.score, f.n) + " on today's " + me.name + ". Can you beat it?";
    } else {
      el.appendChild(document.createTextNode("This challenge is for No. " + f.n + ", " + (f.n < t ? "an earlier puzzle" : "which is tomorrow's where you are (your friend is a day ahead)") + ". Today's " + me.name + " is No. " + t + ". "));
      var a = document.createElement("a"); a.href = me.url; a.textContent = "Play today's and send your score back";
      el.appendChild(a);
    }
    var head = app.querySelector("header");
    if (head && head.parentNode === app) app.insertBefore(el, head.nextSibling); else app.insertBefore(el, app.firstChild);
  }
  function compareInto(box, shareEl) {
    if (!friend || !box || box.querySelector(".mx-vs")) return;
    var me = here(), mine = ownResult(shareEl && shareEl.textContent);
    if (!mine || mine.n !== friend.n) return;
    var d = mine.score - friend.score, sec = document.createElement("section");
    sec.className = "mx-vs"; sec.setAttribute("aria-label", "You and your friend");
    var cols = document.createElement("div"); cols.className = "mx-vs-cols";
    [["Your friend", friend], ["You", mine]].forEach(function (x) {
      var c = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span");
      s.textContent = x[0]; b.textContent = x[1].mode === 1 ? (quickPin(x[1].n, x[1].score) || "X") + "/5" : String(x[1].score);
      c.appendChild(s); c.appendChild(b); cols.appendChild(c);
    });
    var v = document.createElement("p");
    v.textContent = (mine.mode !== friend.mode ? "Different modes, so take this lightly: " : "") + (d > 0 ? "You win." : d === 0 ? "A tie." : "Your friend wins this one.");
    var btn = document.createElement("button"); btn.type = "button"; btn.className = "mx-link"; btn.textContent = "Send yours back";
    btn.onclick = async function () {
      var txt = upgrade(shareEl.textContent);
      try { if (navigator.share && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) { await navigator.share({ text: txt }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(txt); btn.textContent = "Copied. Paste it to your friend."; } catch (e) { window.prompt("Copy your result:", txt); }
    };
    sec.appendChild(cols); sec.appendChild(v); sec.appendChild(btn);
    shareEl.parentNode.insertBefore(sec, shareEl);
  }
  function watchEnd() {
    var pending = false;
    new MutationObserver(function () {
      if (pending) return; pending = true;
      setTimeout(function () {
        pending = false; upgradeShown(); nextButtons(); dailyLine();
        var done = document.getElementById("done"), end = document.getElementById("endModal");
        if (done && !done.hidden) compareInto(done, document.getElementById("shareText"));
        if (end && !end.hidden) compareInto(document.getElementById("endBody"), document.querySelector("#endBody .share"));
      }, 30);
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
  }

  window.MXS.beat = { parse: parseBeat, upgrade: upgrade };

  // The rules behind a "?": a page that carries <template id="mxHelp"> gets a ? button in its header, which opens
  // those rules in a dialog. The opening screen then needs only one sentence.
  function helpButton() {
    var t = document.querySelector("template#mxHelp"), top = document.querySelector("header.top");
    if (!t || !top || document.querySelector("#mxHelpBtn")) return;
    var tools = top.querySelector(".tools");
    if (!tools) { tools = document.createElement("div"); tools.className = "tools"; top.appendChild(tools); }
    var b = document.createElement("button"); b.type = "button"; b.className = "tool"; b.id = "mxHelpBtn"; b.setAttribute("data-help", ""); b.setAttribute("aria-label", "How to play"); b.textContent = "?";
    tools.appendChild(b);
    var d = document.createElement("dialog"); d.className = "mx-help"; d.setAttribute("aria-label", "How to play");
    d.appendChild(t.content.cloneNode(true));
    var c = document.createElement("button"); c.type = "button"; c.className = "act"; c.textContent = "Got it"; d.appendChild(c);
    document.body.appendChild(d);
    b.onclick = function () { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); d.scrollTop = 0; /* the browser goes to the first button, at its foot */ };
    c.onclick = function () { if (d.close) d.close(); else d.removeAttribute("open"); };
    d.addEventListener("click", function (e) { if (e.target === d && d.close) d.close(); });
  }

  // First visit to a game: its first action (marked data-first in the page) pulses until it is used once.
  function firstMove() {
    var el = document.querySelector("[data-first]"), key = "mx:seen:" + location.pathname.replace(/.*\//, "").replace(/\.html$/, "");
    if (!el) return;
    try { if (localStorage.getItem(key)) return; } catch (e) { return; }
    document.documentElement.classList.add("mx-fresh");
    // a ten-second demo on a first visit: a pointing hand taps the first thing to do (still, with reduced motion)
    var hand = document.createElement("span"); hand.className = "mx-hand"; hand.setAttribute("aria-hidden", "true"); hand.textContent = "\u{1F446}";
    var place = function () { var r = el.getBoundingClientRect(); if (!r.width) return; hand.style.left = (r.left + window.scrollX + Math.min(r.width * 0.5, 120)) + "px"; hand.style.top = (r.top + window.scrollY + r.height * 0.55) + "px"; };
    // touch screens only: a mouse needs no pointing finger (scorecard 5 saw it on Fathoms at desktop)
    var touch = window.matchMedia ? window.matchMedia("(pointer: coarse)").matches : "ontouchstart" in window;
    if (touch && !/^(city|country|ballast|reckoning)$/.test((here() || {}).id || "")) { document.body.appendChild(hand); place(); window.addEventListener("resize", place); setTimeout(function () { hand.remove(); }, 10000); }
    var ways = ["pointerdown", "keydown", "focusin", "input"];
    var done = function () { hand.remove(); document.documentElement.classList.remove("mx-fresh"); try { localStorage.setItem(key, "1"); } catch (e) {} ways.forEach(function (w) { el.removeEventListener(w, done, true); }); var g = document.getElementById("play"); if (g) g.removeEventListener("pointerdown", done, true); };
    ways.forEach(function (w) { el.addEventListener(w, done, true); });
    var game = document.getElementById("play"); if (game) game.addEventListener("pointerdown", done, true); // any first tap in the game (Pass, a hint) will do
  }

  // Sound on every game: a page whose game has no sound button of its own gets the shared one (the same on/off setting
  // as everywhere else) and three small sounds: a tap on any game button, a rise for a right answer or a finished
  // round, a low note for a wrong answer.
  var SND_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
  var SND_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  function soundOff() { try { return localStorage.getItem("dailycity:sound") === "off"; } catch (e) { return false; } }
  var actx = null;
  function tone(f, len, vol, type, to) {
    if (soundOff()) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + len + 0.02);
    } catch (e) {}
  }
  var SFX = { tap: function () { tone(520, 0.05, 0.05, "triangle"); }, right: function () { tone(523, 0.12, 0.08, "sine", 784); }, wrong: function () { tone(196, 0.18, 0.07, "sawtooth", 147); }, win: function () { tone(523, 0.1, 0.08); setTimeout(function () { tone(659, 0.1, 0.08); }, 110); setTimeout(function () { tone(784, 0.2, 0.09); }, 220); } };
  function soundButton() {
    var top = document.querySelector("header.top"), app = document.querySelector(".app"); if (!top || !app || !here()) return;
    if (document.querySelector('#soundBtn, #mxSound, header.top [aria-label^="Sound"], header.top [aria-label*="sound"]')) return; // the game has its own
    var tools = top.querySelector(".tools"); if (!tools) { tools = document.createElement("div"); tools.className = "tools"; top.appendChild(tools); }
    var b = document.createElement("button"); b.type = "button"; b.className = "tool"; b.id = "mxSound";
    var draw = function () { var off = soundOff(); b.innerHTML = off ? SND_OFF : SND_ON; b.setAttribute("aria-pressed", off ? "true" : "false"); b.setAttribute("aria-label", off ? "Sound is off. Turn sound on" : "Sound is on. Turn sound off"); };
    b.onclick = function () { try { if (soundOff()) localStorage.removeItem("dailycity:sound"); else localStorage.setItem("dailycity:sound", "off"); } catch (e) {} draw(); SFX.tap(); };
    draw(); tools.insertBefore(b, tools.firstChild);
    app.addEventListener("click", function (e) { var t = e.target.closest("button, .opt, .pick"); if (t && t !== b && !t.closest("header, footer, .mx-today")) SFX.tap(); }, true);
    var lastAt = 0, mark = function (el) {
      if (!el.classList || Date.now() - lastAt < 150) return; var c = " " + el.className + " ";
      if (/ (right|correct|good|win) /.test(c)) { lastAt = Date.now(); SFX.right(); } else if (/ (wrong|bad|miss|lost) /.test(c)) { lastAt = Date.now(); SFX.wrong(); }
    };
    new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === "attributes" && m.attributeName === "class") mark(m.target); else if (m.type === "attributes" && m.target.id === "done" && !m.target.hidden) SFX.win(); }); }).observe(app, { subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
  }

  // 0.15.92: the inked sea chart (chart.js) is asked for only once the map data is here, so it never holds up a move: the plain map
  // shows first and is painted over once. In the other looks cb never runs.
  var chartQ = null;
  function withChart(cb) {
    if (!isInk() || !window.__WORLD) return;
    if (window.MXChart && !chartQ) return cb();
    if (chartQ) { chartQ.push(cb); return; }
    chartQ = [cb]; var me = document.querySelector('script[src*="site.js"]'), v = me ? (me.getAttribute("src").split("?")[1] || "") : "", sc = document.createElement("script");
    sc.src = "chart.js" + (v ? "?" + v : ""); sc.async = true; sc.onload = function () { if (window.MXChart) MXChart.warm(function () { var q = chartQ; chartQ = null; q.forEach(function (f) { f(); }); }); }; document.head.appendChild(sc);
  }
  if (window.MXS) window.MXS.chart = withChart;

  // ---------- a small answer map after each reveal (Voyage, Stamps, Logbook, Fathoms, Bigger city?) ----------
  // Drawn from the shared world map (world-lite.js, loaded on first use), in the Chart room colours. It shows where the
  // answer is; it never appears before the answer.
  var MXMAP = (function () {
    var feats = null, byName = {}, waiting = [];
    var ALIAS = { "port of spain": "trinidad and tobago", /* the capital, not Spain */ "united states": "united states of america", "usa": "united states of america", "czech republic": "czechia", "ivory coast": "côte d'ivoire", "cote d'ivoire": "côte d'ivoire", "dr congo": "dem. rep. congo", "democratic republic of the congo": "dem. rep. congo", "republic of the congo": "congo", "central african republic": "central african rep.", "south sudan": "s. sudan", "bosnia and herzegovina": "bosnia and herz.", "dominican republic": "dominican rep.", "equatorial guinea": "eq. guinea", "eswatini": "eswatini", "north macedonia": "macedonia", "solomon islands": "solomon is.", "western sahara": "w. sahara", "türkiye": "turkey", "turkiye": "turkey", "east timor": "timor-leste", "cabo verde": "cape verde", "the bahamas": "bahamas", "the gambia": "gambia", "burma": "myanmar", /* no map was drawn for these six (0.15.92) */ "cape verde": "cabo verde", "antigua and barbuda": "antigua and barb.", "marshall islands": "marshall is.", "saint kitts and nevis": "st. kitts and nevis", "saint vincent and the grenadines": "st. vin. and gren.", "sao tome and principe": "são tomé and principe", "são tomé and príncipe": "são tomé and principe", "turkiye": "turkey", "türkiye (turkey)": "turkey" };
    function load(cb) {
      if (window.__WORLD) return cb();
      waiting.push(cb); if (waiting.length > 1) return;
      var me = document.querySelector('script[src*="site.js"]'), v = me ? (me.getAttribute("src").split("?")[1] || "") : "", sc = document.createElement("script");
      sc.src = "world-lite.js" + (v ? "?" + v : ""); sc.async = true; sc.onload = function () { var w = waiting; waiting = []; w.forEach(function (f) { f(); }); }; document.head.appendChild(sc);
    }
    function decode() {
      if (feats) return;
      var W = window.__WORLD, T = W.transform, arcs = W.arcs.map(function (a) { var x = 0, y = 0; return a.map(function (q) { x += q[0]; y += q[1]; return [x * T.scale[0] + T.translate[0], y * T.scale[1] + T.translate[1]]; }); });
      var ring = function (ix) { var out = []; ix.forEach(function (i, n) { var a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; out = out.concat(n ? a.slice(1) : a); }); return out; };
      feats = W.objects.countries.geometries.map(function (g) {
        var polys = g.type === "Polygon" ? [g.arcs.map(ring)] : g.type === "MultiPolygon" ? g.arcs.map(function (p) { return p.map(ring); }) : [];
        var f = { id: +g.id, name: (g.properties && g.properties.name) || "", polys: polys, draw: wrap180(polys) }; if (!byName[f.name.toLowerCase()]) byName[f.name.toLowerCase()] = f; return f;
      });
    }
    // a shape across the 180th meridian (Russia's far east, Fiji) is drawn unwrapped, not as a band across the map at about 70 N
    // (scorecard 6). Each shape keeps its box: west, east, south, north
    function wrap180(polys) {
      var out = [];
      polys.forEach(function (p) {
        // a shape that reaches the pole (Antarctica) already closes round the map and is drawn as it is
        var whole = p.some(function (rg) { return rg.some(function (q) { return q[1] < -85; }); }) || !p.some(function (rg) { return rg.some(function (q, i) { return i && Math.abs(q[0] - rg[i - 1][0]) > 180; }); });
        var s = whole ? p.slice() : p.map(function (rg) { return rg.map(function (q) { return [q[0] < 0 ? q[0] + 360 : q[0], q[1]]; }); }), b = s.box = [1e9, -1e9, 1e9, -1e9];
        s[0].forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); });
        out.push(s);
      });
      return out;
    }
    function find(name) {
      var n = String(name || "").toLowerCase().replace(/^the /, "").trim(), cid = window.MXA && MXA.names && MXA.names[n];
      if (cid != null) { var hit = feats.filter(function (f) { return f.id === cid; })[0]; if (hit) return hit; }
      return byName[n] || byName[ALIAS[n] || ""] || null;
    }
    // every country name inside a piece of text (longest first, whole words)
    function namesIn(text) {
      decode(); var t = " " + String(text || "").toLowerCase() + " ", out = [];
      var all = Object.keys(byName).concat(Object.keys(ALIAS)).concat(window.MXA && MXA.names ? Object.keys(MXA.names) : []).filter(function (x) { return x.length > 3; }).sort(function (a, b) { return b.length - a.length; });
      all.forEach(function (k) { var i = t.indexOf(k); if (i > 0 && !/[a-z]/.test(t[i - 1]) && !/[a-z]/.test(t[i + k.length])) { var f = find(k); if (f && out.indexOf(f) < 0) out.push(f); t = t.split(k).join(" "); } });
      return out;
    }
    // places (not countries) named in the text, from window.MXPLACES when the page has it (Logbook): [name, lat, lon, country]
    function placesIn(text) {
      var P = window.MXPLACES; if (!P) return [];
      var t = " " + String(text || "") + " ", out = [];
      Object.keys(P).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) { var i = t.indexOf(n); if (i > 0 && !/[A-Za-z\u00C0-\u024F]/.test(t[i - 1]) && !/[A-Za-z\u00C0-\u024F]/.test(t[i + n.length])) { out.push([n].concat(P[n])); t = t.split(n).join(" "); } });
      return out;
    }
    function draw(cv, hi, dots) {
      dots = dots || [];
      var w = cv.clientWidth || 300, h = cv.clientHeight || 72, dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, w * h))); cv.width = w * dpr; cv.height = h * dpr;
      var g = cv.getContext("2d"), cs = getComputedStyle(document.documentElement), col = function (v, d) { return (cs.getPropertyValue(v) || "").trim() || d; }, ink = isInk(), late = [];
      // in the inked look the frame is each country's main parts: France without its islands overseas, so that it is bigger on the map (0.15.92)
      var size = function (p) { return (p.box[1] - p.box[0]) * (p.box[3] - p.box[2]); }, main = function (f) { var m = Math.max.apply(null, f.draw.map(size)); return ink ? f.draw.filter(function (p) { return size(p) >= m * 0.12; }) : f.draw; };
      // with places named, the frame is the places (a big country like Russia would otherwise shrink them to a speck)
      var boxes = dots.length ? dots.map(function (d) { return [d[2] - 6, d[2] + 6, d[1] - 4, d[1] + 4]; }) : [].concat.apply([], hi.map(function (f) { return main(f).map(function (p) { return p.box; }); }));
      // The shortest stretch of the globe that holds them all: it starts after the widest empty gap, so it crosses the date line where
      // that is shorter (Russia, Fiji, New Zealand, the United States with Alaska). From 200 degrees on, the world, once (0.15.90:
      // Russia stood on the map twice, small, with the world between).
      boxes.sort(function (a, b) { return a[0] - b[0]; });
      var x0 = boxes[0][0], x1 = boxes[0][1], y0 = 90, y1 = -90, gap = 0, from = x0, to;
      boxes.forEach(function (b) { if (b[0] - x1 > gap) { gap = b[0] - x1; from = b[0]; to = x1 + 360; } x1 = Math.max(x1, b[1]); y0 = Math.min(y0, b[2]); y1 = Math.max(y1, b[3]); });
      if (x0 + 360 - x1 < gap) { x0 = from; x1 = to; }
      if (x1 - x0 > 200) { x0 = -170; x1 = 190; }
      var pad = x1 - x0 > 200 ? 1 : x1 - x0 > 90 ? 1.25 : 1.8, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, span = Math.max(x1 - x0, (y1 - y0) * 1.6, 14) * pad, cos = Math.cos(my * Math.PI / 180), k = w / (span * cos);
      var room = ink ? Math.min(pad, 1.45) : pad; if ((y1 - y0) * room * k > h) k = h / ((y1 - y0) * room);
      // on an inked sea chart (0.15.92) the answer is rust with a light edge; places too far apart for the frame stand on one sheet, the whole world
      var X = ink && window.MXChart, all = X && w > 360 * cos * k; if (all) { mx = 0; k = Math.min(w / 374 / cos, (h - 20) / (y1 - y0 + 4)); my = h / k > 180 ? 0 : Math.max(h / 2 / k - 90, Math.min(90 - h / 2 / k, my)); }
      var P = function (q) { return [w / 2 + (q[0] - mx) * cos * k, h / 2 - (q[1] - my) * k]; };
      // where a shape or a place lies in this frame: moved by whole turns of the globe to every spot in view, or, when the frame is
      // wider than the globe, to the one nearest its middle
      var half = w / (cos * k) / 2, turns = function (a, b) { return [-360, 0, 360].filter(function (t) { var m = (a + b) / 2 + t - mx; return all ? b + t > -180 && a + t < 180 : half > 175 ? m >= -180 && m < 180 : b + t > mx - half && a + t < mx + half; }); }, near = function (a, b) { var m = (a + b) / 2 - mx; return m < -180 ? 360 : m >= 180 ? -360 : 0; };
      var dot = function (x, y, r, a, b) { [[r + 2.6, "#14110d"], [r + 1.4, b], [r, a]].forEach(function (c) { g.beginPath(); g.arc(x, y, c[0], 0, 6.2832); g.fillStyle = c[1]; g.fill(); }); };
      if (X) X.paint(cv, { s: dpr, lite: 1, sheet: all, ax: cos * k, bx: w / 2 - mx * cos * k, ay: -k, by: h / 2 + my * k });
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineJoin = "round"; if (!X) { g.fillStyle = col("--sea", "#dcedf5"); g.fillRect(0, 0, w, h); }
      var path = function (f) { g.beginPath(); f.draw.forEach(function (p) { turns(p.box[0], p.box[1]).forEach(function (t) { p.forEach(function (r) { r.forEach(function (q, i) { var s = P([q[0] + t, q[1]]); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); }); g.closePath(); }); }); }); };
      g.save(); if (all) { g.beginPath(); g.rect(w / 2 - 180 * cos * k, 0, 360 * cos * k, h); g.clip(); }
      if (X) hi.forEach(function (f) { path(f); g.strokeStyle = "#F6EEDC"; g.lineWidth = 3.6; g.stroke(); }); // first, so that one country's edge never lies on another
      else feats.forEach(function (f) { path(f); g.fillStyle = col("--land", "#f3d98a"); g.fill(); g.strokeStyle = col("--land-line", "#6f5d22"); g.lineWidth = 0.6; g.stroke(); });
      hi.forEach(function (f) {
        path(f); g.fillStyle = col("--accent", "#b4237d"); g.fill(); g.strokeStyle = X ? "#2b130c" : col("--ink", "#000"); g.lineWidth = 1.2; g.stroke();
        // a country too small to see gets a marked dot of its own
        var bx = [1e9, 1e9, -1e9, -1e9], spot = function (p) { var b = p.box, t = near(b[0], b[1]), u = P([b[0] + t, b[3]]), v = P([b[1] + t, b[2]]); return [u[0], u[1], v[0], v[1]]; };
        // (on the inked chart also each main island of a country that is nothing but specks: Tonga, Kiribati, the Maldives)
        if (X) { var isles = main(f).sort(function (a, b) { return size(b) - size(a); }).map(spot), mine = []; if (isles.every(function (s) { return s[2] - s[0] < 8 && s[3] - s[1] < 8; })) isles.forEach(function (s) { var c = [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]; if (!mine.some(function (d) { return Math.hypot(d[0] - c[0], d[1] - c[1]) < 15; })) { mine.push(c); late.push(c); } }); return; }
        f.draw.map(spot).forEach(function (s) { bx = [Math.min(bx[0], s[0]), Math.min(bx[1], s[1]), Math.max(bx[2], s[2]), Math.max(bx[3], s[3])]; });
        if (bx[2] - bx[0] < 8 && bx[3] - bx[1] < 8) { g.beginPath(); g.arc((bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2, 6, 0, 6.2832); g.fillStyle = col("--accent", "#b4237d"); g.fill(); g.lineWidth = 1.5; g.stroke(); }
      });
      late.forEach(function (c) { dot(c[0], c[1], 5.4, "#A8442E", "#F6EEDC"); }); g.restore(); // over the countries, so that none of them hides one
      // each named place: a ringed dot
      dots.forEach(function (d) { var s = P([d[2] + near(d[2], d[2]), d[1]]); if (X) return dot(s[0], s[1], 4, "#F6EEDC", "#A8442E"); g.beginPath(); g.arc(s[0], s[1], 4.5, 0, 6.2832); g.fillStyle = col("--paper", "#fff"); g.fill(); g.lineWidth = 2; g.strokeStyle = col("--ink", "#000"); g.stroke(); });
      g.strokeStyle = col("--ink", "#000"); g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    }
    function show(after, text, label) {
      if (!after || !after.parentNode) return;
      load(function () {
        decode(); var hi = namesIn(text), dots = placesIn(text), cv = after.parentNode.querySelector("canvas.mx-mini");
        dots.forEach(function (d) { var f = find(String(d[3]).toLowerCase()); if (f && hi.indexOf(f) < 0) hi.push(f); }); // the country each place is in today
        if (!hi.length && !dots.length) { if (cv) cv.hidden = true; return; }
        if (!cv) { cv = document.createElement("canvas"); cv.className = "mx-mini"; cv.setAttribute("role", "img"); after.parentNode.insertBefore(cv, after.nextSibling); }
        cv.hidden = false; cv.setAttribute("aria-label", "Map: " + dots.map(function (d) { return d[0] + " (" + d[3] + ")"; }).concat(hi.filter(function (f) { return !dots.some(function (d) { return find(String(d[3]).toLowerCase()) === f; }); }).map(function (f) { return f.name; })).join(", ")); var now = cv.mxAsk = {}; requestAnimationFrame(function () { draw(cv, hi, dots); if (!window.MXChart) withChart(function () { if (cv.mxAsk === now && cv.isConnected) draw(cv, hi, dots); }); });
      });
    }
    // one country's outline, fitted to a small canvas (Bigger?'s country cards): land colour, a darker rim on the shadow side
    function outline(cv, cid) {
      if (!cv) return;
      load(function () {
        decode(); var f = feats.filter(function (x) { return x.id === +cid; })[0]; if (!f || !cv.isConnected) return;
        var w = cv.clientWidth || 80, h = cv.clientHeight || 56, dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, w * h))); cv.width = w * dpr; cv.height = h * dpr;
        var g = cv.getContext("2d"), cs = getComputedStyle(document.documentElement), col = function (v, d) { return (cs.getPropertyValue(v) || "").trim() || d; };
        // the largest part decides the frame, so a far-off island does not shrink the mainland to a speck
        var big = f.polys.map(function (p) { var b = [1e9, 1e9, -1e9, -1e9]; p[0].forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); return b; }).sort(function (a, b) { return (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]); })[0];
        if (!big) return;
        var my = (big[1] + big[3]) / 2, cos = Math.cos(my * Math.PI / 180), bw = Math.max(0.2, (big[2] - big[0]) * cos), bh = Math.max(0.2, big[3] - big[1]);
        var k = Math.min((w - 8) / bw, (h - 8) / bh), mx = (big[0] + big[2]) / 2;
        var P = function (q) { return [w / 2 + (q[0] - mx) * cos * k, h / 2 - (q[1] - my) * k]; };
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = "round";
        var path = function (dx, dy) { g.beginPath(); f.polys.forEach(function (p) { p.forEach(function (r) { r.forEach(function (q, i) { var s = P(q); if (i) g.lineTo(s[0] + dx, s[1] + dy); else g.moveTo(s[0] + dx, s[1] + dy); }); g.closePath(); }); }); };
        if (isInk()) { // 0.15.92: inked, with a hard shadow and the pen's strokes along the lower left
          var l = g.createLinearGradient(w, 0, 0, h), i; l.addColorStop(0, "#e2c07a"); l.addColorStop(1, "#c39a52"); path(-2, 2); g.fillStyle = g.strokeStyle = "#14110d"; g.lineWidth = 1.3; g.fill(); g.stroke();
          g.save(); path(0, 0); g.clip(); g.fillStyle = l; g.fillRect(0, 0, w, h); g.beginPath(); for (i = 0; i < w + h; i += 3.2) { g.moveTo(i, 0); g.lineTo(i - h, h); } g.strokeStyle = "rgba(74,50,18,.62)"; g.lineWidth = 0.8; g.stroke(); path(4.2, -4.2); g.fill(); g.restore();
          path(0, 0); g.strokeStyle = "#2b1f0e"; g.lineWidth = 1.5; g.stroke(); return;
        }
        path(-1.4, 1.4); g.fillStyle = col("--land-line", "#6f5d22"); g.fill();
        path(0, 0); g.fillStyle = col("--land", "#f3d98a"); g.fill(); g.strokeStyle = col("--ink", "#000"); g.lineWidth = 1.1; g.stroke();
      });
    }
    return { show: show, namesIn: namesIn, load: load, outline: outline };
  })();
  window.MXMAP = MXMAP;
  // which text names the answer, and where the map goes, in each game
  function answerMaps() {
    var me = here(); if (!me) return;
    var rules = {
      voyage: function () { var s = document.getElementById("say"); return s && /^(Right|Wrong)/.test(s.textContent) ? [s, s.textContent + " " + ((document.querySelector("#opts .opt.right") || {}).textContent || "")] : null; },
      stamps: function () { var s = document.getElementById("qsay"); return s && !s.hidden ? [s, ((document.querySelector("#qopts .opt.right") || {}).textContent || "") + " " + ((document.getElementById("qask") || {}).textContent || "")] : null; },
      history: function () { var s = document.getElementById("qsay"), sl = document.getElementById("slider"), q = document.getElementById("qbody"); return s && !s.hidden && !(sl && sl.offsetParent) ? [s, s.textContent + " " + ((q && (q.querySelector(".opts:not(.two) .opt.right") || q) || {}).innerText || "")] : null; }, // of four options only the right one
      fathoms: function () { var s = document.getElementById("shownNote"), sh = document.getElementById("shown"); return s && sh && !sh.hidden ? [s, (document.getElementById("shownTitle") || {}).textContent.split(":")[0] + " " + s.textContent] : null; },
      bigger: function () { var s = document.getElementById("say"), d = document.getElementById("done"); return s && (!d || d.hidden) ? [s, [].map.call(document.querySelectorAll("#play .pick .where"), function (x) { return x.textContent; }).join(" ")] : null; } // where the two cities are (their countries are already on the cards)
    }, rule = rules[me.id];
    if (!rule) return;
    var last = "";
    new MutationObserver(function () { var r = rule(); if (!r) { var cv = document.querySelector("canvas.mx-mini"); if (cv && !cv.hidden && last) { cv.hidden = true; last = ""; } return; } if (r[1] === last) return; last = r[1]; MXMAP.show(r[0], r[1]); })
      .observe(document.querySelector(".app"), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "class"] });
  }

  // Mystery, first open (0.15.88): a ghost 2 slides onto the other 2 and a 4 appears, with a caption saying which way to
  // swipe, so a first-timer gets the move in a few seconds. Gone at the first move; still (no motion) with reduced motion.
  function mysteryGhost() {
    var me = here(); if (!me || (me.id !== "city" && me.id !== "country")) return;
    setTimeout(function () {
      var bd = document.querySelector(".board"), sw = document.getElementById("swipes");
      if (!bd || !sw || sw.textContent.trim() !== "0" || bd.querySelector(".mx-ghost")) return;
      var ts = [].filter.call(bd.querySelectorAll(".tile"), function (t) { return t.textContent.trim() === "2"; });
      if (ts.length !== 2) return;
      var a = ts[0].getBoundingClientRect(), c = ts[1].getBoundingClientRect(), r = bd.getBoundingClientRect();
      var same = Math.abs(a.top - c.top) < 4 || Math.abs(a.left - c.left) < 4; if (!same) return;
      var dx = c.left - a.left, dy = c.top - a.top, dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right \u2192" : "left \u2190") : (dy > 0 ? "down \u2193" : "up \u2191");
      var g = document.createElement("div"); g.className = "mx-ghost"; g.setAttribute("aria-hidden", "true"); g.textContent = "2";
      g.style.cssText = "left:" + (a.left - r.left) + "px;top:" + (a.top - r.top) + "px;width:" + a.width + "px;height:" + a.height + "px;--dx:" + dx + "px;--dy:" + dy + "px";
      var cap = document.createElement("div"); cap.className = "mx-ghost-cap"; cap.setAttribute("aria-hidden", "true"); cap.textContent = "Swipe " + dir + " to join the 2s";
      bd.appendChild(g); bd.appendChild(cap);
      var gone = function () { g.remove(); cap.remove(); mo.disconnect(); };
      var mo = new MutationObserver(function () { if (sw.textContent.trim() !== "0") gone(); }); mo.observe(sw, { childList: true, characterData: true, subtree: true });
      bd.addEventListener("pointerdown", gone, { once: true }); document.addEventListener("keydown", gone, { once: true });
    }, 900);
  }
  // Feel: a right answer gives a small pop, a wrong one a short shake, in every game and mode (not with reduced motion)
  function answerMotion() {
    var app = document.querySelector(".app"); if (!app || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    new MutationObserver(function (ms) { ms.forEach(function (m) {
      var el = m.target, c = " " + (el.className && el.className.baseVal == null ? el.className : "") + " ", was = " " + (m.oldValue || "") + " ";
      var right = / (right|correct|got) /.test(c) && !/ (right|correct|got) /.test(was), wrong = / (wrong|miss) /.test(c) && !/ (wrong|miss) /.test(was);
      if (!right && !wrong) return;
      var k = right ? "mx-pop" : "mx-shake"; el.classList.remove(k); void el.offsetWidth; el.classList.add(k);
      setTimeout(function () { el.classList.remove(k); }, 600);
    }); }).observe(app, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  }

  // One visual system: each game's header carries a small line drawing in the Chart room style, and screens slide in.
  var EMBLEM = {
    city: '<path d="M3 21V9l5-3v15M8 21V4h6v17M14 21v-9h6v9M2 21h20M10 7h2M10 10h2M10 13h2M16 15h2"/>',
    country: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    bigger: '<path d="M4 20V11h5v9M11 20V4h6v16M2 20h20"/>',
    bigcountry: '<path d="M3 8l6-3 6 3 6-3v11l-6 3-6-3-6 3z"/><path d="M9 5v11M15 8v11"/>',
    voyage: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13M7 11h10M5 15c1 4 4 5 7 5s6-1 7-5"/>',
    fathoms: '<path d="M2 6c3-2 5 2 8 0s5 2 8 0M2 11c3-2 5 2 8 0s5 2 8 0M12 13v8M9 18l3 3 3-3"/>',
    stamps: '<path d="M5 3h14v18H5z" stroke-dasharray="2 2"/><path d="M8 7h8v7H8zM8 17h8"/>',
    crossings: '<circle cx="12" cy="12" r="9"/><path d="M12 5l2 7-2 7-2-7z"/>',
    history: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2M9 8h7M9 12h7M9 16h4"/>',
    reckoning: '<path d="M12 22s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    ballast: '<path d="M2 14h20l-3 6H5zM12 14V3M12 3l7 9h-7"/>'
  };
  // Ink & Lantern (the standard look): hand-set titles, inked panel borders, "Episode N", the lantern's page colour
  function isInk() { var l = document.documentElement.getAttribute("data-look"); return !l || l === "chart"; }
  function inkRand(seed) { var a = seed | 0; return function () { a = a + 0x6d2b79f5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function inkTitle(el) {
    if (!el || el.getAttribute("data-ink")) return;
    el.setAttribute("data-ink", "1");
    var rnd = inkRand(el.textContent.length * 131 + 7);
    Array.prototype.slice.call(el.childNodes).forEach(function (n) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
      var f = document.createDocumentFragment(), label = n.nodeValue;
      var wrap = document.createElement("span"); wrap.setAttribute("aria-label", label.trim()); wrap.setAttribute("role", "text");
      label.split(/( +)/).forEach(function (word) {
        if (!word) return;
        if (/^ +$/.test(word)) { wrap.appendChild(document.createTextNode(" ")); return; }
        var w = document.createElement("span"); w.style.whiteSpace = "nowrap"; // a word never breaks between its letters
        Array.from(word).forEach(function (ch) {
          var s = document.createElement("span"); s.className = "ink-l"; s.setAttribute("aria-hidden", "true"); s.textContent = ch;
          s.style.setProperty("--t", ((rnd() - 0.5) * 7).toFixed(1) + "deg"); s.style.setProperty("--y", ((rnd() - 0.5) * 2.4).toFixed(1) + "px");
          w.appendChild(s);
        });
        wrap.appendChild(w);
      });
      f.appendChild(wrap); el.replaceChild(f, n);
    });
  }
  function inkFrames() {
    var all = document.body.querySelectorAll("div,section,article,aside,ol,ul,li,p,pre,figure,details,form,fieldset,label,a,dialog,table");
    for (var i = 0; i < all.length; i++) {
      var el = all[i]; if (el.classList.contains("ink-frame") || el.classList.contains("lede") || el.closest(".ink-cap")) continue;
      if (el.offsetWidth < 70 || el.offsetHeight < 30) continue;
      var cs = getComputedStyle(el);
      if (parseFloat(cs.borderTopWidth) >= 1.5 && cs.borderTopStyle === "solid" && cs.borderTopColor === "rgb(239, 230, 207)" && parseFloat(cs.borderLeftWidth) >= 1.5) el.classList.add("ink-frame");
    }
  }
  function inkEpisode() {
    var n = document.getElementById("num"); if (!n) return;
    var fix = function () { var t = n.textContent; if (/^Episode \d/.test(t)) n.textContent = t.replace(/^Episode /, "No. "); }; // scorecard 6: "No. N" everywhere, never "Episode N"
    fix(); new MutationObserver(fix).observe(n, { childList: true, characterData: true, subtree: true });
  }
  // Ink & Lantern maps: every land shape in an SVG map gets a darker rim on its shadow side (light from the top right,
  // drawn as an offset copy underneath, so the outline is heavier there) and hand-placed hatching on top (a fill from
  // the baked ink/hatch.svg). No live filters. Land is found by its colour, so every game's maps take part.
  var INK_LAND = "rgb(201, 162, 87)", inkId = 0;
  function inkMaps() {
    document.querySelectorAll("svg").forEach(function (svg) {
      if (svg.hasAttribute("data-ink-copy") || svg.closest("[data-ink-copy]")) return;
      var land = Array.prototype.filter.call(svg.querySelectorAll("path,polygon"), function (p) { return !p.closest("[data-ink-copy]") && getComputedStyle(p).fill === INK_LAND; });
      var byParent = new Map();
      land.forEach(function (p) { var g = p.parentNode; if (!byParent.has(g)) byParent.set(g, []); byParent.get(g).push(p); });
      byParent.forEach(function (ps, g) {
        // 0.15.88 (an iPhone tab crash on Crossings): the hatch fill is a 900 px texture tile, rasterised at the screen's
        // scale (2,700 px square, about 29 MB, on a 3x iPhone) and laid over a copy of every land shape. Big maps (more
        // than 40 shapes) and screens above 2x keep the shadow rim but get no hatching.
        var light = ps.length > 40 || (window.devicePixelRatio || 1) > 2;
        var key = (light ? "l" : "") + ps.length + ":" + ps.map(function (p) { return (p.getAttribute("d") || "").length; }).join(",").length;
        if (g.getAttribute("data-ink-n") === key) return;
        Array.prototype.slice.call(g.querySelectorAll(":scope > [data-ink-copy]")).forEach(function (c) { c.remove(); });
        var ctm = g.getScreenCTM && g.getScreenCTM(), k = ctm && ctm.a ? 1 / Math.abs(ctm.a) : 1;
        var NS = "http://www.w3.org/2000/svg", id = svg.getAttribute("data-ink-pat");
        if (!id && !light) {
          id = "inkHatch" + (++inkId); svg.setAttribute("data-ink-pat", id);
          var defs = document.createElementNS(NS, "defs"), pat = document.createElementNS(NS, "pattern"), img = document.createElementNS(NS, "image");
          pat.setAttribute("id", id); pat.setAttribute("patternUnits", "userSpaceOnUse"); pat.setAttribute("width", "900"); pat.setAttribute("height", "900");
          img.setAttribute("href", inkPic("hatch"));
          img.setAttribute("width", "900"); img.setAttribute("height", "900");
          pat.appendChild(img); defs.appendChild(pat); defs.setAttribute("data-ink-copy", "1"); svg.insertBefore(defs, svg.firstChild);
        }
        if (!light) svg.querySelector("#" + id).setAttribute("patternTransform", "scale(" + k.toFixed(4) + ")");
        var rim = document.createElementNS(NS, "g"), hat = document.createElementNS(NS, "g");
        rim.setAttribute("data-ink-copy", "1"); hat.setAttribute("data-ink-copy", "1");
        rim.setAttribute("transform", "translate(" + (-1.3 * k).toFixed(3) + " " + (1.3 * k).toFixed(3) + ")");
        rim.setAttribute("style", "fill:#8C6B30;stroke:#5e4520;stroke-width:" + (1.1 * k).toFixed(3));
        hat.setAttribute("style", "fill:url(#" + id + ");stroke:none");
        ps.forEach(function (p) {
          var a = p.cloneNode(false), b = p.cloneNode(false);
          [a, b].forEach(function (c) { c.removeAttribute("id"); c.removeAttribute("class"); c.removeAttribute("style"); c.removeAttribute("fill"); c.removeAttribute("stroke"); c.setAttribute("aria-hidden", "true"); });
          rim.appendChild(a); if (!light) hat.appendChild(b);
        });
        g.insertBefore(rim, ps[0]);
        if (!light) g.appendChild(hat);
        g.setAttribute("data-ink-n", key);
      });
    });
  }
  // each game's small comic panel: in its header, and on its card on the home page
  // the game cards (home page, Today's games under every game) show each game's panel instead of an emoji
  // (0.15.92) the pictures come after the load event; their boxes are there from the first paint, so nothing moves
  function inkLate(im, src) { var put = function () { im.src = src; }; if (document.readyState === "complete") put(); else window.addEventListener("load", put); }
  function inkIcons() {
    document.querySelectorAll("a[data-game] > .ic, .mx-card a > .ic").forEach(function (ic) {
      var u = ic.parentNode.getAttribute("data-game") || ic.parentNode.getAttribute("href");
      var g = GAMES.filter(function (x) { return x.url === u; })[0];
      if (!g || ic.querySelector("img")) return;
      ic.innerHTML = '<img alt="" width="60" height="42" decoding="async" loading="lazy">'; ic.classList.add("ink-ic"); inkLate(ic.firstChild, inkPic("art/" + (g.parent || g.id)));
    });
  }
  // (0.15.92) the emoji on a page are inked drawings in the standard look (ink/icons.svg, one under the other in this order).
  // The characters stay in the page for reading aloud and copying; the share texts are left alone.
  var INK_EMOJI = Array.from("\u{1F976}\u2744\u{1F324}\u2600\u{1F525}\u{1F422}\u{1F4CD}\u2665\u2661\u2605\u2606\u{1F512}\u{1F9CA}\u{1F3C5}"), INK_ONE = new RegExp("[" + INK_EMOJI.join("") + "]\uFE0F?", "u");
  function inkEmoji(root) {
    if (!INK_ONE.test((root.nodeType === 3 ? root.nodeValue : root.nodeType === 1 && root.textContent) || "")) return;
    var w = document.createTreeWalker(root, 4), n = root.nodeType === 3 ? root : w.nextNode(), all = [];
    for (; n; n = w.nextNode()) if (INK_ONE.test(n.nodeValue) && n.parentNode && !n.parentNode.closest(".mx-e,.ic,.sr,.share,pre,textarea,script,style,template,option,svg")) all.push(n);
    all.forEach(function (t) {
      for (var m, e, s; (m = INK_ONE.exec(t.nodeValue)); ) {
        e = t.splitText(m.index); t = e.splitText(m[0].length);
        s = document.createElement("span"); s.className = "mx-e"; s.style.setProperty("--i", INK_EMOJI.indexOf(Array.from(m[0])[0]));
        e.parentNode.replaceChild(s, e); s.appendChild(document.createElement("span")).appendChild(e);
      }
    });
  }
  function inkArt() {
    var me = here(), page = (location.pathname.split("/").pop() || "index.html");
    var id = me ? me.id : /^daily/.test(page) ? "daily" : /^(index\.html)?$/.test(page) ? "home" : null;
    var mark = document.querySelector(".top .mark");
    if (id && mark && !mark.querySelector(".ink-art")) {
      var im = document.createElement("img"); im.className = "ink-art"; im.alt = ""; im.width = 51; im.height = 36; im.decoding = "async";
      inkLate(im, inkPic("art/" + id));
      // the drawing only stays if the header keeps its height (on a crowded phone header the game name comes first)
      var top = mark.closest(".top") || mark; mark.appendChild(im);
      var word = mark.querySelector(".word") || top;
      var fit = function () {
        im.style.display = "none"; var h0 = top.offsetHeight, w0 = word.offsetHeight; im.style.display = "";
        var line = parseFloat(getComputedStyle(word).lineHeight) || 26; // the drawing stays only beside a one-line title
        if (h0 && (top.offsetHeight > h0 + 2 || word.offsetHeight > w0 + 2 || word.offsetHeight > line * 1.5)) im.style.display = "none";
      };
      fit(); setTimeout(fit, 700); window.addEventListener("load", function () { setTimeout(fit, 400); }); window.addEventListener("resize", fit);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
      if (window.ResizeObserver) { var busy = false; new ResizeObserver(function () { if (busy) return; busy = true; requestAnimationFrame(function () { fit(); busy = false; }); }).observe(top); /* fit() in the next frame, not inside the observer: WebKit reports a resize loop otherwise (0.15.88, iPhone 13 Mystery country) */ }
    }
    inkIcons();
    // the home page: how many games are left today, as a plain count
    var home = id === "home" && document.querySelector(".app, main");
    if (home && !document.getElementById("inkTbc")) {
      var five = info().filter(function (s) { return !s.game.quiet; }), left = five.filter(function (s) { return !s.playedToday; }).length;
      var p = document.createElement("p"); p.id = "inkTbc"; p.className = "ink-tbc";
      p.textContent = left ? left + (left < five.length ? " more" : "") + " game" + (left === 1 ? "" : "s") + " to play today." : "All of today's games are done. New ones at midnight.";
      var foot = home.querySelector("footer"); if (foot) foot.parentNode.insertBefore(p, foot); else home.appendChild(p);
    }
  }
  function ink() {
    if (!isInk()) return;
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", "#101316");
    document.querySelectorAll(".top .word, .about-h").forEach(inkTitle);
    inkEpisode(); inkFrames(); inkArt();
    inkEmoji(document.body); new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === "characterData") inkEmoji(m.target); else Array.prototype.forEach.call(m.addedNodes, inkEmoji); }); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    // the textures (map hatching, blots, paper grain) wait until the page has loaded, so they never slow the first move
    var ready = false, settle = function () { ready = true; document.documentElement.classList.add("ink-ready"); inkMaps(); };
    if (document.readyState === "complete") setTimeout(settle, 200); else window.addEventListener("load", function () { setTimeout(settle, 200); });
    var t = null; new MutationObserver(function (ms) { if (ms.every(function (m) { return m.target.closest && m.target.closest("[data-ink-copy]") || Array.prototype.every.call(m.addedNodes, function (n) { return n.nodeType === 1 && n.hasAttribute("data-ink-copy"); }) && m.addedNodes.length; })) return; clearTimeout(t); t = setTimeout(function () { inkFrames(); inkIcons(); if (ready) inkMaps(); }, 250); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open"] });
    window.addEventListener("load", function () { setTimeout(inkFrames, 300); });
  }

  function emblem() {
    var me = here(), w = document.querySelector("header.top .word"); if (!me || !w || !EMBLEM[me.id] || w.querySelector(".mx-emb")) return;
    w.insertAdjacentHTML("beforeend", ' <svg class="mx-emb" viewBox="0 0 24 24" aria-hidden="true">' + EMBLEM[me.id] + "</svg>");
  }

  function mount() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    datedCopy(document);
    var app = document.querySelector(".app");
    // screen readers can jump straight to the game: the page's main region (pages that have a <main> keep it)
    if (app && !document.querySelector("main,[role=main]")) {
      app.setAttribute("role", "main");
      // a header or footer inside the main region isn't a page-level banner or footer
      Array.prototype.forEach.call(app.children, function (el) { if (/^(HEADER|FOOTER)$/.test(el.tagName)) el.setAttribute("role", "none"); });
    }
    if (app) { riskNote(app); challenge(app); beat(app); today_games(app); }
    watchEnd(); upgradeShown(); nextButtons(); versionLine(); helpButton(); firstMove(); answerMaps(); answerMotion(); emblem(); ink();
    // the day's level in words on the games whose own dial is not set yet (from No. 19)
    var mine = here(); if (mine && !window.MX_ARC && puzzleDay() >= 19 && /^(country|fathoms|stamps|reckoning)$/.test(mine.id)) window.MX_ARC = weekLevel(puzzleDay());
    setTimeout(arcLabel, 300); setTimeout(arcLabel, 1500); setTimeout(soundButton, 900); // after any game has added its own
    // desktop (scorecard 4): the one-column games (a 440 px column) use the screen; ink.css widens them from 900 px
    (function () { var a = document.querySelector(".app"); if (a && innerWidth >= 900 && getComputedStyle(a).maxWidth === "440px") { a.classList.add("mx-desk"); window.dispatchEvent(new Event("resize")); } /* phones: nothing to do, no redraw */ })();
    mysteryGhost();
    addImageButton();
    watchDone();
    markPlayed();
    var nav = document.querySelector('nav[aria-label="Daily games"]');
    var me = here();
    if (nav && me) Array.prototype.forEach.call(nav.querySelectorAll("a"), function (a) { if (a.getAttribute("href") === me.url || (me.url === "./" && /^(\.\/|index\.html|\.)$/.test(a.getAttribute("href")))) a.setAttribute("aria-current", "page"); });
    // "Your streaks" sits under the list of games at the foot of the page; the Daily Voyage has no such list, so there it
    // goes above the site's own links
    var foot = nav ? nav.nextSibling : me ? document.querySelector('footer.about nav[aria-label="Site"]') : null;
    if (nav || foot) {
      var b = document.createElement("button");
      b.className = "mx-link"; b.type = "button"; b.textContent = "Your streaks"; b.onclick = openSheet;
      (nav || foot).parentNode.insertBefore(b, foot);
    }
  }
  setInterval(function () { if (document.querySelector(".mx-daily, .mx-site")) dailyLine(); }, 30000);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
