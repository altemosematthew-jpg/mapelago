// From No. 24 (0.15.78) Dead Reckoning, Logbook, Bigger? and Stamps hand today's game over to the Daily Voyage or Atlas.
// The tests still play those pages as they are, so every context gets the pages' stay hook (window.__mxStay).
// b.rawContext() opens a context without it, to test the hand-over itself.
module.exports = (b) => {
  const nc = b.newContext.bind(b);
  b.rawContext = nc;
  b.newContext = async (o) => { const c = await nc(o); await c.addInitScript(() => { window.__mxStay = 1; window.__mxTiles = 1; }); return c; };
  return b;
};
