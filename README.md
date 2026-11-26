<div align="center">

# ✦ PINK & LEMON ✦
### LUXURY INTERNATIONAL FASHION E-COMMERCE PLATFORM
**Zara-Inspired Editorial Simplicity • Dedicated Shopping Store (`/shop`) • Scroll-Controlled Cinematic Fashion Hero • Progressive Web App (PWA)**

[![Next.js 14](https://img.shields.io/badge/Next.js-14.2.35_App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 18](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Motion](https://img.shields.io/badge/Framer_Motion-Scroll_Linked-F43F91?style=for-the-badge&logo=framer)](https://framer.com/motion/)
[![Vitest](https://img.shields.io/badge/Vitest-22_Passed_(100%25)-00C853?style=for-the-badge&logo=vitest)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright_E2E-18_Passed_(100%25)-45BA4B?style=for-the-badge&logo=playwright)](tests/e2e/storefront.spec.ts)
[![Responsive](https://img.shields.io/badge/19_Viewports-Zero_Overflow-FFE51A?style=for-the-badge&logoColor=black)](tests/responsive-audit.mjs)
[![Static SSG](https://img.shields.io/badge/Pre--rendered_Routes-116_Pages-black?style=for-the-badge)](https://nextjs.org/)

<br/>

### 📸 ACTUAL DEDICATED SHOPPING STORE (`/shop` VERIFIED AT `http://localhost:3000/shop`)
![Dedicated Shopping Store Desktop](assets/screenshots/shop-01-desktop.png)

<br/>

[**📖 IEEE 830 SRS Specification**](SRS.md) &nbsp;•&nbsp; 
[**📋 Product Requirements Document (PRD)**](PRD.md) &nbsp;•&nbsp; 
[**📊 Master Engineering Project Report**](PROJECT_REPORT.md) &nbsp;•&nbsp; 
[**🎨 Brand Identity Tokens**](assets/brand-identity-palette.svg)

</div>

---

## ✦ 1. DEDICATED SHOPPING STORE (`/shop`) & COMMERCIAL COMMERCE CORRECTIONS

To fulfill commercial international fashion e-commerce standards, the platform provides a complete, commerce-focused shopping destination at `/shop`, complementing the editorial storytelling with immediate buying discovery:

### Key Shopping Capabilities at `/shop`
1. **Live URL-Synchronized Filtering:** Filter simultaneously across Department (All, Women, Men, Kids), Garment Category (Outerwear, Tailoring, Dresses, Shirts, Trousers, Knitwear, Accessories), Size (XS–XL), Colourway, and Price Range with URL state synchronization (`window.history.replaceState`).
2. **Instant Quick View Modal (`QuickViewModal.tsx`):** Customers can inspect full garment details, browse high-res product galleries, select size and colorway, and add directly to the shopping bag without navigating away from the grid.
3. **Responsive Grid Density Switcher:** Seamless toggle between Standard 4-Column view and Compact 2-Column view with layout density persistence.
4. **Slide-Over Filter Drawer:** Touch-optimized, accessible drawer featuring filter summary badges, active filter chips with one-click removal, and "Reset All Filters" action.
5. **Dynamic Sorting & Pagination:** Sort dynamically by Featured, Newest Arrivals, Price (Ascending/Descending), and Alphabetical, with smooth load-more batching (16 pieces per batch).
6. **Canonical Catalog Redirection:** The legacy `/catalog` route performs an instant Next.js server-side redirect (`redirect("/shop")`), ensuring all traffic converges on the canonical shopping store.
7. **Recently Viewed Carousel:** Tracks viewed pieces locally in browser storage and renders a continuation shopping strip at the base of the page.

| Dedicated Storefront (`/shop`) | Slide-Over Filter Drawer |
| :---: | :---: |
| ![Shop Desktop](assets/screenshots/shop-01-desktop.png) | ![Filter Drawer](assets/screenshots/shop-02-filter-drawer.png) |

| Instant Quick View Modal | Mobile Shopping Experience (`/shop`) |
| :---: | :---: |
| ![Quick View Modal](assets/screenshots/shop-03-quickview-modal.png) | ![Shop Mobile](assets/screenshots/shop-04-mobile.png) |

---

## ✦ 2. GLOBAL NAVIGATION REDESIGN

The global navigation header (`src/components/header/Navbar.tsx`) has been redesigned to prioritize immediate commercial access:
- **Prominent SHOP Portal:** Distinctive high-visibility `SHOP` button rendered with lemon accent framing alongside `HOME`, `WOMEN`, `MEN`, `KIDS`, `COLLECTIONS`, and `LOOKBOOK`.
- **Desktop Mega Menu:** Hovering `SHOP` reveals an accessible multi-column mega menu providing direct links to New Arrivals, Bestsellers, Capsule Collections, and Women, Men, and Kids departmental categories.
- **Search Command Menu (`⌘K`):** Instant search trigger with fuzzy matching across 96 pieces.
- **Utility Actions:** Direct access to Customer Account (`/account`), Wishlist with dynamic counter, Currency/Region Selector (8 international markets), and Slide-Over Shopping Bag with badge count.
- **Mobile Navigation Drawer:** Clean slide-over navigation with accessible touch targets, category portals, customer support links, and market switcher.

---

## ✦ 3. CRITICAL PRODUCT IMAGE & COPY SANITIZATION

1. **Elimination of Unrelated Human Portraits:**
   - Permanently removed the casual person in the yellow tracksuit (`photo-1515886657613-9f3515b0c78f`) and the black-hat portrait (`photo-1539571696357-5a69c17a67c6`) from all garment cards, heroes, and storytelling sections.
   - Replaced with authentic outerwear studio photography (`photo-1544441893-675973e31985`, `photo-1578932750294-f5075e85f44a`), ensuring every product card visually matches its title and category.
2. **Fixed Continuous Image Marquee (`ImageMarquee.tsx`):**
   - Corrected inverted `animationPlayState` (`isRunning ? "running" : "paused"` synchronized across both primary and cloned tracks).
   - Enforced fixed track height (`h-[320px] sm:h-[390px]`), `flex-nowrap`, and seamless gap padding (`pr-4 sm:pr-6`), completely eliminating isolated image blocks and white gaps.
3. **Commercial Sanitation & Demonstration Disclosures:**
   - Stripped all unverified luxury certifications and geographic claims ("Biella Italy", "22 Momme", "Super 150s", "Tasmanian wool", "GOTS certified", "horn buttons").
   - Replaced with honest sample attributes ("Sample Woven Silk-Style Twill", "Sample Suiting Wool-Style Blend", "Demonstration model").
   - Clear development disclosures in header, checkout, and footer confirming the demonstration status of the commercial prototype.

| Continuous Dual-Row Image Marquee | Act I: Women's Runway Hero |
| :---: | :---: |
| ![Homepage Image Marquee](assets/screenshots/homepage-image-marquee.png) | ![Act I Women](assets/screenshots/option-d-01-women-hero.png) |

---

## ✦ 4. OPTION D ADAPTIVE CINEMATIC HYBRID HERO

The homepage features the approved **Option D Adaptive Cinematic Hybrid Hero** on a pure white / soft neutral canvas, completely free of solid black voids:
- **Sticky Viewport Stage:** Pinned at `top-16 sm:top-20` (`h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)]`) with zero scroll hijacking.
- **Dual-Drive Navigation:** Dual-control system supporting smooth 140vh scroll progression and direct tab jumping (`01 WOMEN`, `02 MEN`, `03 KIDS`, `04 ARCHIVE`).
- **Direct Store Access:** Prominent "SKIP TO STORE" button smoothly scrolls to `#storefront-content`.
- **Act I: Women's Haute Couture (0%–26%):** Belted Trench Coat in sample woven twill with structured raglan sleeves.
- **Act II: Men's Sartorial Atelier (26%–52%):** Relaxed Wool-Style Blazer in an unstructured silhouette with Lemon framing.
- **Act III: Kids' Atelier (52%–78%):** Kids' Lightweight Jacket in lightweight cotton gabardine.
- **Act IV: SS26 Archive Finale (78%–100%):** Grand Runway Archive ("WEAR IT YOUR WAY.") with direct portals to Women, Men, Kids, and the Complete Shop.

| Act II: Men's Sartorial Atelier | Act III: Kids' Atelier |
| :---: | :---: |
| ![Act II Men](assets/screenshots/option-d-02-men-hero.png) | ![Act III Kids](assets/screenshots/option-d-03-kids-hero.png) |

---

## ✦ 5. VERIFIED IMPLEMENTATION METRICS

| Verification Parameter | Actual Verified Result | Verification Method |
| :--- | :--- | :--- |
| **Framework & Engine** | Next.js 14.2.35 • React 18.3.1 | `package.json` manifest audit |
| **Animation Technology** | Framer Motion (Hardware Accelerated) | Sticky container scroll interpolation |
| **Pre-rendered Pages** | **116 static & SSG routes** | Next.js `npm run build` output |
| **Automated Unit Tests** | **22 passed (100%)** | `npx vitest run` across 6 test suites |
| **Playwright E2E User Journeys** | **18 passed (100%)** | `npx playwright test` (Desktop + Mobile) |
| **Responsive Viewports Audited** | **19 of 19 passed (Zero Overflow)** | Automated clientWidth vs scrollWidth audit (320px–3840px) |
| **Shared First Load JS** | **87.3 kB** | Webpack chunk analysis ($\le 120$ kB budget) |
| **Homepage First Load JS** | **157 kB** | Next.js route bundle trace |
| **TypeScript Strictness** | **0 errors (Strict Mode)** | `npx tsc --noEmit` |
| **PWA Manifest & Service Worker** | **Phase 2 Complete & Tested** | Standalone manifest + Cache-First SW |
| **Security Controls** | **CSP Level 3 + HSTS Preload** | `next.config.mjs` header verification |
| **Catalog Matrix** | **96 luxury items** | Women (36), Men (36), Kids (24) |
| **Currencies Supported** | **8 international markets** | USD, EUR, GBP, JPY, INR, CAD, AUD, AED |

---

## ✦ 6. QUICK START & VERIFICATION

```bash
# 1. Install dependencies
npm install

# 2. Run automated unit & integration test suite (22 tests)
npm test

# 3. Run Playwright end-to-end test suite (18 tests)
npm run test:e2e

# 4. Run automated responsive viewport audit (19 viewports)
node tests/responsive-audit.mjs

# 5. Capture visual evidence screenshots
node tests/capture-option-d-evidence.mjs

# 6. Build for production (116 static pre-rendered routes)
npm run build

# 7. Start production server
npm start
```
