// UI QA capture for the local preview (npm run dev:ui must be running).
// Walks every screen and feature at one or more device sizes and saves screenshots into
// .playwright-mcp/qa-<size>-<nn>-<screen>.png for visual review. Edit SIZES to choose sizes.
async (page) => {
  const SIZES = [
    { tag: 'phone', width: 390, height: 844 },
    { tag: 'phone-small', width: 360, height: 640 },
    { tag: 'phone-landscape', width: 844, height: 390 },
    { tag: 'tablet', width: 820, height: 1180 },
    { tag: 'tablet-landscape', width: 1180, height: 820 },
    { tag: 'desktop', width: 1440, height: 900 },
  ];
  const ONLY = globalThis.__QA_ONLY__ || null;
  const BASE = 'http://127.0.0.1:5173/game.html';
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 140)));
  const out = [];
  const scrolls = [];
  const wait = (ms) => page.waitForTimeout(ms);
  const shotter = (tag) => {
    let n = 0;
    return async (name) => {
      n++;
      const file = `.playwright-mcp/qa-${tag}-${String(n).padStart(2, '0')}-${name}.png`;
      await page.screenshot({ path: file });
      out.push(file);
      // Anything that scrolls (the page or an element inside it) is reported.
      const sc = await page.evaluate(() => {
        const found = [];
        if (document.documentElement.scrollWidth > innerWidth + 2) found.push('page scrolls sideways');
        if (document.documentElement.scrollHeight > innerHeight + 2) found.push('page scrolls down');
        document.querySelectorAll('body *').forEach((el) => {
          const st = getComputedStyle(el);
          if (st.display === 'none' || st.visibility === 'hidden') return;
          const y = /(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 2;
          const x = /(auto|scroll)/.test(st.overflowX) && el.scrollWidth > el.clientWidth + 2;
          if (x || y) found.push(`${el.className || el.tagName} scrolls ${x ? 'sideways' : 'down'}`);
        });
        return found;
      });
      if (sc.length) scrolls.push(`${name}: ${sc.join(', ')}`);
    };
  };
  const solve = async (knot, guess) => {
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
    let n = 0;
    for (let pass = 0; pass < 2; pass++)
      for (const id of ids) {
        if ((await page.evaluate(() => window.__unwindGame.phase)) !== 'play') return;
        if (await page.evaluate((id) => window.__unwindGame.locked[id], id)) continue;
        const cur = await page.evaluate((id) => window.__unwindGame.nodes[id], id);
        const a = await map(cur);
        const b = await map(seed.home[id]);
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: 3 });
        await page.mouse.up();
        await wait(220);
        n++;
        if (guess && n === 3) {
          await page.getByRole('button', { name: 'Guess', exact: true }).click();
          await wait(300);
          await page.keyboard.type(guess);
          await page.keyboard.press('Enter');
          await wait(600);
        }
      }
  };
  const close = async () => {
    const c = page.getByRole('button', { name: 'Close' });
    if (await c.count()) await c.first().click();
    await wait(350);
  };

  for (const sz of SIZES) {
    if (ONLY && !ONLY.includes(sz.tag)) continue;
    const shot = shotter(sz.tag);
    await page.setViewportSize({ width: sz.width, height: sz.height });
    // Opening scene
    await page.goto(`${BASE}?reset=1&tutorial=0&knot=1`);
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('unwind-mock')).forEach((k) => localStorage.removeItem(k)));
    await page.goto(`${BASE}?reset=1&tutorial=0&knot=1`);
    await wait(3900);
    await shot('opening');
    await page.locator('.intro').click();
    await wait(1000);
    await shot('start');
    // Sheets from the start screen
    await page.getByRole('button', { name: 'Past knots' }).click();
    await wait(700);
    await shot('calendar');
    await page.getByRole('tab', { name: 'Your sky' }).click();
    await wait(700);
    await shot('sky');
    await page.getByRole('tab', { name: 'Community' }).click();
    await wait(800);
    await shot('community');
    await close();
    await page.getByRole('button', { name: 'Leaderboard' }).click();
    await wait(800);
    await shot('leaderboard');
    await close();
    await page.getByRole('button', { name: 'Settings' }).click();
    await wait(500);
    await shot('settings');
    await close();
    // Play, guess, reveal, result
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await wait(1000);
    await shot('play');
    await page.getByRole('button', { name: 'Guess', exact: true }).click();
    await wait(450);
    await shot('guess');
    await page.keyboard.press('Escape');
    await wait(300);
    await solve(1, 'whale');
    await wait(4200);
    await shot('reveal');
    await wait(4000);
    await shot('result-score');
    const tabs = ['Details', 'Crowd'];
    for (const t of tabs) {
      await page.getByRole('tab', { name: t }).click();
      await wait(900);
      await shot(`result-${t.toLowerCase()}`);
    }
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await wait(600);
    await shot('share');
    await close();
    await page.getByRole('button', { name: /See the wall/ }).click();
    await wait(800);
    await shot('wall');
    await close();
    // Tutorial welcome and one tour step
    await page.goto(`${BASE}?reset=1&tutorial=1&knot=1`);
    await wait(2000);
    await page.locator('.intro').click();
    await wait(1000);
    await shot('tutorial-welcome');
    await page.getByRole('button', { name: 'Show me' }).click();
    await wait(1300);
    await page.getByRole('button', { name: 'Next' }).click();
    await wait(700);
    await shot('tutorial-tour');
    // Knot maker
    await page.goto(`${BASE}?reset=1&tutorial=0&knot=2`);
    await wait(2000);
    await page.locator('.intro').click();
    await wait(900);
    await page.getByRole('button', { name: 'Settings' }).click();
    await wait(400);
    await page.getByRole('button', { name: 'Make a knot' }).click();
    await wait(700);
    const r = await page.evaluate(() => {
      const b = document.querySelector('.mk-board').getBoundingClientRect();
      return { l: b.left, t: b.top, w: b.width };
    });
    const at = (p) => ({ x: r.l + p[0] * r.w, y: r.t + p[1] * r.w });
    const pts = [[0.22, 0.6], [0.78, 0.6], [0.66, 0.78], [0.34, 0.78], [0.5, 0.6], [0.5, 0.2], [0.63, 0.42], [0.37, 0.42]];
    for (const p of pts) {
      const s = at(p);
      await page.mouse.click(s.x, s.y);
      await wait(60);
    }
    for (const [a, b] of [[0, 4], [4, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 4], [5, 7], [7, 4]]) {
      const s = at(pts[a]);
      const e = at(pts[b]);
      await page.mouse.move(s.x, s.y);
      await page.mouse.down();
      await page.mouse.move(e.x, e.y, { steps: 5 });
      await page.mouse.up();
      await wait(80);
    }
    await wait(300);
    await shot('maker-draw');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await wait(400);
    await page.getByPlaceholder('a teapot').fill('sailboat');
    await wait(200);
    await shot('maker-details');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await wait(2400);
    await shot('maker-polish');
    await page.getByRole('button', { name: 'Close the knot maker' }).click();
    await wait(400);
    // Moderator tools
    await page.getByRole('button', { name: 'Settings' }).click();
    await wait(400);
    await page.getByRole('button', { name: 'Moderator tools' }).click();
    await wait(800);
    await shot('mod-queue');
    await page.locator('.mod-row').first().click();
    await wait(600);
    await shot('mod-review');
  }
  return JSON.stringify({ count: out.length, scrolls, errs: [...new Set(errs)] });
}
