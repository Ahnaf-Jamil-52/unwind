// Reveal timeline frames for a couple of knots (npm run dev:ui must be running).
// Solves each knot instantly by placing pins home, then screenshots the reveal at key moments.
async (page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const knots = globalThis.__REVEAL_KNOTS__ || [1, 5];
  const frames = [0.25, 1.15, 2.2, 3.9, 5.2, 7.5];
  for (const knot of knots) {
    await page.goto(`http://127.0.0.1:5173/game.html?reset=1&tutorial=0&knot=${knot}`);
    await page.waitForTimeout(1200);
    // Tap through the opening scene.
    await page.locator('.intro').click();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.waitForTimeout(800);
    const seed = await page.evaluate(async (n) => {
      const m = await import('/content/knots.ts');
      const k = m.SEED_KNOTS[n - 1];
      return { home: k.home, anchors: k.anchors };
    }, knot);
    const ids = seed.home.map((_, i) => i).filter((i) => !seed.anchors.includes(i));
    const map = (p) =>
      page.evaluate((p) => {
        const r = document.querySelector('.board canvas').getBoundingClientRect();
        const S = r.width;
        const fr = S * 0.44;
        return { x: r.left + S / 2 + (p.x - 0.5) * 2 * fr, y: r.top + S / 2 + (p.y - 0.5) * 2 * fr };
      }, p);
    for (let pass = 0; pass < 3; pass++) {
      for (const id of ids) {
        if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') break;
        const cur = await page.evaluate((id) => window.__unwindGame.nodes[id], id);
        const h = seed.home[id];
        if (Math.hypot(cur.x - h.x, cur.y - h.y) < 0.004) continue;
        const a = await map(cur);
        const b = await map(h);
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: 3 });
        await page.mouse.up();
        await page.waitForTimeout(250);
      }
    }
    const startAt = Date.now();
    for (const f of frames) {
      const wait = f * 1000 - (Date.now() - startAt);
      if (wait > 0) await page.waitForTimeout(wait);
      await page.screenshot({ path: `.playwright-mcp/reveal-${knot}-${String(f).replace('.', '_')}.png` });
    }
  }
  return 'ok';
}
