(function () {
  "use strict";
  var A = window.MXApp, $ = function (s) { return document.querySelector(s); }, two = function (n) { return (n < 10 ? "0" : "") + n; };
  function draw() {
    $("#ver").textContent = A.version ? "Version " + A.version : ""; $("#plusLine").textContent = A.plus ? "You have it. Thank you." : "Map School and every past day" + (A.price ? ", " + A.price + " once" : "");
    $("#restore").hidden = A.plus; var r = A.reminder; $("#rem").checked = !!r.on; $("#remAt").hidden = !r.on; $("#time").value = two(r.h) + ":" + two(r.m);
    var off = false; try { off = localStorage.getItem("dailycity:sound") === "off"; } catch (e) { } $("#snd").checked = !off;
  }
  function remind() {
    var on = $("#rem").checked, t = ($("#time").value || "09:00").split(":");
    A.remind(on, +t[0], +t[1]).then(function (r) { draw(); $("#remLine").textContent = r.denied ? "Notifications are off for Mapelago. Turn them on in the Settings app." : "One quiet note when the day's games are ready"; }, function () { draw(); $("#remLine").textContent = "Reminders work in the app."; });
  }
  $("#rem").onchange = remind; $("#time").onchange = remind;
  $("#snd").onchange = function () { try { localStorage.setItem("dailycity:sound", this.checked ? "on" : "off"); } catch (e) { } };
  $("#restore").onclick = function () { $("#resLine").textContent = "Looking for your purchase."; A.restore().then(function (r) { draw(); $("#resLine").textContent = r.error || "No purchase was found for this Apple Account."; }, function () { $("#resLine").textContent = "The App Store didn't answer. Try again in a moment."; }); };
  window.addEventListener("mxapp", draw); draw();
})();
