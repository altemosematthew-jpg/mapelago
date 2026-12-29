// Mapelago Plus: what it adds, its price as the App Store gives it, and the two buttons Apple asks for (buy, restore).
(function () {
  "use strict";
  var A = window.MXApp, $ = function (s) { return document.querySelector(s); }, busy = false;
  var from = (/[?&]from=(\w+)/.exec(location.search) || [])[1], T = A.today();
  $("#pastLine").textContent = ((T - 1) * A.games.length).toLocaleString("en-US") + " puzzles so far, and " + A.games.length + " more every day.";
  function say(t) { $("#msg").textContent = t; }
  function back() { location.replace(from === "school" ? "school.html" : from === "past" ? "past.html" : from === "settings" ? "settings.html" : "./"); }
  function draw() {
    var b = $("#buy"); $("#restore").hidden = A.plus;
    if (A.plus) { b.disabled = false; b.textContent = from === "past" ? "Open past days" : "Open Map School"; b.onclick = function () { location.replace(from === "past" ? "past.html" : "school.html"); }; if (!busy) say("You have Mapelago Plus. Thank you."); return; }
    b.disabled = busy || !A.price; b.textContent = busy ? "One moment" : A.price ? "Get Plus for " + A.price : "The App Store isn't answering"; b.onclick = buy;
  }
  function buy() {
    busy = true; say(""); draw();
    A.buy().then(function (r) { busy = false; draw(); if (r.plus) say("Mapelago Plus is yours. Thank you."); else if (r.pending) say("Waiting for approval. Plus switches on by itself once it comes."); else if (r.error) say(r.error); }, function () { busy = false; draw(); say("The purchase didn't go through. Nothing was charged."); });
  }
  $("#restore").onclick = function () { var me = this; me.disabled = true; say("Looking for your purchase."); A.restore().then(function (r) { me.disabled = false; draw(); say(r.plus ? "Welcome back. Plus is on." : r.error || "No purchase was found for this Apple Account."); }, function () { me.disabled = false; say("The App Store didn't answer. Try again in a moment."); }); };
  $("#back").onclick = back; window.addEventListener("mxapp", draw); draw();
})();
