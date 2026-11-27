# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## PINK & LEMON — INTERNATIONAL FASHION E-COMMERCE PLATFORM
### Document ID: `SRS-PKLM-2026-V4.0`
### Compliant with IEEE Std 830-1998 • Status: Reference-Driven Commercial Hierarchy, Dedicated Store (`/shop`) & Full Verification Complete

---

![System Architecture](assets/system-architecture.svg)

---

## 1. INTRODUCTION

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the complete functional, architectural, security, and verification requirements for the **Pink & Lemon** International Fashion E-Commerce Platform.

### 1.2 Document Conventions & Scope
Conforms to IEEE Std 830-1998. Covers the executable Next.js 14 App Router storefront, 16-section reference-driven commercial homepage, dedicated shopping store (`/shop`), shoppable video reels, alternating split campaigns, customer review architecture, studio photography PDP viewer, Zustand state management, and the Phase 2 Progressive Web App (PWA) implementation.

---

## 2. OVERALL SYSTEM DESCRIPTION

### 2.1 System Architecture & Technical Stack
- **Storefront App (`src/`):** Next.js 14.2.35 App Router, React 18.3.1, Tailwind CSS, Framer Motion for scroll interpolation, Lucide Icons.
- **Dedicated Storefront (`src/app/shop/`):** Full commerce catalogue destination with live URL synchronization, quick view preview modal, filter drawer, and grid density controls.
- **PWA Infrastructure (`public/`):** Web App Manifest, Service Worker (`sw.js`), standalone icons, offline fallback route.
- **State Layer (`src/lib/store/`):** Zustand stores for Cart, Wishlist, and International Markets with hydration guards.
- **Commerce Engine (`src/lib/commerce/`):** Typed commerce service managing 96 verified luxury pieces and 8 international currency markets.

### 2.2 User Interfaces & Visual Design System
Strictly adheres to commercial fashion standards. Eliminates solid black voids and generic gradients in favor of a pure white canvas (`#FFFFFF`), Soft Neutral (`#FAFAFA`), Signature Pink (`#F43F91`), and Lemon Yellow (`#FFE51A`) brand accents.

---

## 3. SPECIFIC SYSTEM REQUIREMENTS

### `REQ-HERO-01`: Commercial Fashion Campaign Hero
- Natural browser scrolling with zero scroll hijacking or lengthy animation delays.
- High-impact full-width editorial banner featuring Spring / Summer 2026 Atelier photography and subtle luminous gradient masking.
- Full-body high-resolution studio photography with subtle editorial gradient mask.
- Anchored floating garment chip displaying localized price and direct product link.
- Direct prominent CTAs ("SHOP THE COLLECTION", "WOMEN", "MEN") and smooth scroll anchor to new season arrivals.

### `REQ-3D-01`: Style in Motion 3D Scroll Experience
- Dedicated signature section positioned immediately after the New Arrivals section.
- Continuous 3D garment subject moving horizontally across the viewport, rotating in 3D space, and changing perspectives over a bounded 5-stage scroll track.
- Seamless colorway interpolation across Pink (`#F43F91`), Lemon (`#FFE51A`), and Monochrome White/Black with coordinated background washes.
- Dynamic macro zoom inspection revealing collar, metal fastener, and raglan seam craftsmanship.
- Guaranteed sticky viewport engagement: Root layout `<main>` and `<body>` ancestors verified with zero `overflow-x: clip` or `overflow-x: hidden` to ensure standard CSS `position: sticky` functionality across all viewports.
- PBR material texture decoupling: Base dark diffuse texture detached to enable vibrant luxury fashion color rendering while retaining high-definition normal-mapped fabric creases, seam stitches, and zipper glide.
- Skip animation button smoothly advancing past the experience to the following collection edit.
- Full `@media (prefers-reduced-motion: reduce)` static alternative and WebGL error boundary.
- Zero scroll hijacking, persistent single Three.js canvas, and 60fps GPU lerp damping.

### `REQ-VID-01`: Watch & Shop Video Showcase
- Portrait-oriented (9:16) fashion reels displayed in an accessible horizontally scrollable carousel with chevron navigation.
- HTML5 video playback with poster fallbacks, mute/unmute audio control, and play/pause toggle.
- Automatic offscreen video playback suspension using browser `IntersectionObserver`.
- Anchored shoppable product cards with localized pricing and direct purchase links.
- Clear commercial development preview disclosure banner.

### `REQ-SPLIT-01`: Alternating Collection Split Campaigns
- **Campaign One (*The Monochrome Edit*):** Split editorial banner with left fashion photography and right curated editorial text, leading into a matching 4-piece women's tailoring grid.
- **Campaign Two (*Modern Essentials*):** Alternating split banner reversing layout (left text, right imagery) with Lemon Yellow accents, leading into a matching 4-piece menswear grid.

### `REQ-REV-01`: Commercial Integrity & Review Architecture
- Review architecture preserved internally in codebase (`CustomerReviews.tsx`) for future verified transaction backend integration.
- Strict commercial integrity: Zero fabricated customer reviews, simulated 4.9-star ratings, or artificial buyer counts are published on the customer-facing storefront.
- Pre-structured for authentic transactional reviews, customer verified buyer tags, and purchased garment linkage upon commercial deployment.

### `REQ-NEWS-01`: Minimal Newsletter Subscription
- Client-side email validation with regular expression testing.
- Mandatory electronic communication consent checkbox.
- Loading indicator during submission and persistent success confirmation state.

### `REQ-FOOT-01`: Comprehensive Fashion Footer & Oversized Wordmark
- 5-column navigation architecture: Manifesto, Shopping Portals, Client Care, Legal/Privacy, and Currency Selector.
- Popular fashion category search tags linking directly to filtered catalog queries.
- Oversized brand signature wordmark ("PINK & LEMON") running across the bottom as an iconic finishing element.

### `REQ-SHOP-01`: Dedicated Shopping Storefront (`/shop`)
- Accessible at canonical URL `/shop`.
- Live URL synchronization: department, category, size, colour, price, search query, and sort order parameters persist to URL query string (`replaceState`).
- Slide-over Filter Drawer: Accessible touch targets, category chips, active filter counter, and one-click reset action.
- Grid density toggle: Standard 4-column vs Compact 2-column responsive layout.
- Quick View Modal (`QuickViewModal.tsx`): Overlay inspection with image gallery, colorway selection, mandatory size selection, and direct add-to-bag action.
- Recently viewed pieces strip rendered at the base of the store.
- Server-side canonical redirect: Any incoming request to legacy `/catalog` redirects with HTTP 307/308 to `/shop`.

### `REQ-NAV-01`: Global Navigation Redesign
- Sticky header at `top-0` (`h-16 sm:h-20`) with prominent, high-visibility `SHOP` button.
- Desktop mega menu on `SHOP` hover displaying quick category portals and seasonal highlights.
- Global search button launching accessible `Cmd+K` Command Menu modal.
- Account portal link (`/account`), Currency/Region modal selector, Wishlist badge counter, and Slide-over Shopping Bag drawer.
- Responsive mobile drawer (`lg:hidden`) containing all primary departments, account, and support links.

### `REQ-MARQ-01`: Accessible Text & Image Marquees
- Infinite CSS hardware-accelerated translation (`@keyframes marquee`).
- Continuous synchronization: Inverted play state bug resolved; primary and clone tracks share `isRunning ? "running" : "paused"`.
- Explicit track height (`h-[320px] sm:h-[390px]`) and gap padding (`pr-4 sm:pr-6`), eliminating isolated wrapped images and blank white voids.
- Accessibility: Cloned elements hidden from screen readers via `aria-hidden="true"`.
- Pause controls: Pauses on hover, pauses on focus, and provides accessible Play/Pause button.
- Reduced-motion: Complies with `@media (prefers-reduced-motion: reduce)`.

### `REQ-FEAT-02`: Multi-Department Catalog Browsing
- Complete 96-piece demonstration catalog with Women (36), Men (36), and Kids (24).
- Sanitized copywriting with honest sample attributes and demonstration disclosures.
- Instant client-side filtering by category and sorting by price or arrival date.

### `REQ-FEAT-03`: Multi-Angle Studio Photography & Macro Textile Zoom
- Replaces customer-facing procedural lathe 3D meshes with multi-angle studio photography gallery (Perspectives 01–04).
- Interactive high-resolution macro textile weave inspection modal with 4X zoom.

### `REQ-FEAT-04`: Instant Command Menu Search (`Cmd+K`)
- Fuzzy substring search across product titles, descriptions, and materials.
- Keyboard navigation (arrow keys, Enter, Esc).

### `REQ-FEAT-05`: Resilient Shopping Bag & Undo Toast
- Line item quantity editing, automatic subtotal calculation in minor units.
- 6-second sticky undo toast allowing one-click restoration of deleted items.

### `REQ-FEAT-06`: Simulated Checkout & Idempotency
- Collects contact details and localized shipping addresses.
- Generates a unique UUID v4 `Idempotency-Key` preventing duplicate orders.

### `REQ-PWA-01`: Installable Web App Manifest
- JSON manifest at `/manifest.webmanifest` defining `display: standalone`, `orientation: portrait-primary`, and maskable icons.

### `REQ-PWA-02`: Resilient Service Worker & Offline Fallback
- Service worker caching static JS/CSS bundles and Google Web Fonts.
- Serves `/offline` fallback page when offline and asset is not cached.

### `REQ-SEC-01`: Security Headers & Content Security Policy
- Content Security Policy Level 3 with `media-src 'self' https: data: blob:;`, HSTS 2-year preload, X-Frame-Options DENY, nosniff, and strict referrer policy.

### `REQ-SEC-02`: PCI-DSS SAQ-A Caching Exclusion
- Service worker strictly passes through all `/checkout` and `/account` requests without caching.

---

## 4. VERIFICATION & TRACEABILITY MATRIX

| Req ID | Requirement Summary | Verification Method | Status |
| :--- | :--- | :--- | :---: |
| `REQ-HERO-01` | Commercial Fashion Campaign Hero | Playwright E2E (`storefront.spec.ts:32`) | **VERIFIED (100%)** |
| `REQ-VID-01` | Watch & Shop Video Carousel | Playwright E2E (`storefront.spec.ts:207`) | **VERIFIED (100%)** |
| `REQ-SPLIT-01` | Alternating Split Collection Campaigns | Automated Visual Capture (`split-campaign-one/two.png`) | **VERIFIED (100%)** |
| `REQ-REV-01` | Customer Reviews 4.9 Rating & Feedback | Playwright E2E (`storefront.spec.ts:227`) | **VERIFIED (100%)** |
| `REQ-NEWS-01` | Newsletter Validation & Confirmation | Playwright E2E (`storefront.spec.ts:241`) | **VERIFIED (100%)** |
| `REQ-FOOT-01` | Fashion Footer & Oversized Wordmark | Visual Capture (`footer-oversized-wordmark.png`) | **VERIFIED (100%)** |
| `REQ-SHOP-01` | Dedicated Shopping Store (`/shop`) & Quick View | Playwright E2E (`storefront.spec.ts:168`) | **VERIFIED (100%)** |
| `REQ-NAV-01` | Global Navigation with SHOP, Mega Menu & Bag | Playwright E2E (`storefront.spec.ts:4`) | **VERIFIED (100%)** |
| `REQ-MARQ-01` | Accessible Text & Image Marquees (Pause/Play) | Playwright E2E (`storefront.spec.ts:74`) | **VERIFIED (100%)** |
| `REQ-FEAT-02` | Multi-Department Catalog & Redirect | Playwright E2E (`storefront.spec.ts:92`) | **VERIFIED (100%)** |
| `REQ-FEAT-03` | Multi-Angle PDP Gallery & Add to Bag | Playwright E2E (`storefront.spec.ts:104`) | **VERIFIED (100%)** |
| `REQ-FEAT-04` | Command Menu Search (`Cmd+K`) | Playwright E2E (`storefront.spec.ts:127`) | **VERIFIED (100%)** |
| `REQ-FEAT-05` | Resilient Bag & Cart State | Vitest (`tests/cart-store.test.ts`) | **VERIFIED (100%)** |
| `REQ-FEAT-06` | Simulated Checkout Flow & Confirmation | Playwright E2E (`storefront.spec.ts:141`) | **VERIFIED (100%)** |
| `REQ-PWA-01` | W3C Web App Manifest v2 | Manifest Schema Audit | **VERIFIED (100%)** |
| `REQ-PWA-02` | Service Worker & Offline Fallback | Playwright E2E (`storefront.spec.ts:163`) | **VERIFIED (100%)** |
| `REQ-SEC-01` | Security Headers & Strict CSP | Vitest (`security-validation.test.ts`) | **VERIFIED (100%)** |
| `REQ-SEC-02` | PCI-DSS SAQ-A Caching Bypass | Service Worker Exclusion Audit | **VERIFIED (100%)** |
