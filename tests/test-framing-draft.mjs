import { chromium } from "playwright";

async function testFraming() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  // Test layout with the proposed safe container
  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <head>
        <script src="https://cdn.tailwindcss.com"></script>
      </head>
      <body class="bg-black m-0 p-0 overflow-hidden h-screen w-screen">
        <!-- Mock Header 81px -->
        <header class="fixed top-0 inset-x-0 h-20 bg-white z-40 border-b border-neutral-200 flex items-center px-8">
          <span class="font-bold">PINK &amp; LEMON HEADER</span>
        </header>

        <!-- Safe Stage Container -->
        <div class="fixed inset-0 h-screen w-full">
          <!-- Model Safe Zone -->
          <div class="absolute inset-x-0 top-20 sm:top-24 bottom-14 sm:bottom-16 flex items-end justify-center pointer-events-none z-20">
            <div id="model-container" class="relative flex flex-col items-center justify-end h-full select-none" style="transform: translateX(-26vw)">
              <!-- Floor Shadow -->
              <div class="absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] max-w-[340px] h-6 bg-black/60 blur-md rounded-[100%] pointer-events-none z-0"></div>
              
              <img id="test-img" src="http://localhost:3000/campaigns/campaign-06-winterwear.webp" 
                   class="relative z-10 max-h-[92%] w-auto object-contain object-bottom drop-shadow-[0_25px_40px_rgba(0,0,0,0.7)]" />
            </div>
          </div>

          <!-- Mock Telemetry Bar 55px -->
          <div class="fixed bottom-0 inset-x-0 h-14 bg-neutral-900 border-t border-neutral-700 z-40 flex items-center px-8 text-white text-xs">
            <span>TELEMETRY BAR</span>
          </div>
        </div>
      </body>
    </html>
  `);

  await page.waitForTimeout(500);

  const data = await page.evaluate(() => {
    const header = document.querySelector("header").getBoundingClientRect();
    const img = document.querySelector("#test-img").getBoundingClientRect();
    const telemetry = document.querySelector(".fixed.bottom-0").getBoundingClientRect();
    return {
      headerBottom: header.bottom,
      imgTop: img.top,
      imgBottom: img.bottom,
      imgHeight: img.height,
      telemetryTop: telemetry.top,
      headroom: img.top - header.bottom,
      bottomClearance: telemetry.top - img.bottom,
    };
  });

  console.log("DRAFT FRAMING TEST (1440x900):", data);
  await browser.close();
}

testFraming().catch(console.error);
