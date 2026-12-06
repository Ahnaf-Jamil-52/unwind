// Layout matrix for the local UI preview (npm run dev:ui must be running).
// Run with the Playwright MCP "run code" tool using this file. It plays knots on phone,
// tablet and desktop sizes, screenshots every phase into .playwright-mcp/, and reports any
// overlap between the board, the panel and the top bar, or anything off screen.
async (page) => {
  async function playthrough(page, { knot = 1, width = 390, height = 844, tag = 'shot', dir = '.playwright-mcp', guessAt = 5 } = {}) {
    await page.setViewportSize({ width, height });
    const url = `http://127.0.0.1:5173/game.html?reset=1&tutorial=0&knot=${knot}`;
    await page.goto(url);
    await page.waitForTimeout(1200);
    // Tap through the opening scene.
    await page.locator('.intro').click();
    await page.waitForTimeout(800);
    const problems = [];

    const checkLayout = async (phase) => {
      const res = await page.evaluate(() => {
        const r = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { l: b.left, t: b.top, r: b.right, b: b.bottom };
        };
        // Any button whose text wraps onto a second line is a failure.
        const wrapped = [...document.querySelectorAll('button')].filter((b) => {
          const st = getComputedStyle(b);
          if (st.display === 'none' || b.offsetParent === null || !b.textContent.trim()) return false;
          // Measure text only: each text node must sit on a single line.
          const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
            if (lines.size > 1) return true;
          }
          return false;
        }).map((b) => b.textContent.trim());
        return {
          wrapped,
          vw: innerWidth,
          vh: innerHeight,
          top: r('.topbar'),
          board: r('.board canvas'),
          panelKids: [...document.querySelectorAll('.panel > *')].map((el) => {
            const b = el.getBoundingClientRect();
            return { l: b.left, t: b.top, r: b.right, b: b.bottom, cls: el.className };
          }),
        };
      });
      const hit = (a, b) => a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
      const out = (a) => a && (a.l < -1 || a.t < -1 || a.r > res.vw + 1 || a.b > res.vh + 1);
      res.panelKids.forEach((k) => {
        if (hit(k, res.board)) problems.push(`${phase}: panel ${k.cls} overlaps board`);
        if (hit(k, res.top)) problems.push(`${phase}: panel ${k.cls} overlaps topbar`);
        if (out(k)) problems.push(`${phase}: panel ${k.cls} off screen`);
      });
      if (hit(res.top, res.board)) problems.push(`${phase}: topbar overlaps board`);
      res.wrapped.forEach((t) => problems.push(`${phase}: button text wraps: ${t}`));
      if (out(res.board)) problems.push(`${phase}: board off screen`);
      if (res.board && res.board.r - res.board.l < 180) problems.push(`${phase}: board too small (${Math.round(res.board.r - res.board.l)}px)`);
    };

    await checkLayout('intro');
    await page.screenshot({ path: `${dir}/${tag}-1-intro.png` });
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.waitForTimeout(900);
    await checkLayout('play');

    const { SEED_KNOTS } = await page.evaluate(async () => {
      const m = await import('/content/knots.ts');
      return { SEED_KNOTS: m.SEED_KNOTS.map((k) => ({ home: k.home, anchors: k.anchors })) };
    });
    const seed = SEED_KNOTS[knot - 1];
    const map = (p) =>
      page.evaluate((p) => {
        const c = document.querySelector('.board canvas');
        const r = c.getBoundingClientRect();
        const S = r.width;
        const fr = S * 0.44;
        return { x: r.left + S / 2 + (p.x - 0.5) * 2 * fr, y: r.top + S / 2 + (p.y - 0.5) * 2 * fr };
      }, p);
    const ids = seed.home.map((_, i) => i).filter((i) => !seed.anchors.includes(i));
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647), s / 2147483647);
    for (let k = 0; k < ids.length; k++) {
      if (k === guessAt) {
        await page.screenshot({ path: `${dir}/${tag}-2-play.png` });
        const g = page.getByRole('button', { name: 'Guess', exact: true });
        if (await g.count()) {
          await g.click();
          await page.waitForTimeout(400);
          await checkLayout('guess');
          await page.screenshot({ path: `${dir}/${tag}-3-guess.png` });
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      }
      const id = ids[k];
      const cur = await page.evaluate((id) => window.__unwindGame.nodes[id], id);
      const h = seed.home[id];
      const a = await map(cur);
      const b = await map({ x: h.x + (rnd() - 0.5) * 0.08, y: h.y + (rnd() - 0.5) * 0.08 });
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      for (let i = 1; i <= 5; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / 5, a.y + ((b.y - a.y) * i) / 5);
      await page.mouse.up();
      await page.waitForTimeout(550);
      if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') break;
    }
    // If snapping left a few crossings, finish by placing remaining pins exactly.
    for (let pass = 0; pass < 2; pass++) {
      if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') break;
      for (const id of ids) {
        if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') break;
        const cur = await page.evaluate((id) => window.__unwindGame.nodes[id], id);
        const h = seed.home[id];
        if (Math.hypot(cur.x - h.x, cur.y - h.y) < 0.004) continue;
        const a = await map(cur);
        const b = await map(h);
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(400);
      }
    }
    await page.waitForTimeout(4600);
    await page.screenshot({ path: `${dir}/${tag}-4-swim.png` });
    await page.waitForTimeout(3200);
    await checkLayout('result');
    await page.screenshot({ path: `${dir}/${tag}-5-result.png` });
    const phase = await page.evaluate(() => window.__unwindGame.phase);
    return { tag, phase, problems };
  }


  const sizes = [
    { tag: 'phone', width: 390, height: 844 },
    { tag: 'phone-small', width: 360, height: 640 },
    { tag: 'phone-landscape', width: 844, height: 390 },
    { tag: 'tablet', width: 820, height: 1180 },
    { tag: 'tablet-landscape', width: 1180, height: 820 },
    { tag: 'desktop', width: 1440, height: 900 },
  ];
  const only = globalThis.__UNWIND_SIZES__;
  const results = [];
  for (const sz of sizes) {
    if (only && !only.includes(sz.tag)) continue;
    results.push(await playthrough(page, { knot: 1, ...sz }));
  }
  return JSON.stringify(results);
}
