import { chromium } from "playwright";
import assert from "node:assert/strict";

const URL = process.env.URL || "http://127.0.0.1:3021";

const state = (page) =>
  page.evaluate(() => {
    const burger = document.querySelector(".nav-burger");
    const menu = document.querySelector(".mobile-menu");
    const logo = document.querySelector('.nav .apar-logo-responsive');
    const logoBox = logo?.getBoundingClientRect();
    const burgerBox = burger?.getBoundingClientRect();
    const mc = menu && getComputedStyle(menu);
    const mb = menu && menu.getBoundingClientRect();
    let burgerHittable = null;
    if (burger) {
      const r = burger.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      burgerHittable = !!(el && el.closest && el.closest(".nav-burger"));
    }
    let linkHittable = null;
    const a = document.querySelector(".mm-links a");
    if (a) {
      const r = a.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      linkHittable = !!(el && el.closest && el.closest(".mm-links"));
    }
    return {
      burgerDisplay: burger ? getComputedStyle(burger).display : null,
      burgerHittable,
      logoWidth: logoBox?.width,
      logoHeight: logoBox?.height,
      logoCentered: !!logoBox && !!burgerBox && Math.abs(logoBox.top + logoBox.height / 2 - burgerBox.top - burgerBox.height / 2) < 1,
      textLogoVisible: getComputedStyle(logo.querySelector('.apar-logo-inner')).display === 'inline-flex',
      menuOpen: menu?.classList.contains("open") ?? null,
      menuTop: mb ? Math.round(mb.top) : null,
      menuWidth: mb?.width,
      menuHeight: mb?.height,
      viewportHeight: window.innerHeight,
      headerBottom: document.querySelector('.nav')?.getBoundingClientRect().bottom,
      menuFits: !!mb && mb.left >= 0 && mb.right <= window.innerWidth && mb.bottom <= window.innerHeight,
      menuZ: mc?.zIndex,
      linkHittable,
    };
  });

async function scenario(page, label, { scrollTo = 0 } = {}) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), scrollTo);
  await page.waitForTimeout(300);
  await page.locator('.nav .apar-logo-responsive[data-fonts-ready="true"]').waitFor();

  const before = await state(page);
  await page.locator(".nav-burger").tap();
  await page.waitForTimeout(750);
  const opened = await state(page);

  // tap the burger again -> should close (the X), no navigation
  await page.locator(".nav-burger").tap();
  await page.waitForTimeout(750);
  const toggledClosed = (await state(page)).menuOpen === false;

  // reopen, then tap "Clients" in the menu
  await page.locator(".nav-burger").tap();
  await page.waitForTimeout(700);
  let navOk = false;
  try {
    await page.locator(".mobile-menu a", { hasText: "Clients" }).tap({ timeout: 3000 });
    await page.waitForURL("**/clients", { timeout: 4000 });
    navOk = true;
  } catch {
    navOk = false;
  }
  await page.waitForTimeout(500);
  const closed = page.evaluate(
    () => document.querySelector(".mobile-menu")?.classList.contains("open") ?? null,
  );
  const menuOpenAfter = await closed;

  const pass =
    before.burgerDisplay === "flex" &&
    before.logoWidth === 80 && before.logoHeight === 44 && before.logoCentered &&
    before.textLogoVisible &&
    opened.burgerHittable &&
    opened.menuOpen === true &&
    opened.menuTop >= opened.headerBottom &&
    opened.menuWidth <= 280 &&
    opened.menuHeight < opened.viewportHeight &&
    opened.menuFits &&
    opened.linkHittable &&
    toggledClosed &&
    navOk &&
    menuOpenAfter === false;

  console.log(
    `${label.padEnd(22)} burger=${before.burgerDisplay} open=${opened.menuOpen} top=${opened.menuTop} burgerCloses=${toggledClosed} link=${opened.linkHittable} nav=${navOk} closedAfterNav=${menuOpenAfter === false}  -> ${pass ? "PASS" : "FAIL"}`,
  );
  return pass;
}

// Observe every script change instead of sampling at a cadence that could miss
// the transient glyph. Record geometry at the same time to catch layout jumps.
async function checkLogoCycle(page, selectors) {
  await page.waitForFunction(selectors => selectors.every(selector =>
    document.querySelector(selector)?.dataset.fontsReady === 'true'), selectors);
  await page.evaluate(selectors => {
    window.__aparLogoCycles = selectors.map(selector => {
      const logo = document.querySelector(selector);
      const record = { selector, order: [], glyphs: [], boxes: [], fits: true, synchronized: true, sawDissolve: false };
      const sample = () => {
        const inner = logo.querySelector('.apar-logo-inner');
        const letters = [...logo.querySelectorAll('.apar-lead-char')];
        if (letters.length !== record.order.length) {
          record.order = letters.map(el => el.textContent);
          record.glyphs = [];
        }
        const glyph = letters.find(el => getComputedStyle(el).visibility === 'visible');
        if (getComputedStyle(inner).display === 'none' || !glyph) return;
        const slices = logo.querySelectorAll('.apar-pixel-slice');
        if (slices.length) {
          record.sawDissolve ||= new Set([...slices].map(el => el.textContent)).size === 2 &&
            [...slices].every(el => getComputedStyle(el).clipPath.startsWith('path(')) &&
            getComputedStyle(glyph).opacity === '0';
        }
        record.synchronized &&= selectors.every(other => {
          const letters = document.querySelector(other).querySelectorAll('.apar-lead-char');
          return [...letters].find(el => getComputedStyle(el).visibility === 'visible')?.textContent === glyph.textContent;
        });
        if (record.glyphs.at(-1) !== glyph.textContent) record.glyphs.push(glyph.textContent);
        const box = logo.getBoundingClientRect(), wordmark = inner.getBoundingClientRect();
        record.boxes.push({ width: box.width, height: box.height });
        record.fits &&= wordmark.left >= box.left - 1 && wordmark.right <= box.right + 1;
      };
      const observer = new MutationObserver(sample);
      observer.observe(logo, { attributes: true, childList: true, subtree: true });
      sample();
      return { record, observer };
    });
  }, selectors);
  try {
    await page.waitForFunction(() => window.__aparLogoCycles.every(({ record }) => record.glyphs.length > record.order.length), null, { timeout: 30000 });
    const records = await page.evaluate(() => window.__aparLogoCycles.map(({ record }) => record));
    for (const record of records) {
      const order = record.order;
      assert.deepEqual(order, order.includes('அ') ? ['अ', 'A', 'Ա', 'א', 'அ'] : ['अ', 'A', 'Ա', 'א']);
      assert.ok(record.synchronized, 'the header and hero switch letters together');
      assert.ok(record.sawDissolve, `${record.selector}: outgoing and incoming Fit text use tile masks`);
      const start = order.indexOf(record.glyphs[0]);
      assert.notEqual(start, -1);
      assert.deepEqual(record.glyphs, record.glyphs.map((_, i) => order[(start + i) % order.length]));
      assert.ok(record.fits, `${record.selector}: wordmark stays inside its reserved width`);
      assert.ok(record.boxes.every(box => Math.abs(box.width - record.boxes[0].width) < 1 && Math.abs(box.height - record.boxes[0].height) < 1), `${record.selector}: no layout shift during script changes`);
    }
  } finally {
    await page.evaluate(() => { window.__aparLogoCycles.forEach(({ observer }) => observer.disconnect()); delete window.__aparLogoCycles; });
  }
}

const run = async () => {
  const browser = await chromium.launch({
    ...(process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE } : { channel: "chrome" }),
    headless: process.env.HEADLESS === "1",
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  let all = true;

  // 1) home, at top
  let page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForTimeout(2600);
  await checkLogoCycle(page, ['.nav .apar-logo', '.hb-wordmark .apar-logo']);
  all = (await scenario(page, "home (top)")) && all;

  // 2) home, scrolled (nav in .scrolled state)
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForTimeout(2200);
  all = (await scenario(page, "home (scrolled)", { scrollTo: 1600 })) && all;

  // 3) a subpage (/work)
  await page.goto(URL + "/work", { waitUntil: "load" });
  await page.waitForTimeout(1500);
  all = (await scenario(page, "/work (scrolled)", { scrollTo: 900 })) && all;

  // Keyboard users stay in the menu and can always dismiss it.
  await page.locator(".nav-burger").click();
  assert.equal(await page.locator(".mm-links a").first().evaluate(el => el === document.activeElement), true);
  await page.locator(".mm-project").focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(".mm-close").evaluate(el => el === document.activeElement), true);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(".nav-burger").evaluate(el => el === document.activeElement), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".nav-burger").getAttribute("aria-expanded"), "false");

  await page.locator('.nav-burger').click();
  await page.locator('.mm-close').click();
  assert.equal(await page.locator('.nav-burger').getAttribute('aria-expanded'), 'false');
  await page.locator('.nav-burger').click();
  await page.locator('.mobile-menu-backdrop').click({ position: { x: 4, y: 200 } });
  assert.equal(await page.locator('.nav-burger').getAttribute('aria-expanded'), 'false');

  // A fine-pointer tablet must release the lock when resized to desktop.
  const desktop = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const tabletPage = await desktop.newPage();
  await tabletPage.goto(URL + "/work", { waitUntil: "load" });
  await checkLogoCycle(tabletPage, ['.nav .apar-logo']);
  await tabletPage.locator(".nav-burger").click();
  await tabletPage.setViewportSize({ width: 1440, height: 900 });
  await tabletPage.locator(".mobile-menu").waitFor({ state: "hidden" });
  assert.equal(await tabletPage.evaluate(() => document.documentElement.style.overflow), "");
  assert.equal(await tabletPage.locator(".nav-burger").getAttribute("aria-expanded"), "false");
  assert.equal(await tabletPage.locator('.nav .apar-logo-inner').evaluate(el => getComputedStyle(el).display), 'inline-flex');
  assert.equal(await tabletPage.locator('.nav .apar-logo img, .nav .apar-logo svg').count(), 0);
  await checkLogoCycle(tabletPage, ['.nav .apar-logo']);
  await desktop.close();

  console.log("\nconsole errors:", errors.length ? [...new Set(errors)].slice(0, 5) : "none");
  console.log(all ? "VERDICT: PASS — mobile menu works everywhere." : "VERDICT: FAIL");
  await browser.close();
  process.exit(all ? 0 : 1);
};

run().catch((e) => {
  console.error(e);
  process.exit(2);
});
