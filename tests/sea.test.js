// Atlas's sounding chart and the inked pictures in place of the emoji (0.15.92), run from run.js. Looks only: they say what the
// game says, are not read aloud, keep still when asked to, and leave the other looks and the share text alone.
module.exports = async function ({ b, U, page, check }) {
  const seen = { "dailycity:fathoms:v1": '{"results":{},"game":null}', "mx:seen:fathoms": "1", "mx:seen:ballast": "1" }, small = { viewport: { width: 375, height: 667 } };
  // answers the prompt: 1 is the deepest right answer, 0 the shallowest
  const say = async (p, f) => {
    await p.fill("#fin", await p.evaluate((f) => { const S = __fath.S(), i = S.picks.length, l = S.prompts[i].answers.slice().sort((x, y) => __fath.depth(i, x) - __fath.depth(i, y)); return __fath.name(i, l[Math.round(f * (l.length - 1))]); }, f));
    await p.click("#fgo"); await p.waitForTimeout(300);
  };
  const read = () => {
    const at = (s) => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width && r.height ? [Math.round(r.top), Math.round(r.bottom)] : null; };
    const S = __fath.S(), n = S.picks.length, side = at(".mx-sound"), box = document.querySelector(side ? ".mx-sound" : "#shown .depth"), t = (q) => [...box.querySelectorAll(q)].map((e) => +e.textContent.replace(/,/g, ""));
    return { side, card: at("#shown .depth"), bar: at("#depthBar"), map: at("#shown canvas.mx-mini"), go: at("#fgo"), pass: at("#fpass"), next: at("#fnext"), drawn: document.querySelectorAll(".mx-lead *").length, lead: t(".mx-lead .t"), marks: t(".mx-lead .m"), depths: S.picks.map((c, i) => c ? __fath.depth(i, c) : 0),
      quiet: !!box.closest("[aria-hidden=true]") && !box.querySelector("a,button,input,[tabindex]"), wide: document.documentElement.scrollWidth - innerWidth,
      moving: document.getAnimations().filter((a) => a.playState === "running" && a.effect.target.closest(".mx-deep")).length };
  };
  const J = JSON.stringify;
  {
    const { ctx, p } = await page(b, U + "fathoms.html#day-46", { ctx: small, storage: seen, wait: 1200 }), a = await p.evaluate(read);
    check(!a.side && !a.card && a.go[1] <= 667 && a.pass[1] <= 667 && a.wide <= 0, "atlas on a small phone: the box and both buttons are on the first screen, the chart waits for an answer", J(a));
    await say(p, 0.6); await p.waitForTimeout(1200); const c = await p.evaluate(read);
    check(c.card && !c.side && c.lead.join() === c.depths.join() && c.depths[0] > 0 && c.next[1] <= 667 && c.quiet && c.wide <= 0, "atlas on a small phone: the answer's lead hangs at its depth and Next is still on the screen", J(c));
    check(!c.map || c.map.join() === c.card.join(), "atlas on a small phone: the map and the chart share one row", J([c.map, c.card]));
    check(!p.errs.length, "atlas on a small phone: no errors", p.errs.join(";")); await ctx.close();
  }
  {
    const { ctx, p } = await page(b, U + "fathoms.html#day-46", { desktop: true, storage: seen, wait: 1200, ctx: { reducedMotion: "reduce" } });
    await say(p, 0.9); const c = await p.evaluate(read);
    check(c.side && !c.card && c.lead.join() === c.depths.join() && c.next[1] <= 800 && c.quiet && c.wide <= 0 && !c.moving, "atlas on a desktop: the chart stands beside the game, and nothing moves with reduced motion", J(c));
    for (const f of [1, 0.4, 0, 0.7, 0.5, 0.2]) { await p.click("#fnext"); await p.waitForTimeout(80); await say(p, f); }
    const l = await p.evaluate(() => document.querySelector("#fnext").textContent); await p.click("#fnext"); await p.waitForTimeout(400); const d = await p.evaluate(read);
    check(d.marks.length === 7 && d.marks.join() === d.depths.join() && !d.lead.length, "atlas on a desktop: the finished chart carries the day's seven soundings (" + l + ")", J(d));
    check(await p.evaluate(() => !document.querySelector(".share .mx-e") && [...document.querySelector("#shareText").childNodes].every((n) => n.nodeType === 3)), "atlas: the share text stays plain text"); check(!p.errs.length, "atlas on a desktop: no errors", p.errs.join(";")); await ctx.close();
  }
  for (const id of ["island", "metro"]) {
    const { ctx, p } = await page(b, U + "fathoms.html#day-46", { storage: { ...seen, "dailycity:look": id }, wait: 1200 }); await say(p, 0.6); const c = await p.evaluate(read);
    check(!c.side && !c.drawn && c.bar && !(await p.evaluate(() => document.querySelector(".mx-e"))), `atlas in another look (${id}): the plain depth bar as before, and no pictures over the emoji`, J(c)); await ctx.close();
  }
  {
    const { ctx, p } = await page(b, U + "ballast.html#day-46", { ctx: small, storage: seen, wait: 1200 });
    await p.evaluate(() => __ballast.startDaily()); await p.waitForTimeout(400); // the tutorial has no lives, the Daily has three
    const h = await p.evaluate(() => { const m = document.querySelector("#lvlMeta"), e = [...m.querySelectorAll(".mx-e")]; return { text: m.textContent.slice(0, 5), n: e.length, same: e.every((x) => x.getBoundingClientRect().width > 12), lines: Math.round(m.getBoundingClientRect().height) }; });
    check(h.text.startsWith("\u2665\u2665\u2665") && h.n === 3 && h.same, "ballast: the hearts are drawn, and are still hearts in the text", J(h)); check(!p.errs.length, "ballast: no errors", p.errs.join(";")); await ctx.close();
  }
};
