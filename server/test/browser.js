import { MongoMemoryServer } from "mongodb-memory-server-core";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const db = await MongoMemoryServer.create({ binary: { version: "7.0.24" } });
const api = spawn("node", ["dist/index.js"], {
  cwd: "server",
  env: {
    ...process.env,
    PORT: "3001",
    NODE_ENV: "test",
    ALLOWED_ORIGINS: "http://localhost:5173",
    MONGODB_URI: db.getUri(),
    JWT_SECRET: randomBytes(32).toString("hex"),
  },
  stdio: "inherit",
});
const web = spawn("node", ["node_modules/vite/bin/vite.js"], {
  cwd: "client",
  stdio: "inherit",
  env: { ...process.env, VITE_API_BASE_URL: "http://localhost:3001/api" },
});
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  for (let i = 0; i < 100; i++) {
    if (
      await fetch("http://localhost:3001/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await wait(100);
  }
  const errors = [];
  const pages = [];
  for (const n of [1, 2]) {
    const p = await browser.newPage({
      viewport: n === 1 ? { width: 1280, height: 800 } : { width: 375, height: 700 },
    });
    pages.push(p);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    p.setDefaultTimeout(10000);
    await p.goto("http://localhost:5173");
    await p.getByText("New to Chatly", { exact: false }).click();
    for (const [k, v] of Object.entries({
      name: `Tester ${n}`,
      mobileNumber: `999999999${n}`,
      email: `${n}@example.org`,
      password: `Trial!1${randomBytes(7).toString("hex")}`,
    }))
      await p.locator(`[name=${k}]`).fill(v);
    await p.getByText("Create account", { exact: true }).click();
    await p.getByText("Connected", { exact: true }).waitFor();
  }
  const [a, b] = pages;
  await a.getByLabel("Find people").fill("Tester 2");
  await a.getByText("Tester 2", { exact: true }).click();
  await a.getByLabel("Message", { exact: true }).fill("Hello world");
  await a.getByLabel("Send message").click();
  await b.getByText("Hello world").click();
  await b.getByLabel("Like message").click();
  await a.locator("article button").filter({ hasText: "1" }).waitFor();
  await b.getByLabel("Message", { exact: true }).fill("Mobile reply");
  await b.getByLabel("Send message").click();
  await a.locator("article").getByText("Mobile reply").waitFor();
  for (const p of pages)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await a.reload();
  await a.getByText("Mobile reply").waitFor();
  await a.getByLabel("Sign out").click();
  await a.getByText("Welcome back").waitFor();
  assert.deepEqual(errors, []);
  console.log("Web smoke test passed");
} finally {
  await browser?.close();
  api.kill();
  web.kill();
  await db.stop();
}
