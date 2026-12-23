// From No. 24 (0.15.78) Dead Reckoning, Logbook, Bigger? and Stamps hand today's game over to the Daily Voyage or Atlas.
// The tests still play those pages as they are, so every context gets the pages' stay hook (window.__mxStay).
// b.rawContext() opens a context without it, to test the hand-over itself.
// A test that waits for something that never comes used to hang the whole suite without a word (0.15.88: a broken share
// card). Pass { stall: seconds } and the run stops with the page it was on when nothing has been opened for that long.
module.exports = (b, opt) => {
  const nc = b.newContext.bind(b), last = { t: Date.now(), url: "nothing yet" };
  const watch = (c) => { last.t = Date.now(); c.on("page", (p) => { last.t = Date.now(); p.on("framenavigated", (f) => { if (f === p.mainFrame()) { last.t = Date.now(); last.url = f.url(); } }); }); return c; };
  b.rawContext = async (o) => watch(await nc(o));
  b.newContext = async (o) => { const c = watch(await nc(o)); await c.addInitScript(() => { window.__mxStay = 1; window.__mxTiles = 1; }); return c; };
  if (opt && opt.stall) setInterval(() => { if (Date.now() - last.t < opt.stall * 1000) return; console.error(`\nSTUCK: nothing new opened for ${opt.stall} seconds; the last page was ${last.url}`); process.exit(3); }, 5000).unref();
  return b;
};
