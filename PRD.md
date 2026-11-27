# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## PINK & LEMON — GLOBAL LUXURY FASHION PLATFORM
### Document ID: `PRD-PKLM-2026-V4.0`
### Status: REFERENCE-DRIVEN COMMERCIAL HOMEPAGE, DEDICATED STORE (`/shop`) & FULL VERIFICATION COMPLETE

---

![Pink & Lemon Dedicated Shopping Store](assets/screenshots/shop-01-desktop.png)

---

## 1. EXECUTIVE SUMMARY & COMMERCIAL PRODUCT VISION

**Pink & Lemon** is an international direct-to-consumer (D2C) luxury fashion platform delivering contemporary tailoring, architectural outerwear, and elevated essentials across **Women**, **Men**, and **Kids**. 

The digital flagship bridges high-editorial fashion art direction and reference-driven commercial shopping usability:
- **Signature Scroll-Controlled 3D Fashion Hero:** The refined Style in Motion 3D garment experience has been elevated into the main hero, serving as the website's signature creative identity with realistic matte fabric shaders, calibrated 35–45% desktop viewport scale, and 5 continuous scroll stages.
- **Two Distinct Interaction Paths:** Path A allows seamless scroll-driven animation exploration with forward/reverse continuity; Path B provides an immediately accessible 50–70px Skip to Shopping navigation strip anchoring directly to `#storefront-content`.
- **14-Section Commercial Homepage Hierarchy:** Clean, shopping-first page structure eliminating duplicate animated sections while retaining high-impact department portals, new arrivals, split collection banners, dual image marquee, shoppable video reels, and craftsmanship inspection.
- **Dedicated Commercial Shopping Destination (`/shop`):** Live URL-synchronized multi-facet filtering (Department, Category, Size, Colour, Price), 4-column vs 2-column grid density switcher, slide-over filter drawer, dynamic sorting, and instant Quick View modal (`QuickViewModal`).
- **Shoppable Video Carousel ("Watch & Shop"):** Portrait-oriented 9:16 reels with interactive play/pause, mute controls, and anchored garment preview cards.
- **Dual Alternating Collection Split Banners:** Split editorial compositions with studio photography on one side, curated editorial typography on the other, each feeding directly into matching product grids.
- **Customer Review Architecture:** Scalable review component architecture preserved internally for future verified transaction integration, with zero fabricated reviews or simulated star ratings on live customer pages.
- **Natural Browser Scrolling:** Preserves standard browser wheel and touch velocity without scroll locking or animation delays.
- **Progressive Web App (PWA) Mobility:** Offline catalog browsing, installable homescreen manifest, and high-performance caching.
- **Next.js 14 App Router Foundation:** 116 static pre-rendered routes, typed commerce service, zero TypeScript errors, and zero horizontal scroll overflow across 19 viewports.

---

## 2. CORE PRODUCT CAPABILITIES & LIVE EVIDENCE

### 2.1 Style in Motion: Signature Scroll-Controlled 3D Storytelling & Motion Design System
A continuous, scroll-controlled 3D garment experience situated in the main homepage hero:
- **Continuous 3D Subject:** A realistic tailored outerwear piece in matte luxury twill (`roughness: 0.82`, `metalness: 0.03`) that moves horizontally across the screen, rotates 360°, tilts, zooms, and changes perspective as the customer scrolls.
- **Two Distinct Interaction Paths:**
  - *Path A (Explore the Animation):* Natural, reversible browser scrolling through a bounded 200vh–220vh track drives continuous 3D garment movement through 5 choreographed stages.
  - *Path B (Direct Shopping Bypass):* Dedicated 50–70px navigation strip immediately beneath the hero provides direct one-click bypass to `#storefront-content` and department pills.
- **Centralized Motion Design System (10 Principles):** Defined in `src/lib/motion/motion-tokens.ts`:
  1. *Squash & Stretch*: Physical volume preservation ($\text{scale}_{XZ} = \frac{1}{\sqrt{\text{scale}_Y}}$).
  2. *Anticipation*: Subtle reverse wind-up preceding major sweeps.
  3. *Staging*: 35–45% desktop viewport width scale with strict typography zone separation.
  4. *Pose to Pose*: Declarative keyframes across 9 checkpoints (0%, 10%, 25%, 40%, 50%, 60%, 75%, 90%, 100%).
  5. *Follow Through*: Rotational settling lag behind scroll velocity.
  6. *Slow In, Slow Out*: Framerate-independent lerp damping.
  7. *Moving in Arcs*: Sinusoidal parametric path trajectories.
  8. *Secondary Action*: Coordinated typography reveals, background washes (`#FFF0F6`, `#FEFCE8`), and contact shadow drift.
  9. *Snappy Timing*: 80–150ms direct UI response.
  10. *Exaggerated Feedback*: Restrained confirmation on bag add and color selection.
- **Commercial Functionality & Fallbacks:** Direct "Shop This Piece" links, localized pricing, quick skip action, static reduced-motion alternative, and photographic poster fallback during hydration.

| Style in Motion 3D Showcase | Dedicated Shopping Store (`/shop` Desktop) |
| :---: | :---: |
| ![Style in Motion 3D](assets/screenshots/checkpoint-0.png) | ![Shop Desktop](assets/screenshots/shop-01-desktop.png) |

#### Verified 9-Checkpoint 3D Garment Scroll Trajectory

| Checkpoint 0% (Pink Front 3/4) | Checkpoint 10% (Anticipation Wind-up) | Checkpoint 25% (Kinetic Arc Sweep) |
| :---: | :---: | :---: |
| ![0%](assets/screenshots/checkpoint-0.png) | ![10%](assets/screenshots/checkpoint-10.png) | ![25%](assets/screenshots/checkpoint-25.png) |

| Checkpoint 40% (180° Rear Drape) | Checkpoint 50% (Lemon Colourway) | Checkpoint 60% (Architectural 3/4) |
| :---: | :---: | :---: |
| ![40%](assets/screenshots/checkpoint-40.png) | ![50%](assets/screenshots/checkpoint-50.png) | ![60%](assets/screenshots/checkpoint-60.png) |

| Checkpoint 75% (Macro Detail Zoom) | Checkpoint 90% (Transition Release) | Checkpoint 100% (Collection Finale) |
| :---: | :---: | :---: |
| ![75%](assets/screenshots/checkpoint-75.png) | ![90%](assets/screenshots/checkpoint-90.png) | ![100%](assets/screenshots/checkpoint-100.png) |

---

### 2.2 Watch & Shop Video Showcase
A dedicated shoppable fashion video section displaying portrait-oriented fashion reels in a horizontally navigable carousel:
- Supports play/pause, sound toggle, offscreen auto-pausing via IntersectionObserver.
- Anchored shoppable product cards with localized pricing and direct purchase links.

| Watch & Shop Video Carousel | Dedicated Shopping Store (`/shop` Tablet) |
| :---: | :---: |
| ![Watch and Shop](assets/screenshots/watch-and-shop-carousel.png) | ![Shop Tablet](assets/screenshots/shop-05-tablet.png) |

---

### 2.2 Alternating Split Editorial Campaigns & Matching Product Grids
Two distinct split editorial banners inspired by commercial fashion presentation:
- **Campaign One (*The Monochrome Edit*):** High-fashion studio cut paired with clean contrast outerwear copy, feeding into a 4-piece women's tailoring grid.
- **Campaign Two (*Modern Essentials*):** Reversed composition with Lemon framing, feeding into a 4-piece menswear suiting grid.

| Split Campaign One (The Monochrome Edit) | Split Campaign Two (Modern Essentials) |
| :---: | :---: |
| ![Campaign One](assets/screenshots/split-campaign-one.png) | ![Campaign Two](assets/screenshots/split-campaign-two.png) |

---

### 2.3 Dedicated Shopping Storefront (`/shop`)
Provides immediate purchasing access without editorial friction:
- **Facet Filtering:** Simultaneous multi-criteria filtering across 7 garment categories, 5 sizing tiers (XS–XL), curated color palettes, and 4 price brackets.
- **URL Synchronization:** All active filters, search queries, and sort parameters synchronize cleanly with the URL query string (`window.history.replaceState`).
- **Quick Preview Modal:** Modal overlay rendering garment multi-angle gallery, colorway swatches, size selector, and direct "Add to Shopping Bag" action.
- **Grid Density Toggle:** Allows customers to toggle between expansive 4-column editorial display and compact 2-column high-efficiency browsing.
- **Recently Viewed Strip:** Persists customer inspection history locally to facilitate rapid item re-discovery.
- **Canonical Catalog Routing:** Automatically redirects legacy `/catalog` URLs to canonical `/shop`.

| Dedicated Storefront Desktop | Slide-Over Filter Drawer |
| :---: | :---: |
| ![Shop Desktop](assets/screenshots/shop-01-desktop.png) | ![Filter Drawer](assets/screenshots/shop-02-filter-drawer.png) |

| Instant Quick View Modal | Footer with Oversized Wordmark |
| :---: | :---: |
| ![Quick View Modal](assets/screenshots/shop-03-quickview-modal.png) | ![Footer Wordmark](assets/screenshots/footer-oversized-wordmark.png) |

---

## 3. TARGET AUDIENCE & PERSONAS

- **Persona 1: The Contemporary Minimalist (Elena, 31):** Senior Art Director, Milan/London. Seeks architectural outerwear and clean tailoring. Discovers pieces via `/shop` filtering and inspects fabrics via macro zoom.
- **Persona 2: The Global Cosmopolitan (Marcus, 36):** Technology Founder, New York/Tokyo. Values unstructured tailoring, instant `Cmd+K` keyboard search, and transparent localized multi-currency pricing.
- **Persona 3: The Design-Minded Parent (Priya, 34):** Architectural Consultant, Singapore/Zurich. Purchases durable lightweight junior essentials alongside tailored outerwear.

---

## 4. PRODUCT TAXONOMY (96 VERIFIED PIECES)

- **Women's Collection (36 Pieces):** Outerwear (Belted Trench Coat, Double-Breasted Wool Coat), Tailoring (Structured Blazers), Column Maxi Dresses, Poplin Shirts, Pleated Trousers, Knitwear, Leather Accessories.
- **Men's Collection (36 Pieces):** Tailoring (Unstructured Relaxed Blazers), Twill Overcoats, Classic Poplin Shirts, Heavyweight Cotton Tees, Pleated Trousers, Fine Gauge Knitwear.
- **Kids' Atelier (24 Pieces):** Junior Lightweight Jackets, Weatherproof Mini Trenches, Cotton Playwear, Linen Jumpers, Soft Knits.

---

## 5. NON-FUNCTIONAL SPECIFICATIONS & AUDIT RESULTS

| Metric | Target Specification | Actual Verified Value | Compliance Status |
| :--- | :--- | :--- | :--- |
| **Shared First Load JS** | $\le 120$ kB | **87.3 kB** | EXCEEDED |
| **Homepage First Load JS** | $\le 200$ kB | **121 kB** (Down from 324 kB) | EXCEEDED |
| **Shop Page First Load JS** | $\le 150$ kB | **112 kB** | EXCEEDED |
| **Pre-rendered Routes** | $\ge 96$ pages | **116 routes (100% SSG/Static)** | EXCEEDED |
| **Unit & Integration Tests** | High coverage | **22 Vitest tests (100% passing)** | VERIFIED |
| **End-to-End User Journeys** | Core flows | **26 Playwright tests (100% passing)** | VERIFIED |
| **Responsive Coverage** | 19 Viewports (320px–3840px) | **19 of 19 Zero Overflow (100% clean)** | VERIFIED |
| **PWA Installability** | Full Manifest v2 | **Standalone manifest + Service Worker** | VERIFIED |
| **TypeScript Strictness** | Zero errors | **0 errors (`tsc --noEmit`)** | VERIFIED |

---

## 6. MULTI-PHASE ROADMAP & CURRENT STATUS

- **Phase 1 (Complete & Verified):** Executable Next.js Frontend Prototype, Reference-Driven 16-Section Commercial Homepage, Text & Image Marquees, Dedicated Shopping Store (`/shop`), 96-item Catalog, Resilient Bag, Simulated Checkout, Master Documentation.
- **Phase 2 (Complete & Verified):** Progressive Web App (PWA) Manifest, Service Worker Caching, Dynamic Offline Fallback Page, PCI-DSS SAQ-A Caching Exclusion.
- **Phase 3 (Next Phase):** Medusa.js 2.0 Headless Backend, PostgreSQL Relational Store, Redis Distributed Cache.
- **Phase 4 (Planned):** Live Stripe/Adyen Payment Gateway with 3D Secure 2.0, Automated DHL Courier Dispatch.
- **Phase 5 (Planned):** React Native & Expo Native iOS/Android Applications.
- **Phase 6 (Planned):** Multi-Warehouse International Logistics & Localized Translations (next-intl).
- **Phase 7 (Planned):** Production SOC2 / PCI-DSS Level 1 Audit and Global Edge CDN Hardening.
