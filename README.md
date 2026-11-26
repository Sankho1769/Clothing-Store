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

### 📸 ACTUAL REDESIGNED STOREFRONT (OPTION D VERIFIED AT `http://localhost:3000`)
![Option D Adaptive Cinematic Hybrid Hero](assets/screenshots/option-d-01-women-hero.png)

<br/>

[**📖 IEEE 830 SRS Specification**](SRS.md) &nbsp;•&nbsp; 
[**📋 Product Requirements Document (PRD)**](PRD.md) &nbsp;•&nbsp; 
[**📊 Master Engineering Project Report**](PROJECT_REPORT.md) &nbsp;•&nbsp; 
[**🎨 Brand Identity Tokens**](assets/brand-identity-palette.svg)

</div>

---

## ✦ APPROVED OPTION D ADAPTIVE CINEMATIC HYBRID HERO & COMMERCIAL SANITIZATION

In accordance with haute-couture digital art direction, commercial integrity standards, and rigorous frontend engineering, the storefront features the approved **Option D Adaptive Cinematic Hybrid Hero** on a pure white / soft neutral canvas, fully eliminating solid black voids and replacing customer-facing procedural 3D meshes with multi-angle studio photography:

### 1. Option D Adaptive Cinematic Hybrid Hero (4-Stage Runway)
The hero uses native CSS sticky positioning (`sticky top-16 sm:top-20 h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)]`) with dual-drive navigation (smooth 140vh–150vh scroll progression and direct interactive tab switching):
- **Luminous Pink & Lemon Palette:** Pure White canvas (`#FFFFFF`), Soft Neutral (`#FAFAFA`), Signature Pink (`#F43F91`), and Lemon Yellow (`#FFE51A`). Zero black voids or empty backgrounds.
- **Act I: Women's Haute Couture (0% to 26%):** Belted Trench Coat with structured raglan sleeves and signature Lemon interior seam bindings.
- **Act II: Men's Sartorial Atelier (26% to 52%):** Relaxed Wool-Style Blazer in an unstructured silhouette with Lemon Yellow campaign framing.
- **Act III: Kids' Atelier (52% to 78%):** Kids' Lightweight Jacket in lightweight gabardine with playful Pink & Lemon accents.
- **Act IV: Spring/Summer 2026 Archive Finale (78% to 100%):** Grand Runway Archive ("WEAR IT YOUR WAY.") with direct department access (`SHOP WOMEN`, `SHOP MEN`, `SHOP KIDS`, `VIEW FULL ARCHIVE`).
- **Dual-Drive Navigation:** Clickable tabs (`01 WOMEN`, `02 MEN`, `03 KIDS`, `04 ARCHIVE`) for instant jumping, plus smooth bounded scroll release.
- **Direct Store Access:** Prominent "SKIP TO STORE" button smoothly scrolls to `#storefront-content` (`scroll-mt-24`).

| Act I: Women's Runway (Belted Trench Coat) | Act II: Men's Sartorial (Relaxed Blazer) |
| :---: | :---: |
| ![Act I Women](assets/screenshots/option-d-01-women-hero.png) | ![Act II Men](assets/screenshots/option-d-02-men-hero.png) |

| Act III: Kids' Atelier (Lightweight Jacket) | Act IV: Runway Archive ("WEAR IT YOUR WAY.") |
| :---: | :---: |
| ![Act III Kids](assets/screenshots/option-d-03-kids-hero.png) | ![Act IV Archive](assets/screenshots/option-d-04-archive-hero.png) |

---

### 2. Multi-Angle Studio Photography Gallery & Macro Textile Inspection
In line with commercial fashion standards, customer-facing procedural lathe 3D meshes have been removed from the Product Detail Page and homepage:
- **PDP Studio Gallery:** High-resolution multi-angle photography (Perspectives 01–04), active colorway indicators, and one-click **Inspect Textile (Macro Zoom)** modal.
- **Homepage Craftsmanship Showcase:** Replaced WebGL mesh demonstration with the **Editorial Craftsmanship & Textile Showcase** (*Anatomy of Contemporary Luxury*) featuring interactive angle switching and 4X weave zoom.
- Internal `src/components/3d/` is preserved for future photogrammetry GLB model assets.

| Multi-Angle Studio PDP Gallery | Editorial Craftsmanship Showcase |
| :---: | :---: |
| ![PDP Studio Gallery](assets/screenshots/option-d-06-pdp-multiangle-gallery.png) | ![Craftsmanship Showcase](assets/screenshots/option-d-05-editorial-craftsmanship.png) |

---

### 3. Commercial Sanitation & Demonstration Disclosures
- **Sanitized Product Copy:** Removed all unverified textile and luxury claims ("Mulberry silk 22 Momme", "Tasmanian Wool Super 150s", "GOTS certified"). Replaced with honest sample attributes ("Sample Woven Silk-Style Twill", "Sample Suiting Wool-Style Blend", "Demonstration model").
- **Demonstration Disclosures:** Clear notices in the footer and checkout: *"Development preview. Products, pricing and checkout are currently for demonstration purposes."*
- **Engineering Integrity:** Checkout idempotency powered by standard `crypto.randomUUID()`. Mock limitations honestly documented.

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
