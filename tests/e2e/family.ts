// Judge door end to end in a real browser: create owner and heir, enrol, seal, land on the estate page.
import { chromium } from "playwright-core";
const SITE = process.env.SITE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("console error:", m.text().slice(0, 200)); });
page.on("pageerror", (e) => console.log("page error:", e.message.slice(0, 200)));
await page.goto(SITE + "/family", { waitUntil: "networkidle" });
for (const name of ["owner", "heir"]) {
  await page.getByRole("button", { name: new RegExp(`Create ${name} identity here`) }).click();
  await page.locator(`text=Ready`).nth(name === "owner" ? 0 : 1).waitFor({ timeout: 240000 });
  console.log(name, "enrolled");
}
await page.waitForTimeout(1500);
const sealBtn = page.getByRole("button", { name: /Seal it/ });
await sealBtn.waitFor({ timeout: 60000 });
console.log("seal enabled:", await sealBtn.isEnabled());
await page.screenshot({ path: "docs/screens/family-before-seal.png", fullPage: true });
await sealBtn.click();
await page.waitForURL(/\/estate\//, { timeout: 120000 });
await page.getByText("The pulse").waitFor();
await page.waitForTimeout(5000);
console.log("estate page:", page.url());
console.log(await page.locator("main").innerText().then((t) => t.slice(0, 400)));
await page.screenshot({ path: "docs/screens/estate.png", fullPage: true });
await page.getByText("Released. The heir can open the letter.").waitFor({ timeout: 420000 });
console.log("released");
await page.goto(page.url().replace("/estate/", "/heir/").split("?")[0], { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Open the letter" }).click();
await page.locator("blockquote").waitFor({ timeout: 60000 });
console.log("letter:", await page.locator("blockquote").innerText());
await page.screenshot({ path: "docs/screens/heir-open.png", fullPage: true });
await page.getByRole("button", { name: "Claim QOR" }).click();
await page.getByText(/Claimed QOR/).waitFor({ timeout: 90000 });
console.log("claimed");
await page.screenshot({ path: "docs/screens/heir-claimed.png", fullPage: true });
await browser.close();
