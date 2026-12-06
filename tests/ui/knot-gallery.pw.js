// Knot gallery for the local UI preview (npm run dev:ui must be running).
// For each seed knot: screenshot the intro (scene + tangle), the half-solved imprint,
// and the finished reveal, at phone size. Files land in .playwright-mcp/knot-<n>-*.png.
async (page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const out = [];
  for (let knot = 1; knot <= 5; knot++) {
    await page.goto(`http://127.0.0.1:5173/game.html?reset=1&tutorial=0&knot=${knot}`);
    await page.waitForTimeout(1200);
    // Tap through the opening scene.
    await page.locator('.intro').click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `.playwright-mcp/knot-${knot}-a-intro.png` });
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.waitForTimeout(900);
    const seed = await page.evaluate(async (n) => {
      const m = await import('/content/knots.ts');
      const k = m.SEED_KNOTS[n - 1];
      return { home: k.home, anchors: k.anchors, answer: k.answer };
    }, knot);
    const map = (p) =>
      page.evaluate((p) => {
        const r = document.querySelector('.board canvas').getBoundingClientRect();
        const S = r.width;
        const fr = S * 0.44;
        return { x: r.left + S / 2 + (p.x - 0.5) * 2 * fr, y: r.top + S / 2 + (p.y - 0.5) * 2 * fr };
      }, p);
    const ids = seed.home.map((_, i) => i).filter((i) => !seed.anchors.includes(i));
    const half = Math.floor(ids.length * 0.4);
    for (let k = 0; k < ids.length; k++) {
      if (k === half) {
        await page.waitForTimeout(600);
        await page.screenshot({ path: `.playwright-mcp/knot-${knot}-b-emerging.png` });
      }
      for (let tries = 0; tries < 2; tries++) {
        if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') break;
        const id = ids[k];
        const cur = await page.evaluate((id) => window.__unwindGame.nodes[id], id);
        const h = seed.home[id];
        if (Math.hypot(cur.x - h.x, cur.y - h.y) < 0.004) break;
        const a = await map(cur);
        const b = await map(h);
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: 5 });
        await page.mouse.up();
        await page.waitForTimeout(450);
      }
      if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') break;
    }
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `.playwright-mcp/knot-${knot}-c-reveal.png` });
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `.playwright-mcp/knot-${knot}-d-alive.png` });
    out.push({ knot, answer: seed.answer, phase: await page.evaluate(() => window.__unwindGame.phase) });
  }
  return JSON.stringify(out);
}
