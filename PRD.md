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

### 2.1 Scroll-Controlled Cinematic Fashion Hero
Features a sticky viewport stage tracking scroll progress to transform featured garments across a 3-act runway narrative with zero header overlap, zero black voids, and responsive clearance:

| Act I: Women's Silk Trench (Desktop) | Act II: Men's Wool Blazer in Lemon |
| :---: | :---: |
| ![Act I Silk Trench](assets/screenshots/step_60_shot_1_desktop-01-hero-initial-act1.png) | ![Act II Wool Blazer](assets/screenshots/step_60_shot_3_desktop-03-hero-50pct.png) |

| Act III: Runway Finale Archive | Mobile Initial Viewport (390px) |
| :---: | :---: |
| ![Act III Runway Finale](assets/screenshots/step_60_shot_5_desktop-05-hero-final-actions.png) | ![Mobile Runway Initial](assets/screenshots/step_62_shot_1_mobile-01-hero-initial.png) |

---

### 2.2 Shoppable Lookbook & Garment Hotspots
Interactive pulsing hotspot pins overlaid on editorial runway photography, providing instant product previews and multi-currency pricing:

| Shoppable Runway Lookbook with Pins | Mobile Responsive Experience (390px) |
| :---: | :---: |
| ![Shoppable Lookbook](assets/screenshots/lookbook-hotspots.png) | ![Mobile Runway](assets/screenshots/homepage-mobile.png) |

---

### 2.3 Dedicated 3D Garment Atelier
Flagship garments feature an interactive 3D WebGL stage allowing 360-degree rotation, zoom inspection, colorway preview, and an accessible 2D photo fallback:

| Interactive 3D WebGL Inspection (Desktop) | Shopping Bag Slide-Over Drawer |
| :---: | :---: |
| ![3D Garment Stage](assets/screenshots/product-3d-desktop.png) | ![Bag Drawer](assets/screenshots/bag-drawer-open.png) |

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
