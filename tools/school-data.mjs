// Writes web-src/school-data.js: every country the games use, its capital, and the regions of Map School.
//   node tools/school-data.mjs <folder of the website>
// Names and capitals come from the site's own checked table (country.html). FIX holds the few places where a quiz
// needs one clear answer, each with a line that says so. Shapes come from world-lite.js (Natural Earth, public domain).
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const site = path.resolve(process.argv[2] || "../site"), here = path.dirname(fileURLToPath(import.meta.url));

// ---------- the site's table ----------
const src = fs.readFileSync(path.join(site, "country.html"), "utf8");
function tableAt(start) {
  let d = 0, j = start;
  for (; j < src.length; j++) {
    const c = src[j];
    if (c === '"') { j++; while (src[j] !== '"') { if (src[j] === "\\") j++; j++; } }
    else if (c === "[" || c === "{") d++;
    else if (c === "]" || c === "}") { d--; if (!d) { j++; break; } }
  }
  return vm.runInNewContext("(" + src.slice(start, j) + ")");
}
const table = tableAt(src.indexOf('[{cc:"AF",cid:4'));
if (table.length !== 193) throw new Error("expected 193 countries in the site's table, found " + table.length);
table.push({ cc: "TV", cid: 798, name: "Tuvalu", capital: "Funafuti", lat: -8.52, lon: 179.2 });

// ---------- where a quiz needs one clear answer ----------
const FIX = {
  GQ: { cap: "Ciudad de la Paz", note: "The capital moved here from Malabo in January 2026." },
  SZ: { cap: "Mbabane", note: "Lobamba is the royal and legislative capital." },
  LK: { cap: "Sri Jayawardenepura Kotte", note: "It sits beside Colombo, the largest city." },
  MN: { cap: "Ulaanbaatar" },
  BO: { note: "The government sits in La Paz." },
  NL: { note: "The government sits in The Hague." },
  ZA: { note: "Parliament sits in Cape Town and the top court in Bloemfontein." },
  BJ: { note: "The government sits in Cotonou." },
  CI: { note: "Abidjan is the largest city and the old capital." },
  MY: { note: "The government's offices are in Putrajaya." },
  NR: { note: "Nauru has no official capital; its government sits in Yaren." },
  ID: { note: "A new capital, Nusantara, is being built on Borneo." },
  IL: { cap: null } // disputed, so Map School never asks it
};

// ---------- the regions, in the order they are taught ----------
// box: [west, south, east, north] shown for the region. near: closer views for countries too small to tap on the wide one.
const REGIONS = [
  { id: "sam", name: "South America", box: [-83, -56, -34, 13.5], cc: "AR BO BR CL CO EC GY PY PE SR UY VE", free: 1 },
  { id: "nam", name: "North and Central America", box: [-128, 5, -58, 62], cc: "CA US MX GT BZ HN SV NI CR PA", near: [{ cc: "GT BZ HN SV NI CR PA", box: [-93.5, 6.5, -76.5, 19.5] }] },
  { id: "weu", name: "Western Europe", box: [-11.5, 35, 18, 60], cc: "PT ES AD FR MC BE NL LU DE CH LI AT GB IE" },
  { id: "neu", name: "Northern Europe", box: [-25, 53, 33, 72], cc: "IS NO SE FI DK EE LV LT" },
  { id: "ceu", name: "Central and Eastern Europe", box: [11, 42, 58, 62], cc: "PL CZ SK HU RO BG MD UA BY RU" },
  { id: "bal", name: "Italy and the Balkans", box: [6, 34.5, 29.5, 47.8], cc: "IT SM VA MT SI HR BA RS ME AL MK GR" },
  { id: "naf", name: "North Africa", box: [-18, 8, 39, 39], cc: "MR MA DZ TN LY EG SD" },
  { id: "waf", name: "West Africa", box: [-26, 2, 17, 25], cc: "CV SN GM GW GN SL LR CI ML BF GH TG BJ NE NG", near: [{ cc: "SN GM GW GN SL LR", box: [-18.5, 3.5, -7, 17] }] },
  { id: "caf", name: "Central Africa", box: [4, -19, 32, 24], cc: "TD CF CM GQ GA CG CD ST AO" },
  { id: "eaf", name: "East Africa", box: [23, -13, 57.5, 19], cc: "SS ET ER DJ SO KE UG RW BI TZ SC" },
  { id: "saf", name: "Southern Africa", box: [10, -36, 59.5, -8], cc: "ZM MW MZ ZW BW NA ZA LS SZ MG KM MU" },
  { id: "mea", name: "The Middle East", box: [25, 11.5, 63.5, 43], cc: "TR CY SY LB IL JO IQ IR KW SA BH QA AE OM YE", near: [{ cc: "CY LB IL JO SY", box: [31, 28.5, 43, 38] }, { cc: "KW BH QA AE", box: [46, 21.5, 58, 31] }] },
  { id: "cas", name: "The Caucasus and Central Asia", box: [38, 34, 88, 56], cc: "GE AM AZ KZ UZ TM KG TJ" },
  { id: "sas", name: "South Asia", box: [59, -2, 98, 39], cc: "AF PK IN NP BT BD LK MV" },
  { id: "eas", name: "East Asia", box: [72, 17, 147, 54], cc: "CN MN KP KR JP" },
  { id: "sea", name: "Southeast Asia", box: [91, -12, 142, 29], cc: "MM TH LA VN KH MY SG BN PH ID TL" },
  { id: "oce", name: "Oceania", box: [110, -48, 194, 18], cc: "AU NZ PG FJ SB VU WS TO TV KI NR MH FM PW" },
  { id: "car", name: "The Caribbean", box: [-86, 9, -58, 28], cc: "CU JM HT DO BS KN AG DM LC VC BB GD TT", near: [{ cc: "KN AG DM LC VC BB GD TT", box: [-65.5, 9.8, -57.8, 18.4] }] }
];
// where the pin and the name go for scattered islands (longitudes past 180 belong to Oceania's view)
const AT = { KI: [173, 1.4], FM: [158.2, 6.9], MH: [171.2, 7.1], TV: [179.2, -8.5], WS: [187.9, -13.8], TO: [184.8, -21.2], FJ: [178, -17.8], NR: [166.9, -0.5], PW: [134.5, 7.4], MV: [73.5, 4.2], SC: [55.5, -4.7],
  US: [-98, 39.5], NO: [9, 61.2], FR: [2.4, 46.8], NL: [5.5, 52.3], NZ: [171.8, -43], RU: [45, 57], CV: [-23.7, 15.1], ST: [6.6, 0.3], MU: [57.6, -20.3], KM: [43.3, -11.7], CA: [-106, 56], ID: [113.5, -1], MY: [102, 4.2], CL: [-71, -33.5], EC: [-78.5, -1.5], PT: [-8, 39.6], ES: [-3.6, 40.2], HR: [16.3, 45.5], AO: [17.6, -12.3], JP: [138.3, 36.6], GQ: [10.5, 1.6], TT: [-61.3, 10.4], AG: [-61.8, 17.1], KN: [-62.75, 17.33], VC: [-61.2, 13.25], BS: [-77.9, 24.7], GR: [22.2, 39.4], DK: [9.3, 56], YE: [47.6, 15.7], IT: [15.9, 40.8], IL: [34.8, 30.9], VN: [108.2, 14.2], HT: [-72.2, 18.95], QA: [51.2, 25.3], AZ: [47.7, 40.3], TL: [125.8, -8.8] };

const C = {}, seen = {};
const by = Object.fromEntries(table.map((c) => [c.cc, c]));
REGIONS.forEach((r) => {
  r.cc = r.cc.split(" "); (r.near || []).forEach((n) => { n.cc = n.cc.split(" "); });
  r.cc.forEach((cc) => {
    if (!by[cc]) throw new Error("no such country " + cc); if (seen[cc]) throw new Error(cc + " is in two regions"); seen[cc] = 1;
    const c = by[cc], f = FIX[cc] || {}, at = AT[cc] || [c.lon, c.lat];
    C[cc] = { n: c.name, i: c.cid, c: "cap" in f ? f.cap : c.capital, x: +at[0].toFixed(2), y: +at[1].toFixed(2) };
    if (f.note) C[cc].t = f.note;
  });
  (r.near || []).flatMap((n) => n.cc).forEach((cc) => { if (!r.cc.includes(cc)) throw new Error(cc + " is not in " + r.id); });
});
const left = table.filter((c) => !seen[c.cc]); if (left.length) throw new Error("in no region: " + left.map((c) => c.name).join(", "));
const caps = Object.values(C).map((c) => c.c).filter(Boolean); if (new Set(caps).size !== caps.length) throw new Error("two countries share a capital's name");
fs.writeFileSync(path.join(here, "../web-src/school-data.js"),
  "// Written by tools/school-data.mjs: don't edit by hand. n name, i shape number, c capital, x y where its pin goes, t a note about the capital.\n" +
  "window.SCHOOL=" + JSON.stringify({ C, R: REGIONS }) + ";\n");
console.log(Object.keys(C).length + " countries in " + REGIONS.length + " regions, " + caps.length + " capitals");
