// Responsive QA against a running site. Usage: SITE_URL=https://... npx tsx tests/e2e/responsive.ts
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const SITE = process.env.SITE_URL ?? "http://localhost:3000";
const VIEWPORTS = [[1440, 900], [1280, 800], [1024, 768], [834, 1194], [390, 844], [412, 915], [360, 740]] as const;
const PAGES = ["/", "/family", "/seal", "/lab", "/proof", "/docs"];
const results: any[] = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
mkdirSync("docs/screens/qa", { recursive: true });
for (const [w, h] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const path of PAGES) {
    await page.goto(SITE + path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(600);
    const m = await page.evaluate(`(() => {
      var doc = document.documentElement;
      var hscroll = doc.scrollWidth > window.innerWidth + 1;
      var h1 = document.querySelector("h1");
      var hero = h1 ? h1.getBoundingClientRect() : null;
      var imgEl = document.querySelector("img[alt^='A letter']");
      var img = imgEl ? imgEl.getBoundingClientRect() : null;
      var overlap = hero && img ? !(hero.right <= img.left || img.right <= hero.left || hero.bottom <= img.top || img.bottom <= hero.top) : false;
      var btns = Array.prototype.slice.call(document.querySelectorAll("a.btn, button.btn")).map(function (e) { return e.getBoundingClientRect(); }).filter(function (r) { return r.width > 0; });
      var small = btns.filter(function (r) { return r.height < 43.5 && window.innerWidth < 900; }).length;
      return { hscroll: hscroll, overlap: overlap, buttons: btns.length, smallButtons: small };
    })()`) as any;
    results.push({ viewport: `${w}x${h}`, path, ...m });
    if (path === "/") await page.screenshot({ path: `docs/screens/qa/landing-${w}x${h}.png` });
  }
  await ctx.close();
}
await browser.close();
const bad = results.filter((r) => r.hscroll || r.overlap || r.smallButtons);
writeFileSync("docs/proof/responsive.json", JSON.stringify({ site: SITE, ranAt: new Date().toISOString(), results, failures: bad }, null, 2) + "\n");
console.log(`${results.length} checks, ${bad.length} failures`);
for (const b of bad) console.log(JSON.stringify(b));
process.exit(bad.length ? 1 : 0);
