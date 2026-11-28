import { chromium } from "playwright";

async function measureImageBounds() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const files = [
    { id: "partywear", file: "campaign-01-partywear.webp" },
    { id: "mens-formal", file: "campaign-02-formalwear.webp" },
    { id: "activewear", file: "campaign-03-activewear.webp" },
    { id: "streetwear", file: "campaign-04-streetwear.webp" },
    { id: "womens-formal", file: "campaign-05-womens-formal.webp" },
    { id: "winterwear", file: "campaign-06-winterwear.webp" },
    { id: "kids", file: "campaign-07-kids.webp" },
  ];

  for (const item of files) {
    const url = `http://localhost:3000/campaigns/${item.file}`;
    await page.goto(url);

    const bounds = await page.evaluate(async () => {
      const img = document.querySelector("img");
      if (!img) return null;

      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

      let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const alpha = data[(y * canvas.width + x) * 4 + 3];
          if (alpha > 15) { // non-transparent
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      return {
        width: canvas.width,
        height: canvas.height,
        minX,
        minY,
        maxX,
        maxY,
        subjectWidth: maxX - minX,
        subjectHeight: maxY - minY,
        topPaddingPct: (minY / canvas.height) * 100,
        bottomPaddingPct: ((canvas.height - maxY) / canvas.height) * 100,
      };
    });

    console.log(`Image ${item.id} (${item.file}):`, bounds);
  }

  await browser.close();
}

measureImageBounds().catch(console.error);
