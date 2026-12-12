import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "@playwright/test";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "assets", "readme");
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
const gifEncoder = path.join(root, "scripts", "encode-readme-hero-gif.ps1");
const baseOsKeys = [
  "PATH", "SystemRoot", "WINDIR", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA", "APPDATA",
  "HOMEDRIVE", "HOMEPATH", "PATHEXT", "ComSpec", "ProgramFiles", "ProgramW6432",
  "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS",
];
const captured = [];
const unavailable = [];
let server;
let browser;
let diagnosticServerLog = "";

function makeIsolatedDemoEnvironment(port) {
  const env = Object.fromEntries(baseOsKeys.filter((key) => process.env[key]).map((key) => [key, process.env[key]]));
  // Neutralize every supported local setting without reading or printing its value.
  // Next.js then cannot inherit credentials from .env.local into the demo server.
  const template = requireEnvTemplate();
  for (const line of template.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (match) env[match[1]] = "";
  }
  Object.assign(env, {
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${port}`,
    ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
    PORT: String(port),
    ZEQUEE_ALLOW_LOCAL_E2E_DB: "true",
    ZEQUEE_E2E_HARNESS: "playwright-local",
    ZEQUEE_DEPLOYMENT_STAGE: "local-e2e",
    ZEQUEE_REQUIRE_POSTGRES: "false",
    ZEQUEE_SEED_DEMO_USER: "false",
    ZEQUEE_USE_MOCK_CATALOG: "false",
    NEXT_PUBLIC_USE_MOCK_COMMERCE: "false",
    ZEQUEE_STORAGE_LIVE_TESTS: "false",
    ZEQUEE_PAYMENTS_APPROVED: "false",
    ZEQUEE_SANDBOX_MODE: "true",
    // The local harness still runs a production build; give it an ephemeral,
    // process-local pepper so rate-limit hashing follows production checks.
    JWT_SECRET: crypto.randomBytes(32).toString("hex"),
    POSTGRES_DIRECT_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
    POSTGRES_POOLER_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
    POSTGRES_ADMIN_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
    POSTGRES_WORKER_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
  });
  return env;
}

function requireEnvTemplate() {
  // The template is safe to inspect for variable names only. Never parse values.
  return globalThis.envTemplateText;
}

async function reserveLoopbackPort() {
  const socket = net.createServer();
  await new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.listen(0, "127.0.0.1", resolve);
  });
  const port = socket.address().port;
  await new Promise((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForServer(baseUrl) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < 45_000) {
    if (server.exitCode !== null) throw new Error("The isolated Next.js process exited before binding its loopback port.");
    try {
      const response = await fetch(baseUrl, { signal: AbortSignal.timeout(1500) });
      return response.status;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const reason = lastError?.cause?.code ?? lastError?.name ?? "unknown";
  throw new Error(`No HTTP response from the loopback server within 45 seconds (${reason}).`);
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const visibleImages = [...document.images].filter((img) => {
      const rect = img.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
    });
    await Promise.all(visibleImages.map((img) => img.decode().catch(() => undefined)));
  });
  await page.waitForTimeout(700);
}

async function saveScreenshot(page, route, filename, { fullPage = false, animations = "disabled", prepare } = {}) {
  try {
    const response = await page.goto(`${globalThis.baseUrl}${route}`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    if (!response || response.status() >= 400) {
      unavailable.push({ file: filename, status: response?.status() ?? "no-response" });
      return false;
    }
    await settle(page);
    if (prepare) {
      await prepare(page);
      await settle(page);
    }
    const bytes = await page.screenshot({ type: "png", fullPage, animations });
    const output = path.join(outDir, filename);
    await sharp(bytes).webp({ quality: 88, effort: 6 }).toFile(output);
    captured.push({ file: filename, route, bytes: (await fs.stat(output)).size });
    return true;
  } catch {
    unavailable.push({ file: filename, status: "capture-error" });
    return false;
  }
}

async function focusProductGrid(page) {
  await page.evaluate(async () => {
    const images = [...document.querySelectorAll("article img")].slice(0, 4);
    for (const image of images) image.loading = "eager";
    await Promise.all(images.map((image) => {
      if (image.complete) return image.decode().catch(() => undefined);
      return new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
        setTimeout(resolve, 3500);
      });
    }));
  });
  await page.waitForTimeout(300);
}

async function captureHeroFrames(page) {
  const stageRatios = [0.03, 0.19, 0.34, 0.495, 0.65, 0.8, 0.96];
  for (const [index, progress] of stageRatios.entries()) {
    if (index === 0) {
      if (!(await saveScreenshot(page, "/", "hero-stage-01.webp", { animations: "allow" }))) return;
      continue;
    }
    try {
      await page.evaluate((ratio) => {
        const hero = document.getElementById("cinematic-fashion-hero");
        if (!hero) throw new Error("Hero section unavailable");
        const top = hero.getBoundingClientRect().top + scrollY;
        const travel = Math.max(1, hero.offsetHeight - innerHeight);
        window.scrollTo({ top: Math.round(top + travel * ratio), behavior: "instant" });
      }, progress);
      await page.waitForTimeout(550);
      const filename = `hero-stage-${String(index + 1).padStart(2, "0")}.webp`;
      const bytes = await page.screenshot({ type: "png", animations: "allow" });
      const output = path.join(outDir, filename);
      await sharp(bytes).webp({ quality: 88, effort: 6 }).toFile(output);
      captured.push({ file: filename, route: `/#hero-${String(index + 1).padStart(2, "0")}`, bytes: (await fs.stat(output)).size });
    } catch {
      unavailable.push({ file: `hero-stage-${String(index + 1).padStart(2, "0")}.webp`, status: "capture-error" });
    }
  }
}

async function addSafeCheckoutValues(page) {
  const values = {
    email: "showcase@example.invalid",
    phone: "+1 555 0100",
    firstName: "Demo",
    lastName: "Shopper",
    address: "1 Sample Lane",
    city: "Sample City",
    postalCode: "00000",
  };
  for (const [id, value] of Object.entries(values)) {
    const field = page.locator(`#${id}`);
    if (await field.count()) await field.fill(value);
  }
}

async function makeCover() {
  const desktopPath = path.join(outDir, "storefront-desktop.webp");
  const mobilePath = path.join(outDir, "storefront-mobile.webp");
  if (!captured.some((item) => item.file === "storefront-desktop.webp") || !captured.some((item) => item.file === "storefront-mobile.webp")) {
    unavailable.push({ file: "zequee-cover.webp", status: "desktop-or-mobile-capture-missing" });
    return;
  }

  const desktop = await sharp(desktopPath).resize({ width: 1380, height: 860, fit: "inside" }).png().toBuffer();
  const mobile = await sharp(mobilePath).resize({ width: 265, height: 574, fit: "inside" }).png().toBuffer();
  const coverLabel = Buffer.from(
    '<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg"><text x="68" y="86" font-family="Georgia,serif" font-size="48" letter-spacing="3" fill="#171717">ZEQUEE</text><text x="70" y="124" font-family="Arial,sans-serif" font-size="15" letter-spacing="2.4" fill="#645e57">FASHION COMMERCE PLATFORM</text><path d="M70 145H1850" stroke="#cfc8be" stroke-width="1"/></svg>'
  );
  const phoneFrame = Buffer.from(
    '<svg width="297" height="626" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="295" height="624" rx="28" fill="#181818"/><rect x="9" y="9" width="279" height="608" rx="22" fill="#fff"/><rect x="112" y="15" width="73" height="14" rx="7" fill="#181818"/></svg>'
  );
  await sharp({ create: { width: 1920, height: 1080, channels: 3, background: "#f5f2ec" } })
    .composite([
      { input: coverLabel, left: 0, top: 0 },
      { input: desktop, left: 55, top: 170 },
      { input: phoneFrame, left: 1550, top: 305 },
      { input: mobile, left: 1566, top: 326 },
    ])
    .webp({ quality: 90, effort: 6 })
    .toFile(path.join(outDir, "zequee-cover.webp"));
  const output = path.join(outDir, "zequee-cover.webp");
  captured.push({ file: "zequee-cover.webp", route: "composed from current desktop and mobile captures", bytes: (await fs.stat(output)).size });
}

async function makeHeroGif(frameNames, delayCentiseconds = 8) {
  if (frameNames.length < 2) {
    unavailable.push({ file: "hero-animation.gif", status: "fewer-than-two-hero-frames" });
    return;
  }
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "zequee-readme-hero-"));
  try {
    for (const [index, name] of frameNames.entries()) {
      const source = path.isAbsolute(name) ? name : path.join(outDir, name);
      // Downsample the real browser frames modestly for GitHub-sized delivery.
      // 700px kept the hero copy readable while reducing the 28-frame GIF to <3 MB.
      await sharp(source).resize({ width: 700 }).png().toFile(path.join(tempDir, `${String(index + 1).padStart(2, "0")}.png`));
    }
    const output = path.join(outDir, "hero-animation.gif");
    const encoder = spawn("powershell.exe", [
      "-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", gifEncoder,
      "-FrameDirectory", tempDir, "-OutputPath", output, "-DelayCentiseconds", String(delayCentiseconds),
    ], { cwd: root, env: makeIsolatedDemoEnvironment(3000), windowsHide: true, stdio: "ignore" });
    const [code] = await once(encoder, "close");
    if (code !== 0) throw new Error("The local GIF encoder did not complete.");
    captured.push({ file: "hero-animation.gif", route: "actual scroll-driven hero frames", bytes: (await fs.stat(output)).size });
  } catch {
    unavailable.push({ file: "hero-animation.gif", status: "gif-encoding-unavailable" });
  } finally {
    const tempPath = path.resolve(tempDir);
    const tempRoot = path.resolve(os.tmpdir()) + path.sep;
    if (tempPath.startsWith(tempRoot) && path.basename(tempPath).startsWith("zequee-readme-hero-")) {
      await fs.rm(tempPath, { recursive: true, force: true });
    }
  }
}

async function main() {
  const mode = process.argv[2] ?? "all";
  globalThis.envTemplateText = await fs.readFile(path.join(root, ".env.example"), "utf8");
  await fs.mkdir(outDir, { recursive: true });
  const port = await reserveLoopbackPort();
  globalThis.baseUrl = `http://127.0.0.1:${port}`;
  const authDiagnosticMode = process.argv[2] === "auth-diagnostic";
  server = spawn(process.execPath, [nextCli, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: root,
    env: { ...makeIsolatedDemoEnvironment(port), NODE_ENV: "production" },
    stdio: authDiagnosticMode ? ["ignore", "pipe", "pipe"] : "ignore",
    windowsHide: true,
  });
  if (authDiagnosticMode) {
    for (const stream of [server.stdout, server.stderr]) {
      stream?.on("data", (chunk) => {
        if (diagnosticServerLog.length < 256_000) diagnosticServerLog += chunk.toString();
      });
    }
  }
  let spawnError;
  server.once("error", (error) => { spawnError = error; });
  const readyStatus = await waitForServer(globalThis.baseUrl).catch((error) => {
    if (spawnError) throw new Error("Could not launch the local Next.js process.");
    throw error;
  });
  if (readyStatus >= 500) unavailable.push({ file: "homepage-server", status: readyStatus });

  browser = await chromium.launch({ headless: true });
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await desktop.newPage();

  if (mode === "catalogue-only") {
    await saveScreenshot(page, "/shop", "catalogue.webp", { prepare: focusProductGrid });
    await desktop.close();
    console.log(JSON.stringify({ captured, unavailable }));
    return;
  }

  if (mode === "pdp-mobile-only") {
    const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const mobilePage = await mobileContext.newPage();
    const saved = await saveScreenshot(mobilePage, "/products/sculptural-silk-trench-coat", "product-details-mobile.webp");
    await mobileContext.close();
    if (saved) {
      const reportPath = path.join(outDir, "capture-report.json");
      const report = JSON.parse(await fs.readFile(reportPath, "utf8"));
      const item = report.captured.find((entry) => entry.file === "product-details-mobile.webp");
      if (item) item.bytes = (await fs.stat(path.join(outDir, "product-details-mobile.webp"))).size;
      report.mobileProductDetail = "recaptured from the rebuilt app after responsive label stacking fix";
      await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    }
    console.log(JSON.stringify({ captured, unavailable, correctedMobileProductDetail: saved }));
    return;
  }

  if (mode === "search-only") {
    await page.goto(`${globalThis.baseUrl}/shop`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await settle(page);
    const search = page.locator('input[aria-label="Filter catalogue by title, category, or fabric"]');
    await search.waitFor({ state: "attached", timeout: 10_000 });
    await search.fill("trench");
    await page.waitForTimeout(450);
    await focusProductGrid(page);
    await settle(page);
    const output = path.join(outDir, "search-and-filters.webp");
    await sharp(await page.screenshot({ type: "png", animations: "disabled" })).webp({ quality: 88, effort: 6 }).toFile(output);
    captured.push({ file: "search-and-filters.webp", route: "/shop?search=trench", bytes: (await fs.stat(output)).size });
    await desktop.close();
    console.log(JSON.stringify({ captured, unavailable }));
    return;
  }

  if (mode === "auth-diagnostic") {
    const response = await page.request.get(`${globalThis.baseUrl}/api/auth/session`);
    let payload = {};
    try { payload = await response.json(); } catch { /* status and content type are sufficient */ }
    const readiness = await page.request.get(`${globalThis.baseUrl}/api/health/ready`).catch(() => null);
    await page.goto(`${globalThis.baseUrl}/account`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const accountShowsSessionError = await page.getByText("Unable to verify session", { exact: true }).count() > 0;
    const signedOutStateVerified = response.status() === 200 && payload.authenticated === false && !accountShowsSessionError;
    let authenticationScreenshotCaptured = false;
    if (signedOutStateVerified) {
      const output = path.join(outDir, "customer-authentication.webp");
      await sharp(await page.screenshot({ type: "png", animations: "disabled" })).webp({ quality: 88, effort: 6 }).toFile(output);
      const reportPath = path.join(outDir, "capture-report.json");
      const report = JSON.parse(await fs.readFile(reportPath, "utf8"));
      const record = report.captured.find((item) => item.file === "customer-authentication.webp");
      if (record) record.bytes = (await fs.stat(output)).size;
      report.customerAuthentication = "recaptured from verified signed-out state; no session cookie or account login used";
      await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
      authenticationScreenshotCaptured = true;
    }
    const cookies = await page.context().cookies(globalThis.baseUrl);
    const safeFailure = diagnosticServerLog.split(/\r?\n/).map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    }).find((entry) => entry?.event === "api_request_failed" && entry?.route === "GET /api/auth/session");
    const rawError = typeof safeFailure?.errorMessage === "string" ? safeFailure.errorMessage : "";
    const errorType = rawError.match(/^(TypeError|ReferenceError|SyntaxError|RangeError|Error)\b/)?.[1] ?? null;
    const failureCategory = /JWT_SECRET/i.test(rawError) ? "missing-isolated-demo-secret" :
      /redis/i.test(rawError) ? "redis" :
      /certificate|tls|ssl/i.test(rawError) ? "tls" :
      /postgres|database|connection|ECONNREFUSED|timeout/i.test(rawError) ? "database" :
      /permission denied/i.test(rawError) ? "database-permission" :
      /relation .* does not exist|schema .* does not exist/i.test(rawError) ? "database-schema" :
      /not a function|cannot read properties|undefined/i.test(rawError) ? "application-runtime" :
      safeFailure ? "other-internal-dependency" : null;
    console.log(JSON.stringify({
      sessionStatus: response.status(),
      sessionCode: typeof payload.code === "string" ? payload.code : null,
      failureCategory,
      errorType,
      unauthenticatedResponse: payload.authenticated === false && payload.customer === null,
      readinessStatus: readiness?.status() ?? null,
      sessionCookiePresent: cookies.some((cookie) => cookie.name === "zequee_session" || cookie.name === "__Host-zequee_session"),
      accountShowsSessionError,
      authenticationScreenshotCaptured,
    }));
    await desktop.close();
    return;
  }

  if (mode === "hero-only") {
    const response = await page.goto(`${globalThis.baseUrl}/`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    if (!response || response.status() >= 400) throw new Error("The local homepage was unavailable for hero sampling.");
    await settle(page);
    const frameDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "zequee-readme-motion-"));
    const framePaths = [];
    try {
      const frameCount = 28;
      for (let index = 0; index < frameCount; index++) {
        const ratio = 0.03 + (0.96 - 0.03) * index / (frameCount - 1);
        await page.evaluate((progress) => {
          const hero = document.getElementById("cinematic-fashion-hero");
          if (!hero) throw new Error("Hero section unavailable");
          const top = hero.getBoundingClientRect().top + scrollY;
          const travel = Math.max(1, hero.offsetHeight - innerHeight);
          window.scrollTo({ top: Math.round(top + travel * progress), behavior: "instant" });
        }, ratio);
        await page.waitForTimeout(120);
        const framePath = path.join(frameDirectory, `${String(index + 1).padStart(2, "0")}.png`);
        await sharp(await page.screenshot({ type: "png", animations: "allow" })).png().toFile(framePath);
        framePaths.push(framePath);
      }
      await makeHeroGif(framePaths, 10);
    } finally {
      const tempPath = path.resolve(frameDirectory);
      const tempRoot = path.resolve(os.tmpdir()) + path.sep;
      if (tempPath.startsWith(tempRoot) && path.basename(tempPath).startsWith("zequee-readme-motion-")) {
        await fs.rm(tempPath, { recursive: true, force: true });
      }
    }
    const reportPath = path.join(outDir, "capture-report.json");
    const report = JSON.parse(await fs.readFile(reportPath, "utf8"));
    report.heroAnimation = { frames: framePaths.length, intervalMilliseconds: 100, resolution: "700x438 per frame", capture: "discrete real browser screenshots sampled across scroll positions; not a continuous recording" };
    const animationRecord = report.captured.find((item) => item.file === "hero-animation.gif");
    if (animationRecord) animationRecord.bytes = (await fs.stat(path.join(outDir, "hero-animation.gif"))).size;
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    await desktop.close();
    console.log(JSON.stringify({ heroAnimation: report.heroAnimation, bytes: (await fs.stat(path.join(outDir, "hero-animation.gif"))).size }));
    return;
  }

  if (await saveScreenshot(page, "/", "storefront-desktop.webp")) {
    await captureHeroFrames(page);
  }
  const shopCaptured = await saveScreenshot(page, "/shop", "catalogue.webp", { prepare: focusProductGrid });
  let productHref = null;
  if (shopCaptured) {
    productHref = await page.locator('a[href^="/products/"]').first().getAttribute("href").catch(() => null);
    const search = page.getByRole("textbox", { name: "Filter catalogue by title, category, or fabric" });
    if (await search.count()) {
      await search.fill("trench");
      await page.waitForTimeout(450);
      await focusProductGrid(page);
      await settle(page);
      const output = path.join(outDir, "search-and-filters.webp");
      await sharp(await page.screenshot({ type: "png", animations: "disabled" })).webp({ quality: 88, effort: 6 }).toFile(output);
      captured.push({ file: "search-and-filters.webp", route: "/shop?search=trench", bytes: (await fs.stat(output)).size });
    } else unavailable.push({ file: "search-and-filters.webp", status: "search-control-not-found" });
  }

  let wishlistAdded = false;
  let bagAdded = false;
  if (productHref && await saveScreenshot(page, productHref, "product-details.webp")) {
    const addWishlist = page.getByRole("button", { name: "Add to wishlist" }).first();
    if (await addWishlist.count()) {
      await addWishlist.click();
      wishlistAdded = true;
    }
    const addToBag = page.getByRole("button", { name: /ADD TO SHOPPING BAG/i });
    if (await addToBag.count() && await addToBag.isEnabled()) {
      await addToBag.click();
      bagAdded = true;
    }
  } else unavailable.push({ file: "product-details.webp", status: "catalogue-or-product-route-unavailable" });

  if (wishlistAdded) await saveScreenshot(page, "/wishlist", "wishlist.webp");
  else unavailable.push({ file: "wishlist.webp", status: "no-product-could-be-added" });
  if (bagAdded) {
    await saveScreenshot(page, "/bag", "shopping-cart.webp");
    const checkout = await page.goto(`${globalThis.baseUrl}/checkout`, { waitUntil: "domcontentloaded", timeout: 30_000 }).catch(() => null);
    if (checkout && checkout.status() < 400) {
      await settle(page);
      await addSafeCheckoutValues(page);
      await settle(page);
      const output = path.join(outDir, "checkout.webp");
      await sharp(await page.screenshot({ type: "png", animations: "disabled" })).webp({ quality: 88, effort: 6 }).toFile(output);
      captured.push({ file: "checkout.webp", route: "/checkout", bytes: (await fs.stat(output)).size });
    } else unavailable.push({ file: "checkout.webp", status: checkout?.status() ?? "no-response" });
  } else unavailable.push({ file: "shopping-cart.webp", status: "no-product-could-be-added" });
  await saveScreenshot(page, "/account", "customer-authentication.webp");
  await desktop.close();

  const mobile = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mobilePage = await mobile.newPage();
  const mobileHome = await saveScreenshot(mobilePage, "/", "storefront-mobile.webp");
  if (mobileHome) {
    const menu = mobilePage.getByRole("button", { name: "Open menu" });
    if (await menu.count()) {
      await menu.click();
      const output = path.join(outDir, "mobile-navigation.webp");
      await sharp(await mobilePage.screenshot({ type: "png", animations: "disabled" })).webp({ quality: 88, effort: 6 }).toFile(output);
      captured.push({ file: "mobile-navigation.webp", route: "/#mobile-navigation", bytes: (await fs.stat(output)).size });
    }
  }
  await saveScreenshot(mobilePage, "/shop", "catalogue-mobile.webp", { prepare: focusProductGrid });
  if (productHref && await saveScreenshot(mobilePage, productHref, "product-details-mobile.webp")) {
    const addToBag = mobilePage.getByRole("button", { name: /ADD TO SHOPPING BAG/i });
    if (await addToBag.count() && await addToBag.isEnabled()) {
      await addToBag.click();
      await saveScreenshot(mobilePage, "/bag", "shopping-cart-mobile.webp");
    } else unavailable.push({ file: "shopping-cart-mobile.webp", status: "add-to-bag-control-unavailable" });
  } else unavailable.push({ file: "product-details-mobile.webp", status: "product-route-unavailable" });
  await mobile.close();

  const heroFrames = captured.filter((item) => /^hero-stage-\d+\.webp$/.test(item.file)).map((item) => item.file);
  await makeHeroGif(heroFrames);
  await makeCover();
  const report = {
    viewport: { desktop: "1440x900@2", mobile: "390x844@2" },
    data: "isolated local PGlite; synthetic catalogue; no live integrations",
    administrativeInterface: "not captured because no authenticated admin demonstration identity is available",
    captured,
    unavailable,
  };
  await fs.writeFile(path.join(outDir, "capture-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ captured, unavailable }));
}

try {
  await main();
} finally {
  await browser?.close().catch(() => {});
  if (server && server.exitCode === null) {
    server.kill();
    await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2500))]);
  }
}
