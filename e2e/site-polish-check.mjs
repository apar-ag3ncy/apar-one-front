import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.URL || "http://127.0.0.1:3021";
const output = process.env.OUTPUT || "/private/tmp/apar-site-polish";
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE } : { channel: "chrome" }),
  headless: true,
});
const context = await browser.newContext({ reducedMotion: "reduce" });
const page = await context.newPage();
const errors = [], results = [];
page.on("pageerror", error => errors.push(String(error)));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", response => {
  if (response.status() >= 400 && new URL(response.url()).origin === new URL(base).origin) errors.push(`${response.status()} ${response.url()}`);
});
async function visit(route) {
  const response = await page.goto(base + route, { waitUntil: "load" });
  assert.equal(response.status(), 200, route);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
}
async function revealAssets() {
  // Trigger lazy media in their real viewport, including the end of long pages.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * .8) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise(resolve => setTimeout(resolve, 80));
    }
    scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(400);
}
async function check(name, test) {
  await test(); results.push(name); console.log(`PASS ${name}`);
}
try {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit("/work");
  await check("Our Work opens on the featured case studies", async () => {
    assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "Featured Work");
    assert.equal(await page.locator("#featured-work .flow-project").count(), 8);
    assert.equal(await page.locator("#apar-galaxy").count(), 0);
  });
  await page.locator('.nav-links a[href="/studio"]').click();
  await page.waitForURL("**/studio");
  await check("Studio connects visitors to the team and studio", async () => {
    assert.equal(await page.locator('main a[href="/team"]').count(), 1);
    assert.equal(await page.locator('main a[href="/careers"]').count(), 1);
    assert.equal(await page.locator('main a[href*="google.com/maps"]').count(), 1);
    assert.equal(await page.locator('a[href="/manifesto"]').count(), 0);
  });
  for (const size of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const route of ["/", "/work", "/studio", "/clients", "/what-we-do", "/start", "/team", "/work/chheda", "/work/a-paramount"]) {
      await visit(route);
      await revealAssets();
      await check(`${size.width}px ${route}: no overflow or broken images`, async () => {
        const state = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
          broken: [...document.images].filter(image => image.complete && !image.naturalWidth).map(image => image.src) }));
        assert(state.overflow <= 1, JSON.stringify(state));
        assert.deepEqual(state.broken, []);
        assert.equal(await page.locator("footer.cosmic-footer").count(), route === "/" ? 1 : 0);
        assert.equal(await page.locator("#apar-galaxy").count(), route === "/" ? 1 : 0);
        if (route === "/") {
          const studio = page.locator("footer").getByRole("link", { name: /open in Google Maps/i });
          const map = new URL(await studio.getAttribute("href"));
          assert.equal(map.origin + map.pathname, "https://www.google.com/maps/search/");
          assert.equal(map.searchParams.get("api"), "1");
          assert.equal(map.searchParams.get("query"), (await studio.textContent()).trim());
          assert.equal(await studio.getAttribute("target"), "_blank");
          assert.equal(await page.locator(".flow-project").count(), 8);
          assert.equal(await page.locator('img[src*="achal-one-glass"]').count(), 0);
          if (size.width > 900) {
            const boxes = await page.locator(".flow-project-image").evaluateAll(images => images.map(image => {
              const box = image.getBoundingClientRect(); return { x: box.x, y: box.y, width: box.width, height: box.height };
            }));
            for (let i = 0; i < boxes.length; i += 2) {
              const a = boxes[i], b = boxes[i + 1];
              assert(Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1 && b.x > a.x, "Featured images must remain equal, aligned pairs");
            }
          }
        }
        if (route === "/start" && size.width <= 900) {
          const positions = await page.evaluate(() => [".start-head", ".start-fields", ".start-aesthetic", ".start-actions"].map(selector => document.querySelector(selector).getBoundingClientRect().top));
          assert(positions.every((top, index) => index === 0 || top > positions[index - 1]), `mobile form order: ${positions}`);
        }
      });
      if ((size.width === 1440 && ["/work", "/clients", "/what-we-do"].includes(route)) || (size.width === 390 && ["/work", "/start", "/team"].includes(route))) {
        await page.screenshot({ path: `${output}/${route.slice(1)}-${size.width}.png`, fullPage: true });
      }
    }
  }
  await check("FAQ expands and collapses with keyboard", async () => {
    await visit("/");
    assert.equal(await page.locator(".home-journey, .journey-sky, [data-journey-ready]").count(), 0);
    const gap = await page.evaluate(() => document.getElementById("apar-galaxy").getBoundingClientRect().top
      - document.getElementById("contact").getBoundingClientRect().bottom);
    assert.ok(Math.abs(gap) <= 2, "Galaxy immediately follows the FAQ");

    const question = page.locator(".faq-q").first();
    await question.focus(); await page.keyboard.press("Enter");
    assert.equal(await question.getAttribute("aria-expanded"), "true");
    await page.keyboard.press("Enter");
    assert.equal(await question.getAttribute("aria-expanded"), "false");
  });
  await check("brief rejects whitespace and accurately explains the email handoff", async () => {
    await visit("/start");
    await page.locator('input[autocomplete="organization"]').fill("   ");
    await page.locator("textarea").fill("   ");
    await page.locator('input[autocomplete="name"]').fill("   ");
    await page.locator('input[type="email"]').fill("preview@example.com");
    await page.locator(".start-submit").click();
    assert.match(await page.locator(".start-error[role=alert]").innerText(), /Please add your brand/);
    await page.locator('input[autocomplete="organization"]').fill("Preview brand");
    await page.locator("textarea").fill("Preview only — no message will be sent.");
    await page.locator('input[autocomplete="name"]').fill("Preview reviewer");
    if ((await page.locator(".start-submit").innerText()).includes("Prepare email")) {
      // Synthetic submission has no user gesture; headless Chrome cannot open
      // an external mail client. No email or API request is sent by this check.
      await page.locator(".start-form").evaluate(form => form.requestSubmit());
      await page.waitForTimeout(200);
      assert.match(await page.locator(".start-done").innerText(), /haven't received it yet/);
      assert.match(await page.getByRole("link", { name: "Open email draft" }).getAttribute("href"), /^mailto:info@apar.agency/);
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async text => { window.__copiedBrief = text; } } });
      });
      await page.getByRole("button", { name: "Copy brief" }).click();
      assert.match(await page.locator(".start-copy-status").innerText(), /Brief copied/);
      assert.match(await page.evaluate(() => window.__copiedBrief), /Brand: Preview brand/);
    }
  });
  assert.deepEqual(errors, [], "console/runtime/HTTP errors");
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ checks: results, errors }, null, 2));
  console.log(`PASS ${results.length} checks; zero console/runtime/HTTP errors`);
} finally { await browser.close(); }
