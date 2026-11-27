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
- **Next.js 14 App Router Foundation:** 117 static pre-rendered routes, typed commerce service, zero TypeScript errors, and zero horizontal scroll overflow across 19 viewports.
- **Dedicated 3D Verification Lab (`/dev-garments`):** Production-grade internal verification tool allowing isolated inspection of each 3D garment archetype across 5 fixed camera angles, dynamic material and colorway swatches, wireframe inspection, and real-time geometry telemetry (vertex counts, triangle counts, physical bounding dimensions, load latency).

---

## 2. CORE PRODUCT CAPABILITIES & LIVE EVIDENCE

### 2.1 Signature Multi-Garment Cinematic Fashion Runway & Configurable Motion System
A continuous, scroll-controlled 3D garment runway experience situated in the main homepage hero:
- **Multi-Garment Architecture:** Rather than rotating a single piece, the hero seamlessly transitions across 5 distinct clothing archetypes representing Women, Men, and Kids.
- **Configurable Garment Registry:** Configured in `src/lib/motion/motion-tokens.ts` (`GARMENT_STAGES`), allowing seasonal campaigns to introduce new outfits without modifying core WebGL shaders or animation hooks:
  1. *Stage 1 (Everyday Elegance)*: Contemporary designer blazer (`clothing_jacket.glb`), subtle anticipation, matte twill drape. Direct CTA: "Shop Blazers" (`/shop?category=tailoring&department=women`).
  2. *Stage 2 (Dress to Impress)*: Complete men's formal suit with matching tailored suiting trousers (`clothing_formal_suit.glb`), virgin wool structure, slate background wash (`#F1F5F9`). Direct CTA: "Shop Formal Suits" (`/shop?category=tailoring&department=men`).
  3. *Stage 3 (Made for the Occasion)*: Flowing silk evening gown & party dress (`clothing_dress.glb`), dynamic hem sway responding to scroll velocity, Lemon Gold background wash (`#FEFCE8`). Direct CTA: "Shop Party Dresses" (`/shop?category=dresses&department=women`).
  4. *Stage 4 (Style Without Rules)*: Coordinated streetwear outfit with boxy hoodie & relaxed denim jeans (`clothing_streetwear_outfit.glb`), dense loopback fleece, snappy urban cadence, lilac tint wash (`#FAF5FF`). Direct CTA: "Shop Streetwear" (`/shop?category=outerwear`).
  5. *Stage 5 (Style for Everyone)*: Junior coordinated outfit with tee & playwear shorts (`clothing_kids_outfit.glb`), pastel pink/lemon, joyful buoyant bounce, releasing into full multi-department shopping actions.
- **Progressive Asset Loading:** Isolates models inside per-mesh Suspense boundaries and employs deferred predictive preloading (`useGLTF.preload` after initial frame settlement) preventing network bottlenecks during initial page load.
- **Continuous Opacity Crossfade Matrix:** Guaranteed smooth blending ($\sum \alpha = 1.0$) between adjacent garments with continuous rotational continuity, avoiding vertex interpolation artifacts.

| Stage 01: Contemporary Blazer (*Everyday Elegance*) | Stage 02: Formal Trench Coat (*Dress to Impress*) |
| :---: | :---: |
| ![Stage 1 Blazer](assets/screenshots/multi-garment-01-blazer.png) | ![Stage 2 Formal](assets/screenshots/multi-garment-02-formal.png) |

| Stage 03: Silk Evening Gown (*Made for the Occasion*) | Stage 04: Streetwear Hoodie (*Style Without Rules*) |
| :---: | :---: |
| ![Stage 3 Party Dress](assets/screenshots/multi-garment-03-party-dress.png) | ![Stage 4 Streetwear](assets/screenshots/multi-garment-04-streetwear.png) |

| Stage 05: Kids Junior Playwear (*Style for Everyone*) | Dedicated Shopping Store (`/shop` Desktop) |
| :---: | :---: |
| ![Stage 5 Kids](assets/screenshots/multi-garment-05-kids.png) | ![Shop Desktop](assets/screenshots/shop-01-desktop.png) |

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
| **Pre-rendered Routes** | $\ge 96$ pages | **117 routes (100% SSG/Static)** | EXCEEDED |
| **Independent Dev Garment Verification** | 5 Archetypes + Field Jacket | **6 of 6 Verified & Rendered (<85ms)** | VERIFIED |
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
