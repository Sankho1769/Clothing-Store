# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## PINK & LEMON — INTERNATIONAL FASHION E-COMMERCE PLATFORM
### Document ID: `SRS-PKLM-2026-V3.0`
### Compliant with IEEE Std 830-1998 • Status: Dedicated Shopping Store (`/shop`), Option D Hero & Phase 2 PWA Complete

---

![System Architecture](assets/system-architecture.svg)

---

## 1. INTRODUCTION

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the complete functional, architectural, security, and verification requirements for the **Pink & Lemon** International Fashion E-Commerce Platform.

### 1.2 Document Conventions & Scope
Conforms to IEEE Std 830-1998. Covers the executable Next.js 14 App Router storefront, dedicated shopping store (`/shop`), scroll-controlled Option D cinematic fashion hero, reusable text/image marquees, studio photography multi-angle PDP viewer, Zustand state management, and the Phase 2 Progressive Web App (PWA) implementation.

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

### `REQ-HERO-01`: Option D Adaptive Cinematic Hybrid Hero
- Sticky viewport container pinned at `top-16 sm:top-20` with zero scroll hijacking.
- Dual-drive navigation: clickable department tabs (`01 WOMEN`, `02 MEN`, `03 KIDS`, `04 ARCHIVE`) and bounded 140vh scroll-linked transitions.
- Luminous Pink & Lemon palette canvas (Pure White `#FFFFFF`, Soft Neutral `#FAFAFA`, Signature Pink `#F43F91`, Lemon Yellow `#FFE51A`), strictly avoiding dark black voids.
- 4-Act bounded runway sequence:
  - Act I: Women's Haute Couture (Belted Trench Coat in sample woven twill).
  - Act II: Men's Sartorial Atelier (Relaxed Wool-Style Blazer in Lemon framing).
  - Act III: Kids' Atelier (Kids' Lightweight Jacket in sample cotton gabardine).
  - Act IV: Grand Runway Archive (All 96 pieces & 4-department portals).
- "Skip to Store" button allowing instant smooth scroll to `#storefront-content`.

### `REQ-MARQ-01`: Accessible Text & Image Marquees
- Infinite CSS hardware-accelerated translation (`@keyframes marquee`).
- Continuous synchronization: Inverted play state bug resolved; primary and clone tracks share `isRunning ? "running" : "paused"`.
- Explicit track height (`h-[320px] sm:h-[390px]`) and gap padding (`pr-4 sm:pr-6`), eliminating isolated wrapped images and blank white voids.
- Accessibility: Cloned elements hidden from screen readers via `aria-hidden="true"`.
- Pause controls: Pauses on hover, pauses on focus, and provides accessible Play/Pause button.
- Reduced-motion: Complies with `@media (prefers-reduced-motion: reduce)`.

### `REQ-STORY-01`: Sticky Fashion Storytelling
- Pinned textile detail imagery on left with sequential narrative chapters on right.

### `REQ-LOOK-01`: Shoppable Lookbook with Hotspots
- High-fashion editorial image with pulsing interactive pins revealing garment previews and localized prices.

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
- Content Security Policy Level 3, HSTS 2-year preload, X-Frame-Options DENY, nosniff, and strict referrer policy.

### `REQ-SEC-02`: PCI-DSS SAQ-A Caching Exclusion
- Service worker strictly passes through all `/checkout` and `/account` requests without caching.

---

## 4. VERIFICATION & TRACEABILITY MATRIX

| Req ID | Requirement Summary | Verification Method | Status |
| :--- | :--- | :--- | :---: |
| `REQ-SHOP-01` | Dedicated Shopping Store (`/shop`) & Quick View | Playwright E2E (`storefront.spec.ts:162`) | **VERIFIED (100%)** |
| `REQ-NAV-01` | Global Navigation with SHOP, Mega Menu & Bag | Playwright E2E (`storefront.spec.ts:4`) | **VERIFIED (100%)** |
| `REQ-HERO-01` | Option D Adaptive Cinematic Hybrid Hero | Playwright E2E (`storefront.spec.ts:32`) | **VERIFIED (100%)** |
| `REQ-MARQ-01` | Accessible Text & Image Marquees (Pause/Play) | Playwright E2E (`storefront.spec.ts:68`) | **VERIFIED (100%)** |
| `REQ-FEAT-02` | Multi-Department Catalog & Redirect | Playwright E2E (`storefront.spec.ts:86`) | **VERIFIED (100%)** |
| `REQ-FEAT-03` | Multi-Angle PDP Gallery & Add to Bag | Playwright E2E (`storefront.spec.ts:98`) | **VERIFIED (100%)** |
| `REQ-FEAT-04` | Command Menu Search (`Cmd+K`) | Playwright E2E (`storefront.spec.ts:121`) | **VERIFIED (100%)** |
| `REQ-FEAT-05` | Resilient Bag & Cart State | Vitest (`tests/cart-store.test.ts`) | **VERIFIED (100%)** |
| `REQ-FEAT-06` | Simulated Checkout Flow & Confirmation | Playwright E2E (`storefront.spec.ts:135`) | **VERIFIED (100%)** |
| `REQ-PWA-01` | W3C Web App Manifest v2 | Manifest Schema Audit | **VERIFIED (100%)** |
| `REQ-PWA-02` | Service Worker & Offline Fallback | Playwright E2E (`storefront.spec.ts:157`) | **VERIFIED (100%)** |
| `REQ-SEC-01` | Security Headers & Strict CSP | Vitest (`security-validation.test.ts`) | **VERIFIED (100%)** |
| `REQ-SEC-02` | PCI-DSS SAQ-A Caching Bypass | Service Worker Exclusion Audit | **VERIFIED (100%)** |
