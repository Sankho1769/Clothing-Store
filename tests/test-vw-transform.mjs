import { chromium } from "playwright";

async function testVw() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <head>
        <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
        <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
        <script src="https://unpkg.com/framer-motion@11.11.9/dist/framer-motion.js"></script>
      </head>
      <body>
        <div id="root"></div>
        <script>
          const { motion, useMotionValue, useTransform } = Motion;
          function App() {
            const mv = useMotionValue(0);
            const x = useTransform(mv, [0, 1], ["-26vw", "26vw"]);
            return React.createElement(motion.div, {
              id: "box",
              style: { x },
              children: "Test"
            });
          }
          ReactDOM.render(React.createElement(App), document.getElementById("root"));
        </script>
      </body>
    </html>
  `);

  await page.waitForTimeout(500);
  const transform = await page.$eval("#box", (el) => window.getComputedStyle(el).transform);
  console.log("Framer Motion 'vw' transform output:", transform);
  await browser.close();
}

testVw().catch(console.error);
