# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## PINK & LEMON — GLOBAL LUXURY FASHION PLATFORM
### Document ID: `PRD-PKLM-2026-V2.0`
### Status: REDESIGNED CINEMATIC HERO & PHASE 2 PWA COMPLETE

---

![Pink & Lemon Scroll-Controlled Fashion Hero](assets/screenshots/homepage-desktop.png)

---

## 1. EXECUTIVE SUMMARY & REDESIGNED PRODUCT VISION

**Pink & Lemon** is an international direct-to-consumer (D2C) luxury fashion platform delivering architectural tailoring, premium outerwear, and elevated essentials across **Men**, **Women**, and **Kids**. 

The digital flagship fuses:
- **Zara-Inspired Editorial Minimalism:** Stark typography, deliberate whitespace, art-directed photography, and intuitive navigation.
- **Scroll-Controlled Cinematic Fashion Hero:** An immersive 4-act runway journey transforming featured garments, editorial typography, and campaign surfaces as the customer scrolls, while preserving normal browser scrolling.
- **Apple-Inspired Interaction Quality:** Studio-lit interactive 3D WebGL garment inspection in a dedicated digital atelier, fluid 60fps spring transitions, continuous squircle geometry, and immediate tactile feedback.
- **Progressive Web App (PWA) Mobility:** Offline catalog browsing, installable homescreen manifest, and high-performance caching.
- **Executable Next.js 14 App Router Architecture:** Fully compiled with 115 static pre-rendered routes, typed mock commerce service, and verified responsive layouts.

---

## 2. VERIFIED PRODUCT CAPABILITIES & LIVE SCREENSHOTS

### 2.1 Option D Adaptive Cinematic Hybrid Hero
Features a sticky viewport stage tracking scroll progress across a 140vh–150vh track with dual-drive navigation (scroll + clickable tabs `01 WOMEN`, `02 MEN`, `03 KIDS`, `04 ARCHIVE`) on a vibrant Pink & Lemon palette canvas, zero header overlap, and zero solid black voids:

| Act I: Women's Runway (Belted Trench Coat) | Act II: Men's Sartorial (Relaxed Blazer) |
| :---: | :---: |
| ![Act I Women](assets/screenshots/option-d-01-women-hero.png) | ![Act II Men](assets/screenshots/option-d-02-men-hero.png) |

| Act III: Kids' Atelier (Lightweight Jacket) | Act IV: Runway Archive ("WEAR IT YOUR WAY.") |
| :---: | :---: |
| ![Act III Kids](assets/screenshots/option-d-03-kids-hero.png) | ![Act IV Archive](assets/screenshots/option-d-04-archive-hero.png) |

---

### 2.2 Shoppable Lookbook & Garment Hotspots
Interactive pulsing hotspot pins overlaid on editorial runway photography, providing instant product previews and multi-currency pricing:

| Shoppable Runway Lookbook with Pins | Mobile Responsive Experience (390px) |
| :---: | :---: |
| ![Shoppable Lookbook](assets/screenshots/lookbook-hotspots.png) | ![Mobile Runway](assets/screenshots/option-d-07-mobile-hero.png) |

---

### 2.3 Multi-Angle Studio Photography & Macro Textile Zoom
Customer-facing PDP replaces procedural 3D lathe meshes with a multi-angle studio photography gallery (Perspectives 01–04) and an interactive macro textile inspection zoom modal:

| PDP Multi-Angle Studio Gallery | Editorial Craftsmanship & Textile Showcase |
| :---: | :---: |
| ![PDP Studio Gallery](assets/screenshots/option-d-06-pdp-multiangle-gallery.png) | ![Craftsmanship Showcase](assets/screenshots/option-d-05-editorial-craftsmanship.png) |

---

## 3. TARGET AUDIENCE & PERSONAS

- **Persona 1: The Contemporary Minimalist (Elena, 31):** Senior Art Director, Milan/London. Seeks architectural silhouettes in Mulberry silk and Tasmanian wool. Browses on desktop and mobile Safari.
- **Persona 2: The Global Cosmopolitan (Marcus, 36):** Technology Founder, New York/Tokyo. Values unstructured tailoring, instant `Cmd+K` search, and transparent JPY/USD currency conversions.
- **Persona 3: The Conscious Parent (Priya, 34):** Architectural Consultant, Mumbai/Singapore. Purchases GOTS organic cotton essentials for children alongside luxury casualwear.

---

## 4. PRODUCT TAXONOMY (96 VERIFIED PIECES)

- **Women's Collection (36 Pieces):** Outerwear (Silk Trench, Overcoats), Tailoring (Blazers), Tops, Shirts, Column Maxi Dresses, Trousers, Knitwear, Accessories.
- **Men's Collection (36 Pieces):** Tailoring (Unstructured Wool Blazers), Egyptian Cotton Poplin Shirts, Heavyweight Tees, Pleated Trousers, Cashmere Knitwear.
- **Kids' Atelier (24 Pieces):** Junior Weatherproof Mini Trenches, GOTS Organic Cotton Playwear, Linen Sundresses, Cashmere Baby Booties.

---

## 5. NON-FUNCTIONAL SPECIFICATIONS & AUDIT RESULTS

| Metric | Target Specification | Actual Verified Value | Compliance Status |
| :--- | :--- | :--- | :--- |
| **Shared First Load JS** | $\le 120$ kB | **87.4 kB** | EXCEEDED |
| **Homepage First Load JS** | $\le 200$ kB | **156 kB** (Down from 324 kB) | EXCEEDED |
| **Pre-rendered Routes** | $\ge 96$ pages | **115 routes (100% SSG/Static)** | EXCEEDED |
| **Unit & Integration Tests** | High coverage | **22 Vitest tests (100% passing)** | VERIFIED |
| **End-to-End User Journeys** | Core flows | **16 Playwright tests (100% passing)** | VERIFIED |
| **Responsive Coverage** | 19 Viewports (320px–3840px) | **19 of 19 Zero Overflow** | VERIFIED |
| **PWA Installability** | Full Manifest v2 | **Standalone manifest + Service Worker** | VERIFIED |
| **TypeScript Strictness** | Zero errors | **0 errors (`tsc --noEmit`)** | VERIFIED |

---

## 6. MULTI-PHASE ROADMAP & CURRENT STATUS

- **Phase 1 (Complete & Verified):** Executable Next.js Frontend Prototype, Scroll-Controlled Fashion Hero, Text & Image Marquees, 96-item Catalogue, Resilient Bag, Simulated Checkout, Master Documentation.
- **Phase 2 (Complete & Verified):** Progressive Web App (PWA) Manifest, Service Worker Caching, Dynamic Offline Fallback Page, PCI-DSS SAQ-A Caching Exclusion.
- **Phase 3 (Next Phase):** Medusa.js 2.0 Headless Backend, PostgreSQL Relational Store, Redis Distributed Cache.
- **Phase 4 (Planned):** Live Stripe/Adyen Payment Gateway with 3D Secure 2.0, Automated DHL Courier Dispatch.
- **Phase 5 (Planned):** React Native & Expo Native iOS/Android Applications.
- **Phase 6 (Planned):** Multi-Warehouse International Logistics & Localized Translations (next-intl).
- **Phase 7 (Planned):** Production SOC2 / PCI-DSS Level 1 Audit and Global Edge CDN Hardening.

---

*End of Product Requirements Document (`PRD.md`)*
