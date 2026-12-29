#!/usr/bin/env node
// Builds daily-plan.js: the Daily Voyage's stops for 60 weeks from MXS.steep (0.15.90).
// Until then each stop was drawn at random every day with nothing to stop a repeat: over a year the same place came back
// 121 times (twice on consecutive days), "Name a country that borders China" fell on Nos. 45, 54 and 57, and one Saturday
// asked for Lake Vostok, which is south of the map's edge. The naming stop also refused Canada, Nigeria, Norway and ten
// more, which daily-data.js had dropped by mistake. Here every place, crossing, pair, prompt and event is used once in
// 420 days, in order of difficulty: Monday's are the easiest, Saturday's the hardest; and nothing the days before it asked
// comes back within a year.
// It uses only facts already on the site: daily-data.js, bigger-data.js and Atlas's country table in fathoms.html.
// Run: node tools/daily-plan-build.js      (then tests/run.js checks the plan)
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
global.window = {}; (0, eval)(read("daily-data.js")); (0, eval)(read("bigger-data.js"));
const D = window.DV, CITY = window.BQ_DATA.city, atlas = read("fathoms.html"), site = read("site.js");
const DAYS = 420, WEEK = [0, 0.2, 0.4, 0.6, 0.8, 1, 0.6]; // Monday to Sunday: how hard the day is (daily.js: H)
let seed = 20261228; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function piece(s, at, o, c) { let d = 0, q = null; for (let j = at; j < s.length; j++) { const x = s[j]; if (q) { if (x === "\\") j++; else if (x === q) q = null; continue; } if (x === '"' || x === "'" || x === "`") { q = x; continue; } if (x === o) d++; if (x === c && !--d) return s.slice(at, j + 1); } }

// ---------- countries: the table, with the 13 that daily-data.js dropped ----------
const U = (0, eval)(piece(atlas, atlas.indexOf('[{cc:"'), "[", "]")), un = {};
// the corrections Atlas applies to its own table from No. 14 (Lebanon's only official language is Arabic, Mongolia's capital's name ...),
// with the size of every country's largest city: daily-data.js has none for 40 of them, so "the smaller the biggest city, the
// more it scores" fell back on the alphabet there, and Burundi came out as the deepest answer of all
const FIX = (0, eval)("(" + piece(atlas, atlas.indexOf('var F={"UZ"') + 6, "{", "}") + ")"), CITYF = {};
U.forEach((x) => { const f = FIX[x.cc] || {}; ["langs", "capital", "fame"].forEach((k) => { if (f[k]) x[k] = f[k]; }); });
D.C.forEach((c) => { const f = (FIX[c[0]] || {}).fame; if (f && f !== c[4]) c[4] = CITYF[c[0]] = f; });
site.match(/"(AF=[^"]+)"\.split/)[1].split(";").forEach((x) => { const [k, v] = x.split("="); un[k] = +v; });
// as in Atlas from MXS.steep: Timor-Leste by its own name and in Asia, Tuvalu and Kosovo in, and two short borders its table lacked
{ const at = {}, tl = U.find((x) => x.cc === "TL"); tl.name = "Timor-Leste"; tl.continent = "Asia"; if (!U.some((x) => x.cc === "TV")) U.push({ cc: "TV", cid: 798, name: "Tuvalu", continent: "Oceania", capital: "Funafuti", langs: ["English", "Tuvaluan"], area: 26, coast: "island", next: [], fame: 0 }); U.push({ cc: "XK", cid: -383, name: "Kosovo", continent: "Europe", capital: "Pristina", langs: ["Albanian", "Serbian"], area: 10905, coast: "landlocked", next: [], fame: 204925 }); U.forEach((x) => { at[x.cc] = x; });
  [["XK", "AL"], ["XK", "ME"], ["XK", "MK"], ["XK", "RS"], ["BW", "ZM"], ["DJ", "SO"]].forEach(([a, b]) => { if (!at[a].next.includes(b)) at[a].next.push(b); if (!at[b].next.includes(a)) at[b].next.push(a); }); }
// right answers the fixed lists leave out (they were made from the UN's 193 members): the same ones Atlas adds in fathoms.html (MxPlus)
const PLUS = [[/exactly one land neighbour/, ["VA"]], [/uses the euro/, ["VA", "ME", "XK"]], [/land area under 1,000/, ["VA", "ST"]], [/borders eight or more/, ["RS"]], [/borders five or more/, ["MK"]]];
const have = new Set(D.C.map((c) => c[0]));
const C2 = U.filter((u) => !have.has(u.cc)).map((u) => [u.cc, u.name, u.cid, un[u.cc] || u.area, u.fame, u.continent, un[u.cc] ? 0 : 1]);
const ALL = D.C.concat(C2), by = {}; ALL.forEach((c) => { by[c[0]] = c; }); const u = {}; U.forEach((x) => { u[x.cc] = x; });
const tier = (name) => new Set(new RegExp(name + '=new Set\\("([A-Z ]+)"').exec(atlas)[1].split(" ")), K1 = tier("MxK1"), K2 = tier("MxK2");
const known = (cc) => (K1.has(cc) ? 0.9 : K2.has(cc) ? 0.6 : 0.3); // how likely a player is to know where a country is
const adj = {}; D.E.forEach(([a, b]) => { if (!by[a] || !by[b]) return; (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
const the = /^(United States|United Kingdom|United Arab Emirates|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Central African Republic|Dominican Republic|Czech Republic|Solomon Islands|Marshall Islands|Democratic Republic of the Congo|Republic of the Congo)$/;
const say = (n) => (the.test(n) ? "the " : "") + n;

// Sorted from easiest to hardest, a list is cut into seven: Monday, Tuesday, Wednesday, Sunday, Thursday, Friday, Saturday.
const ORDER = [0, 1, 2, 6, 3, 4, 5];
function slices(list, ease) { const s = list.slice().sort((a, b) => ease(b) - ease(a)), out = []; ORDER.forEach((w, i) => { out[w] = shuffle(s.slice(Math.floor((i * s.length) / 7), Math.floor(((i + 1) * s.length) / 7))); }); return out; }
// the first in a day's pile that suits, or the first of all
function take(pile, ok) { let i = pile.findIndex(ok); if (i < 0) i = 0; return pile.splice(i, 1)[0]; }

// ---------- 1. Pin: how many of the 25 points a typical player can expect ----------
const ccOf = (name) => { const alias = { "Turkey": "TR", "Türkiye": "TR", "Czech Republic": "CZ", "Switzerland / Italy": "CH" }; if (alias[name]) return alias[name]; const c = ALL.find((x) => x[1] === name) || ALL.find((x) => name.startsWith(x[1])); return c ? c[0] : null; };
const NO_PIN = new Set(["Soweto", "Ecatepec de Morelos"]); // districts of a bigger city (as since No. 27)
const pins = D.P.map((p, i) => i).filter((i) => { const p = D.P[i]; return !NO_PIN.has(p[0]) && p[2] > -54 && p[2] < 76; });
const cityRank = {}; /* the order of the city list: by fame */ D.P.filter((p) => p[4] === "city").forEach((p, i) => { cityRank[p[0]] = i; });
// Places many players can put within a couple of hundred kilometres, and places they can put roughly: an editor's judgement,
// used only to sort the days. (By a country's size alone, Chicago and Los Angeles came out as Saturday's hardest.)
const SURE = new Set(["London", "Paris", "New York City", "Los Angeles", "Washington, D.C.", "Rome", "Tokyo", "Cairo", "Giza", "Great Pyramid of Giza", "Great Sphinx of Giza", "Dubai", "Singapore", "Sydney", "Sydney Opera House", "Bondi Beach", "Cape Town", "Rio de Janeiro", "Istanbul", "Hagia Sophia", "Moscow", "Venice", "Statue of Liberty", "Times Square", "Empire State Building", "Key West", "Rock of Gibraltar", "Panama Canal", "Barcelona", "Sagrada Família", "Madrid", "Berlin", "Athens", "Alcatraz Island", "Disneyland", "White Cliffs of Dover", "Dublin", "Amsterdam", "Lisbon"]);
const ROUGHLY = new Set(["Chicago", "Houston", "Philadelphia", "Phoenix", "San Antonio", "Las Vegas", "New Orleans", "Space Needle", "Everglades", "Cape Cod", "Denali", "Gateway Arch", "Area 51", "Lake Tahoe", "Yosemite Valley", "Yellowstone Lake", "Mount Rainier", "Waikiki", "Haleakalā", "Grand Teton", "Beijing", "Shanghai", "Mumbai", "New Delhi", "Delhi", "Kolkata", "Osaka", "Kyoto", "Hokkaido", "Melbourne", "Brisbane", "Perth", "Alice Springs", "Great Barrier Reef", "São Paulo", "Sao Paulo", "Buenos Aires", "Mexico City", "Cancún", "Cabo San Lucas", "Lima", "Cusco", "Santiago", "Jakarta", "Seoul", "Bangkok", "Phuket", "Karachi", "Lahore", "Islamabad", "K2", "Johannesburg", "Durban", "Nairobi", "Lagos", "Casablanca", "Marrakesh", "Alexandria", "Saint Petersburg", "Vladivostok", "Vancouver", "CN Tower", "Montreal", "Ottawa", "Banff", "Goa", "Dead Sea", "Florence", "Pompeii", "Nice", "Cannes", "Mont Blanc", "Ibiza", "Mallorca", "Seville", "Porto", "Manchester", "Liverpool", "Oxford", "Cambridge", "Hanoi", "Ho Chi Minh City", "Tehran", "Riyadh", "Jeddah", "Medina", "Hamburg", "Frankfurt", "Cologne Cathedral", "Ankara", "Atacama Desert", "Torres del Paine", "Capri", "Sardinia", "Boracay", "Havana"]);
function pinEase(i) { const p = D.P[i], cc = ccOf(p[1]), a = SURE.has(p[0]), b = ROUGHLY.has(p[0]), k = a ? 0.95 : Math.max(b ? 0.85 : 0, cc ? known(cc) : 0.45), area = cc ? by[cc][3] : 2e4, cap = cc && u[cc] && u[cc].capital === p[0];
  const own = a ? 0.8 : b ? 0.5 : cap ? 0.35 : 0.1, err = Math.max(60, 0.36 * Math.sqrt(area)), pt = (d) => Math.exp(-d / 290); // daily.js: about half marks at 200 km
  return k * (own * pt(90) + (1 - own) * pt(err)) + (1 - k) * pt(1800); }

// ---------- 2. Bigger: how far apart the pair is (daily.js's own window for the day) ----------
const win = (H) => { const lo = 1.03 + 0.22 * (1 - H); return [lo, H === 1 ? lo + 0.12 : lo + 0.1 + 0.15 * (1 - H)]; };
// Monday picks among the best-known countries and cities, Saturday among nearly all of them
const pool = (list, ease) => { const l = list.map((x) => [x, ease(x)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]); return (H) => l.slice(0, Math.round((0.3 + 0.7 * H) * l.length)); };
const famous = pool(D.C.filter((c) => !c[6]).concat(C2.filter((c) => !c[6])).sort((a, b) => b[4] - a[4]).slice(0, 130), (c) => known(c[0]) + Math.min(0.25, Math.sqrt(c[3]) / 12000));
const bigCity = CITY.filter((c) => c[0] !== "Macau" && CITY.filter((x) => x[0] === c[0]).length === 1).sort((a, b) => b[2] - a[2]).slice(0, 230);
const cities = pool(bigCity, (c) => { const k = ccOf(c[1]); return (k ? known(k) : 0.4) + (k && u[k] && u[k].capital === c[0] ? 0.45 : 0) + Math.min(0.5, c[2] / 3e7); });
// Countries with a lot of inland water. The areas used are totals, lakes included; by land alone a close pair can come out the
// other way round (Finland and Poland, Uganda and Belarus). So these are paired only when the gap is wide. An editor's list:
// it only leaves pairs out, no figure from it is shown.
const WET2 = new Set("FI SE CA UG MW RW BI ET ER CO GY LR NL GW GM BS".split(" ")), WET1 = new Set("US RU NO IN BD VN TZ KE CD GH NI AZ KG UZ TM IR EE LV LT IS AL SR UA HU RO DE PL DK CH JP KR SN JM LB CN MX TR PG KH LA BZ".split(" "));
const wet = (a, b) => { const q = Math.max(a[3], b[3]) / Math.min(a[3], b[3]); return q < ([a, b].some((c) => WET2.has(c[0])) ? 1.25 : [a, b].some((c) => WET1.has(c[0])) ? 1.08 : 1); };
function pair(from, val, key, H, used, recent) { const [lo, hi] = win(H), list = from(H); for (let t = 0; t < 60000; t++) { const a = list[Math.floor(rnd() * list.length)], b = list[Math.floor(rnd() * list.length)], q = Math.max(val(a), val(b)) / Math.min(val(a), val(b)); if (a === b || q < lo || q > hi || key(a, b) === null) continue; const k = key(a, b); if (used.has(k) || (t < 40000 && (recent.has(a[0]) || recent.has(b[0])))) continue; used.add(k); return [a, b]; } throw new Error("no pair for H=" + H); }

// ---------- 3. Crossing: two countries with one between, by how well known all three are ----------
// The game's borders leave out exclaves and overseas parts, as Crossings does and says. Here nothing says so, and Russia does
// meet Poland and Lithuania, at Kaliningrad: a question is dropped when its two ends touch that way, or a wrong choice does.
const cross = []; const cc = Object.keys(adj).sort(), meets = (x, y) => adj[x].includes(y) || !!u[x] && u[x].next.includes(y) || !!u[y] && u[y].next.includes(x);
for (let i = 0; i < cc.length; i++) for (let j = i + 1; j < cc.length; j++) { const a = cc[i], b = cc[j]; if (adj[a].includes(b)) continue; const links = adj[a].filter((x) => adj[b].includes(x)); if (!links.length || links.length > 2) continue;
  const wrong = [...new Set(adj[a].concat(adj[b]))].filter((x) => !links.includes(x) && x !== a && x !== b); if (wrong.length < 3 || meets(a, b) || wrong.some((x) => meets(x, a) && meets(x, b))) continue;
  cross.push({ a, b, wrong: wrong.length, ease: known(a) + known(b) + Math.max(...links.map(known)) + (a === "RU" || b === "RU" || a === "CN" || b === "CN" ? 0.05 : 0) }); }

// ---------- 4a. a naming prompt: how many right answers come to mind (as MxEase in fathoms.html) ----------
const name1 = (c) => ({ 0.9: 0.6, 0.6: 0.3, 0.3: 0.1 }[known(c)]), Q = [], asks = new Set();
function prompt(ask, list, p) { ask = ask.replace("\\u00b2", "\u00b2"); list = list.filter((c) => by[c]); if (list.length < 5 || list.length > 45 || asks.has(ask)) return; asks.add(ask); Q.push([ask, list, p * list.reduce((s, c) => s + name1(c), 0)]); }
D.FAM.forEach(([ask, list]) => prompt(ask, list.concat((PLUS.find((p) => p[0].test(ask)) || [0, []])[1].filter((c) => !list.includes(c))), /borders (China|Russia|the Dem)/.test(ask) ? 0.7 : /landlocked|exactly|eight/.test(ask) ? 0.4 : 0.6));
// neighbours: Atlas's own table; not the countries whose borders run through an exclave or an overseas territory
const EXCLAVE = new Set("FR BR SR ES MA GB CY RU LT PL IL SY DK CA RS XK".split(" "));
U.filter((x) => !EXCLAVE.has(x.cc) && x.next.length >= 5).forEach((x) => prompt("Name a country that borders " + say(x.name) + ".", x.next, 0.7));
const CONT = [...new Set(U.map((x) => x.continent))].filter((c) => !/ and /.test(c)), inC = (c) => U.filter((x) => x.continent.includes(c));
CONT.forEach((c) => { [...new Set(U.map((x) => x.name[0]))].sort().forEach((l) => prompt(`Name a country in ${c} that starts with ${l}.`, inC(c).filter((x) => x.name[0] === l).map((x) => x.cc), 0.8)); prompt(`Name a landlocked country in ${c}.`, inC(c).filter((x) => x.coast === "landlocked").map((x) => x.cc), 0.5); });
[...new Set(U.map((x) => x.name[0]))].sort().forEach((l) => prompt(`Name a country that starts with ${l}.`, U.filter((x) => x.name[0] === l).map((x) => x.cc), 0.95));
[["French", 0.5], ["German", 0.6]].forEach(([l, p]) => prompt(`Name a country where ${l} is an official language.`, U.filter((x) => x.langs.includes(l)).map((x) => x.cc), p));
// sizes within a continent, by the UN's areas, with a clear gap to the country named (nobody is refused on a near tie)
const FLAG = new Set("AR CN DK FR IN MA NO PK RS UA US".split(" ")), A = (x) => un[x.cc] || x.area;
CONT.forEach((c) => { const l = inC(c).sort((p, q) => A(q) - A(p)); l.forEach((x) => { if (FLAG.has(x.cc) || !by[x.cc] || known(x.cc) < 0.6) return; if (l.some((o) => o !== x && (Math.abs(A(o) - A(x)) < A(x) * 0.06 || (FLAG.has(o.cc) && Math.abs(A(o) - A(x)) < A(x) * 0.25)))) return;
  prompt(`Name a country in ${c} that covers more land than ${say(x.name)}.`, l.filter((o) => A(o) > A(x)).map((o) => o.cc), 0.7); prompt(`Name a country in ${c} that covers less land than ${say(x.name)}.`, l.filter((o) => A(o) < A(x)).map((o) => o.cc), 0.6); }); });

// ---------- 4b. which came first: how well a player can place the event ----------
const NAMES = U.map((x) => [x.name, x.cc]).concat([["American", "US"], ["Britain", "GB"], ["British", "GB"], ["German", "DE"], ["French", "FR"], ["Russian", "RU"], ["Soviet", "RU"], ["Berlin", "DE"], ["Ottoman", "TR"], ["Türkiye", "TR"], ["Austria", "AT"], ["Korea", "KR"], ["Hong Kong", "CN"], ["Panama Canal", "PA"], ["Suez", "EG"], ["Yugoslavia", "RS"], ["Czechoslovakia", "CZ"], ["Hawaii", "US"], ["Alaska", "US"], ["Texas", "US"]]);
const events = D.F.map((f, i) => i).filter((i) => { const f = D.F[i]; return f && !f[2] && !/\b(1[89]|20)\d\d\b/.test(f[1]); });
const WELL = /Berlin Wall|reunif|Hong Kong|Suez Canal|Panama Canal opens|control of Panama Canal|Soviet Union (formed|formally)|Czechoslovakia (declares|splits|is)|British India partitioned|Bangladesh|State of Israel|buys Alaska|Louisiana|Texas|Hawaii|Irish Free State|Commonwealth of Australia|Korean armistice|Vatican City|Dominion of Canada|South Sudan becomes|Eritrea becomes|Persia asks|Istanbul|Constantinople|Saigon|Leningrad|Stalingrad|Petrograd|Bombay|Mumbai|Madras|Calcutta|Ceylon becomes|Zaire|Zimbabwe becomes|Burkina|Eswatini|Swaziland renamed|North Macedonia|Brasilia (replaces|becomes)|Republic of China|People's Republic|Turkey (proclaimed|becomes)|Kosovo declares|Montenegro (declares|becomes)|Yugoslavia (breaks|dissol)|annexes Crimea|Crimea|Union of South Africa|Kristiania|Peking|Edo|Kingdom of Italy|German Empire|Alaska|Statehood|50th|49th|48th/;
const DUSTY = /Khanate|Emirate|Treaty|treaty|Protocol|protocol|Convention|boundary|cedes|ceded|assigned|protectorate|mandate|SSR|oblast|Oblast|autonomous|province|Province|region|Region|department|canton|Canton|Strip|Dam|Bridge|Tunnel|polder|valley|joint rule|khanates|Corridor|Conference|arbitration|replaces|merges|districts?|transferred|transfers|Territory|free association|trusteeship|Colony|captures?|split into|comes back into use|stops being used|Confederation|formally becomes part/;
function eventEase(i) { const t = D.F[i][1], hit = NAMES.filter(([n]) => t.includes(n)).map(([, c]) => known(c)); let e = hit.length ? (hit.reduce((a, b) => a + b, 0) / hit.length + Math.max(...hit)) / 2 : 0.3;
  if (WELL.test(t)) e += 0.5; if (/declares independence|becomes independent|is founded|Wall|Canal/.test(t)) e += 0.2; if (/US state/.test(t)) e += 0.15; if (/is renamed/.test(t) && !WELL.test(t)) e -= 0.35; if (/comes into use/.test(t)) e -= 0.15; if (DUSTY.test(t)) e -= 0.4; return e; }

// ---------- 4c. the city at the mark ----------
const marks = pins.filter((i) => D.P[i][4] === "city");
function markEase(i) { const p = D.P[i], c = ccOf(p[1]); return (c ? known(c) : 0.4) + (c && u[c] && u[c].capital === p[0] ? 0.5 : 0) + Math.max(0, 0.4 - (cityRank[p[0]] || 0) * 0.004); }

// every weekday gets a seventh of each kind of prompt, by difficulty within the kind; then the sizes are thinned to what is
// needed, and the pile is ordered so that the same kind does not come twice running
function prompts() {
  const kind = (i) => (/covers (more|less) land/.test(Q[i][0]) ? "size" : /borders /.test(Q[i][0]) ? "border" : /starts with/.test(Q[i][0]) ? "letter" : "other"), piles = WEEK.map(() => []), need = DAYS / 21;
  ["border", "letter", "other", "size"].forEach((k) => slices(Q.map((q, i) => i).filter((i) => kind(i) === k), (i) => Q[i][2]).forEach((p, w) => piles[w].push(...p)));
  return piles.map((p) => { const by = {}; p.forEach((i) => (by[kind(i)] = by[kind(i)] || []).push(i)); while (Object.values(by).reduce((s, x) => s + x.length, 0) > need) Object.values(by).sort((a, b) => b.length - a.length)[0].pop();
    const out = []; let last = ""; while (Object.values(by).some((x) => x.length)) { const k = Object.keys(by).filter((x) => by[x].length).sort((a, b) => (a === last) - (b === last) || by[b].length - by[a].length)[0]; out.push(by[k].shift()); last = k; } return out; });
}

// ---------- the plan ----------
const pinPile = slices(pins, pinEase), crossPile = slices(cross, (x) => x.ease), promptPile = prompts(), markPile = slices(marks, markEase);
const evPile = slices(events, eventEase), usedPair = new Set(), S = [], lastC = {}, lastPlace = {};
const TWIN = D.P.findIndex((p) => p[0] === "Sao Paulo"); // the list holds São Paulo twice: this one is never a pin
const fresh = (map, k, t, gap) => map[k] == null || t - map[k] >= gap;
for (let t = 0; t < DAYS; t++) {
  const w = t % 7, H = WEEK[w], H4 = Math.min(1, H + 0.35), today = new Set(), row = [];
  // the pin: not a country seen in the last six days
  const pin = take(pinPile[w], (i) => i !== TWIN && fresh(lastC, D.P[i][1], t, 6) && fresh(lastPlace, D.P[i][0], t, 60)); lastC[D.P[pin][1]] = lastPlace[D.P[pin][0]] = t; today.add(D.P[pin][0]); row.push(pin);
  // the pair: cities and countries in turn
  const recent = new Set(S.slice(-9).flatMap((r) => r.names)), cityDay = t % 2 === 0;
  const pr = cityDay ? pair(cities, (c) => c[2], (a, b) => (a[1] === b[1] || today.has(a[0]) || today.has(b[0]) ? null : [a[0], b[0]].sort().join()), H, usedPair, recent) : pair(famous, (c) => c[3], (a, b) => (wet(a, b) ? null : [a[0], b[0]].sort().join()), H, usedPair, recent);
  row.push(pr[0][0], pr[1][0]);
  const cr = take(crossPile[w], (x) => (H >= 0.5 || x.wrong >= 4) && fresh(lastC, "x" + x.a, t, 8) && fresh(lastC, "x" + x.b, t, 8)); lastC["x" + cr.a] = lastC["x" + cr.b] = t; row.push(cr.a, cr.b);
  if (t % 3 === 0) row.push(take(promptPile[w], () => true));
  else if (t % 3 === 1) { // two events whose years are the day's distance apart (daily.js's own window)
    const sat = w === 5, lo = sat ? 2 : Math.round(12 - 8 * H4), hi = sat ? 8 : Math.round(60 - 48 * H4), e1 = take(evPile[w], () => true), i2 = [w, ...ORDER].map((v) => [v, evPile[v].findIndex((i) => { const g = Math.abs(D.F[i][0] - D.F[e1][0]); return g >= lo && g <= hi && D.F[i][1].slice(0, 12) !== D.F[e1][1].slice(0, 12); })]).find((x) => x[1] >= 0);
    if (!i2) throw new Error("no second event for day " + t); row.push(e1, evPile[i2[0]].splice(i2[1], 1)[0]); }
  else { const m = take(markPile[w], (i) => fresh(lastPlace, D.P[i][0], t, 45)); lastPlace[D.P[m][0]] = t; row.push(m); }
  S.push({ row, names: [pr[0][0], pr[1][0]] });
}
// ---------- the seam: what the days before MXS.steep asked (drawn at random by daily.js) stays away for a year as well ----------
// and no pin lies within 25 km of another one from the last 120 days (Bondi Beach, then Sydney a week later). A stop that would
// come back too soon changes places with the same weekday's stop of the same kind, late enough in the plan. Nothing else moves.
const vm = require("vm"), js = read("daily.js"), START = +/var STEEP = (\d+);/.exec(site)[1], asked = {}, askedPins = [], plainN = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const END = js.indexOf("  // ---------- state ----------"); if (END < 0) throw new Error("daily.js: the line that ends the day's own stops has moved");
const head = js.slice(0, END) + "\n window.__legs = LEGS; })();", wl = /function weekLevel\(n\) \{[^\n]*\}/.exec(site)[0];
for (let n = 1; n < START; n++) {
  const box = { location: { protocol: "http:", hostname: "localhost", hash: "#day-" + n }, localStorage: { getItem: () => null, setItem() {} }, document: { querySelector: () => null } }; box.window = box; vm.createContext(box);
  ["daily-data.js", "bigger-data.js"].forEach((f) => vm.runInContext(read(f), box)); vm.runInContext(wl + "; window.MXS = { weekLevel: weekLevel, today: function () { return " + n + "; }, steep: " + START + " };" + head, box);
  box.__legs.forEach((l) => (l.kind === "pin" ? [l.place[0]] : l.kind === "pair" ? [l.pair.map((x) => x.name).sort().join()] : l.kind === "cross" ? [[l.cross.a.name, l.cross.b.name].sort().join()] : l.kind === "mark" ? [l.at[0]] : l.kind === "deep" ? [l.ask] : l.ev.map((e) => e[1])).forEach((k) => { asked[l.kind + " " + plainN(k)] = n; if (l.kind === "pin") askedPins.push([n, l.place]); }));
}
const cName = (c) => (by[c] ? by[c][1] : c), kmOf = (a, b) => { const r = Math.PI / 180, x = Math.sin((a[2] - b[2]) * r / 2) ** 2 + Math.cos(a[2] * r) * Math.cos(b[2] * r) * Math.sin((a[3] - b[3]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
// each kind of stop: its columns in a row, after how many days the same weekday and kind come round, and its names
const KINDS = [
  { cols: [0], every: 7, names: (r) => ["pin " + D.P[r[0]][0]] },
  { cols: [1, 2], every: 14, names: (r) => ["pair " + [cName(r[1]), cName(r[2])].sort().join()] },
  { cols: [3, 4], every: 7, names: (r) => ["cross " + [cName(r[3]), cName(r[4])].sort().join()] },
  { cols: [5, 6], every: 21, names: (r, t) => (t % 3 === 0 ? ["deep " + Q[r[5]][0]] : t % 3 === 1 ? ["first " + D.F[r[5]][1], "first " + D.F[r[6]][1]] : ["mark " + D.P[r[5]][0]]) },
];
const around = (t, d, hit, ahead = d) => { for (let q = Math.max(0, t - d); q <= Math.min(DAYS - 1, t + ahead); q++) if (q !== t && hit(S[q].row, S[t].row)) return true; return false; };
const other = (x) => x.replace(/^(pin|mark) /, (m) => (m === "pin " ? "mark " : "pin ")), since = (x, t) => t + START - (asked[plainN(x)] || -365); // a city pinned before the seam is not the marked one within 45 days, or the other way round
const again = (k, t) => k.names(S[t].row, t).some((x) => since(x, t) < 365 || (other(x) !== x && since(other(x), t) < 45));
const nextDoor = (t, ahead) => around(t, 120, (a, b) => kmOf(D.P[a[0]], D.P[b[0]]) < 25, ahead), nearAsked = (t) => askedPins.some(([n, p]) => t + START - n < 120 && kmOf(p, D.P[S[t].row[0]]) < 25);
// what the draw above keeps apart must stay apart: a pin's country, a crossing's ends, a pair's names, a marked city and the pin, a pair and the day's city
const crowded = (t) => around(t, 5, (a, b) => D.P[a[0]][1] === D.P[b[0]][1]) + around(t, 7, (a, b) => [3, 4].some((i) => [b[3], b[4]].includes(a[i]))) + around(t, 9, (a, b) => [1, 2].some((i) => [b[1], b[2]].includes(a[i])))
  + S.some((s, q) => q % 3 === 2 && Math.abs(q - t) < 45 && D.P[s.row[5]][0] === D.P[S[t].row[0]][0]) + (t % 3 === 2 && S.some((s, q) => Math.abs(q - t) < 45 && D.P[S[t].row[5]][0] === D.P[s.row[0]][0]))
  + [D.P[S[t].row[0]][0]].concat(t % 3 === 2 ? D.P[S[t].row[5]][0] : []).some((c) => S[t].row.slice(1, 3).includes(c));
const swap = (k, t, q) => k.cols.forEach((i) => { const x = S[t].row[i], y = S[q].row[i]; if (x === undefined && y === undefined) return; S[t].row[i] = y; S[q].row[i] = x; });
function move(k, t, ok) { // the same weekday first, then (marked cities and the like come only every third day) the weekday nearest in difficulty
  const all = S.map((s, q) => q).filter((q) => q !== t), days = all.filter((q) => q % k.every === t % k.every).concat(k.every === 21 ? all.filter((q) => q % 3 === t % 3 && q % 21 !== t % 21).sort((a, b) => Math.abs(WEEK[a % 7] - WEEK[t % 7]) - Math.abs(WEEK[b % 7] - WEEK[t % 7])) : []);
  for (const q of days) { const was = crowded(t) + crowded(q); swap(k, t, q); if (!again(k, t) && !again(k, q) && crowded(t) + crowded(q) <= was && ok(t, q)) return true; swap(k, t, q); }
  // no day suits: a place (for a pin or a marked city) of the same weekday that the plan had left over takes its turn
  if (k === KINDS[0] || (k === KINDS[3] && t % 3 === 2)) { const pile = (k === KINDS[0] ? pinPile : markPile)[t % 7], c = k.cols[0], old = S[t].row[c], was = crowded(t); for (let i = 0; i < pile.length; i++) { if (pile[i] === TWIN) continue; S[t].row[c] = pile[i]; if (!again(k, t) && crowded(t) <= was && ok(t, t)) { console.log("from the places left over: " + D.P[pile[i]][0] + ", No. " + (t + START) + ", for " + D.P[old][0]); pile[i] = old; return true; } S[t].row[c] = old; } }
  return false; }
KINDS.forEach((k) => { for (let t = 0; t < DAYS; t++) if (again(k, t) && !move(k, t, () => true)) throw new Error("no day to move " + k.names(S[t].row, t) + " to, from No. " + (t + START)); });
// this step leaves the first twelve weeks alone: they were measured and played for review/difficulty.md and review/playthrough.md
for (let t = 0; t < DAYS; t++) if (nextDoor(t, 0) && !move(KINDS[0], t, (a, b) => b >= 84 && ![a, b].some((d) => nextDoor(d) || nearAsked(d)))) console.log("still next door to an earlier pin: " + D.P[S[t].row[0]][0] + ", No. " + (t + START));
const quoted = JSON.stringify({ C: C2, F: CITYF, Q: Q.map((q) => [q[0], q[1].join(" ")]), S: S.map((s) => s.row) });
fs.writeFileSync(path.join(R, "daily-plan.js"), "// The Daily Voyage's stops from MXS.steep on, one row a day for 60 weeks, then round again. Written by tools/daily-plan-build.js\n// from the site's own tables; do not edit by hand. C: countries daily-data.js left out. F: each largest city's size, as in Atlas. Q: naming prompts. S: [pin, the pair, the\n// crossing's two ends, then a prompt, two events or a marked city].\nwindow.DVPLAN=" + quoted + ";\n");
console.log("pins", pins.length, "crossings", cross.length, "prompts", Q.length, "events", events.length, "marks", marks.length, "| missing countries", C2.map((c) => c[0]).join(" "), "|", Math.round(fs.statSync(path.join(R, "daily-plan.js")).size / 1024) + " KB");
const nm = (i) => D.P[i][0] + ", " + D.P[i][1], fmt = (r, t) => [nm(r[0]), r[1] + "/" + r[2], r[3] + "-" + r[4], t % 3 === 0 ? Q[r[5]][0] + " [" + Q[r[5]][1].length + "]" : t % 3 === 1 ? D.F[r[5]].slice(0, 2).join(" ") + " | " + D.F[r[6]].slice(0, 2).join(" ") : nm(r[5])].join(" || ");
if (process.argv[2]) S.slice(0, +process.argv[2]).forEach((s, t) => console.log(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][t % 7], fmt(s.row, t)));
