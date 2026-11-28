import { chromium } from "playwright";

async function run() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

  const metrics = await page.evaluate(() => {
    const ann = document.querySelector("aside[aria-label='Announcement Bar']") || document.querySelector("aside");
    const header = document.querySelector("header");
    const hero = document.querySelector("#cinematic-fashion-hero");
    const sticky = hero?.querySelector(".sticky");
    const telemetry = document.querySelector("#cinematic-fashion-hero .relative.z-40");

    const annBox = ann ? ann.getBoundingClientRect() : null;
    const headerBox = header ? header.getBoundingClientRect() : null;
    const heroBox = hero ? hero.getBoundingClientRect() : null;
    const stickyBox = sticky ? sticky.getBoundingClientRect() : null;
    const telemetryBox = telemetry ? telemetry.getBoundingClientRect() : null;

    return {
      windowH: window.innerHeight,
      annHeight: annBox?.height,
      headerHeight: headerBox?.height,
      stickyHeight: stickyBox?.height,
      telemetryHeight: telemetryBox?.height,
      heroTop: heroBox?.top,
      stickyTop: stickyBox?.top,
    };
  });

  console.log("PAGE METRICS:", metrics);
  await browser.close();
}

run();
