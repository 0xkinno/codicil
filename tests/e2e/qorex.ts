// The owner signs with the QoreX wallet (mock, real ML-DSA-87 through QoreSign): seal and check in. Heir is a browser identity.
import { chromium } from "playwright-core";
import { createQorexMock } from "@qorechain/qorex-wallet-mock";
import { readFileSync } from "node:fs";

const SITE = process.env.SITE_URL ?? "http://localhost:3100";
const mnemonic = JSON.parse(readFileSync(".keys/mnemonics.json", "utf8")).QOREX_MOCK;
const mock = createQorexMock({ profile: "planned", mnemonic, accountIndex: 0 });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await page.addInitScript({ content: mock.initScript() });
page.on("pageerror", (e) => console.log("page error:", e.message.slice(0, 200)));
await page.goto(SITE + "/family", { waitUntil: "networkidle" });
console.log("native addr:", await page.evaluate("window.__qorexMock.addresses().native"));
// heir as a browser identity
await page.getByRole("button", { name: /Create heir identity here/ }).click();
await page.locator("text=Ready").first().waitFor({ timeout: 240000 });
console.log("heir ready");
// owner through QoreX
await page.getByRole("button", { name: "Use my QoreX wallet" }).click();
await page.getByText("Signing happens in your QoreX wallet").waitFor({ timeout: 30000 });
console.log("owner connected through QoreX");
await page.waitForTimeout(2500);
await page.getByRole("button", { name: /Seal it/ }).click();
await page.waitForURL(/\/estate\//, { timeout: 180000 });
console.log("sealed:", page.url().split("?")[0]);
await page.getByRole("button", { name: "I'm here" }).waitFor({ timeout: 60000 });
await page.waitForTimeout(3000);
await page.getByRole("button", { name: "I'm here" }).click();
await page.getByText(/I'm here: 0x/).waitFor({ timeout: 90000 });
console.log("check-in signed by QoreX and accepted on chain");
const reqs = await page.evaluate("window.__qorexMock.requests.map(r => r.method + ':' + r.outcome)");
console.log("wallet requests:", JSON.stringify(reqs));
await page.screenshot({ path: "docs/screens/qorex-owner.png", fullPage: true });
await browser.close();
