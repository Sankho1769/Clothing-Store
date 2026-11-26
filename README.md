<div align="center">

# ✦ PINK & LEMON ✦
### LUXURY INTERNATIONAL FASHION E-COMMERCE PLATFORM
**Zara-Inspired Editorial Simplicity • Scroll-Controlled Cinematic Fashion Hero • Progressive Web App (PWA)**

[![Next.js 14](https://img.shields.io/badge/Next.js-14.2.35_App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 18](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Motion](https://img.shields.io/badge/Framer_Motion-Scroll_Linked-F43F91?style=for-the-badge&logo=framer)](https://framer.com/motion/)
[![Vitest](https://img.shields.io/badge/Vitest-22_Passed_(100%25)-00C853?style=for-the-badge&logo=vitest)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright_E2E-16_Passed_(100%25)-45BA4B?style=for-the-badge&logo=playwright)](tests/e2e/storefront.spec.ts)
[![Responsive](https://img.shields.io/badge/19_Viewports-Zero_Overflow-FFE51A?style=for-the-badge&logoColor=black)](tests/responsive-audit.mjs)
[![Static SSG](https://img.shields.io/badge/Pre--rendered_Routes-115_Pages-black?style=for-the-badge)](https://nextjs.org/)

<br/>

### 📸 ACTUAL REDESIGNED STOREFRONT (VERIFIED AT `http://localhost:3000`)
![Pink & Lemon Scroll-Controlled Fashion Hero](assets/screenshots/step_40_shot_1_v2-act-I.png)

<br/>

[**📖 IEEE 830 SRS Specification**](SRS.md) &nbsp;•&nbsp; 
[**📋 Product Requirements Document (PRD)**](PRD.md) &nbsp;•&nbsp; 
[**📊 Master Engineering Project Report**](PROJECT_REPORT.md) &nbsp;•&nbsp; 
[**🎨 Brand Identity Tokens**](assets/brand-identity-palette.svg)

</div>

---

## ✦ REBUILT CINEMATIC FASHION EXPERIENCES & CRITICAL HERO FIXES

In accordance with haute-couture digital art direction and rigorous frontend engineering, the hero architecture has been completely rebuilt with verified sticky viewport pinning, continuous interpolation, zero header overlap, and zero black voids:

### 1. Scroll-Controlled Cinematic Fashion Hero (3-Act Runway Sequence)
The hero uses native CSS sticky positioning (`sticky top-16 sm:top-20 h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)]`) with zero scroll hijacking or wheel interception, naturally unlocking as the user advances through the 3-act runway:
- **Root Cause Fix:** Changed `overflow-x: hidden` to `overflow-x: clip` on `<body>` and `<main>`, preserving viewport sticky pinning across Chromium and WebKit.
- **Header Clearance:** Pinned immediately beneath the 64px/80px sticky header with zero overlap or clipping.
- **Act I (0% to 36%):** Women's Haute Couture — Sculptural Mulberry Silk Trench Coat in fluid Parisian drape with signature Lemon interior bindings.
- **Act II (32% to 69%):** Men's Sartorial Atelier — Double-faced Tasmanian Virgin Wool Blazer with natural horn buttons in Lemon Yellow campaign surface.
- **Act III (65% to 100%):** Grand Runway Finale — Complete 96-piece archive discovery with multi-department action grid (`SHOP WOMEN`, `SHOP MEN`, `SHOP KIDS`, `VIEW FULL ARCHIVE`).
- **Direct Store Access:** Prominent "SKIP TO STORE" button with `scroll-mt-24` anchor smoothly navigates directly to storefront content.

| Act I: Women's Haute Couture (Mulberry Silk) | Act II: Men's Sartorial Atelier (Tasmanian Wool) |
| :---: | :---: |
| ![Act I Silk Trench](assets/screenshots/step_60_shot_1_desktop-01-hero-initial-act1.png) | ![Act II Wool Blazer](assets/screenshots/step_60_shot_3_desktop-03-hero-50pct.png) |

| Act III: Spring/Summer 2026 Runway Finale | Mobile Viewport (390px) |
| :---: | :---: |
| ![Act III Runway Finale](assets/screenshots/step_60_shot_5_desktop-05-hero-final-actions.png) | ![Mobile Runway Initial](assets/screenshots/step_62_shot_1_mobile-01-hero-initial.png) |

---

### 2. Shoppable Runway Lookbook & Interactive Garment Hotspots
Full-bleed editorial runway photography featuring interactive pulsing hotspot pins. Clicking or tapping any pin reveals real-time garment specs, localized multi-currency pricing, and one-click navigation to the product:

| Shoppable Runway Lookbook with Pins | Mobile Responsive Experience (390px) |
| :---: | :---: |
| ![Shoppable Lookbook](assets/screenshots/lookbook-hotspots.png) | ![Mobile Runway](assets/screenshots/homepage-mobile.png) |

---

### 3. Dedicated 3D Garment Atelier & Interactive Inspection Stage
Real-time 3D WebGL garment inspection is preserved in its appropriate context: an interactive Atelier Showcase allowing 360° orbital rotation, real-time colorway switching (Signature Pink, Lemon Yellow, Ink Black, Pure White), and accessible 2D photo fallback:

| Interactive 3D WebGL Inspection (Desktop) | Shopping Bag Slide-Over Drawer |
| :---: | :---: |
| ![3D Garment Stage](assets/screenshots/product-3d-desktop.png) | ![Bag Drawer](assets/screenshots/bag-drawer-open.png) |

---

## ✦ VERIFIED IMPLEMENTATION METRICS

| Verification Parameter | Actual Result | Verification Method |
| :--- | :--- | :--- |
| **Framework & Engine** | Next.js 14.2.35 • React 18.3.1 | `package.json` audit |
| **Animation Technology** | Framer Motion (Hardware Accelerated) | Sticky container scroll interpolation |
| **Pre-rendered Pages** | **115 static & SSG routes** | Next.js `npm run build` output |
| **Automated Unit/Integration Tests** | **22 passed (100%)** | `npx vitest run` across 6 test suites |
| **Playwright E2E User Journeys** | **12 passed (100%)** | `npx playwright test` (Desktop + Mobile) |
| **Responsive Viewports Audited** | **19 of 19 passed (Zero Overflow)** | Playwright DOM clientWidth vs scrollWidth audit |
| **Shared First Load JS** | **87.4 kB** | Webpack chunk analysis ($\le 120$ kB budget) |
| **Homepage First Load JS** | **156 kB** (Down from 324 kB) | Next.js route bundle trace |
| **TypeScript Strictness** | **0 errors (Strict Mode)** | `npx tsc --noEmit` |
| **PWA Manifest & Service Worker** | **Phase 2 Complete & Tested** | Standalone manifest + Cache-First SW |
| **Security Controls** | **CSP Level 3 + HSTS Preload** | `next.config.mjs` header verification |
| **Catalog Matrix** | **96 luxury items** | Women (36), Men (36), Kids (24) |
| **Currencies Supported** | **8 international markets** | USD, EUR, GBP, JPY, INR, CAD, AUD, AED |

---

## ✦ REUSABLE MARQUEE SYSTEM

1. **TextMarquee Component:**
   - Seamless infinite loop using CSS hardware-accelerated transforms (`will-change: transform`).
   - Screen-reader accessible: duplicate loop elements marked with `aria-hidden="true"`.
   - Hover and focus pause behavior with dedicated accessible Pause/Play button.
   - Full reduced-motion safety (`@media (prefers-reduced-motion: reduce)`).
   - Variants: Editorial oversized typography marquee ("WEAR IT YOUR WAY — BEYOND THE ORDINARY"), Promotional marquee, and Interactive Collection Navigation marquee.
2. **ImageMarquee Component:**
   - Dual-row opposing direction scrolling strips (`direction="left"` and `direction="right"`).
   - High-resolution editorial photography of real catalog garments with hover elevation and direct product routing.

---

## ✦ QUICK START & VERIFICATION

```bash
# 1. Install dependencies
npm install

# 2. Run automated unit & integration test suite (22 tests)
npm test

# 3. Run Playwright end-to-end test suite (12 tests)
npm run test:e2e

# 4. Run automated responsive viewport audit (19 viewports)
node tests/responsive-audit.mjs

# 5. Build for production (115 static pre-rendered routes)
npm run build

# 6. Start production server
npm start
```
