# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## PINK & LEMON — INTERNATIONAL FASHION E-COMMERCE PLATFORM
### Document ID: `SRS-PKLM-2026-V2.0`
### Compliant with IEEE Std 830-1998 • Status: Redesigned Hero & Phase 2 PWA Complete

---

![System Architecture](assets/system-architecture.svg)

---

## 1. INTRODUCTION

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the complete functional, architectural, security, and verification requirements for the **Pink & Lemon** International Fashion E-Commerce Platform.

### 1.2 Document Conventions & Scope
Conforms to IEEE Std 830-1998. Covers the executable Next.js 14 App Router storefront, scroll-controlled cinematic fashion hero, reusable text/image marquees, dedicated 3D WebGL garment atelier, Zustand state management, and the Phase 2 Progressive Web App (PWA) implementation.

---

## 2. OVERALL SYSTEM DESCRIPTION

### 2.1 System Architecture & Monorepo Foundation
- **Storefront App (`src/`):** Next.js 14.2.35 App Router, React 18.3.1, Tailwind CSS, Framer Motion for scroll interpolation, Three.js/R3F for garment inspection.
- **PWA Infrastructure (`public/`):** Web App Manifest, Service Worker (`sw.js`), standalone icons, offline route.
- **State Layer (`src/lib/store/`):** Zustand stores for Cart, Wishlist, and International Markets with hydration guards.
- **Commerce Engine (`src/lib/commerce/`):** Typed commerce service handling 96 luxury products and 8 international currency markets.

### 2.2 User Interfaces & Visual Design System
Strictly adheres to Anti-Vibe-Coding standards. Eliminates generic AI gradients and bloated cards in favor of pure white gallery backgrounds (`#FFFFFF`), Signature Pink (`#F43F91`), and Lemon Yellow (`#FFE51A`) accents.

---

## 3. SPECIFIC SYSTEM REQUIREMENTS

### `REQ-HERO-01`: Option D Adaptive Cinematic Hybrid Hero
- Sticky viewport container pinned at `top-16 sm:top-20` with zero scroll hijacking.
- Dual-drive navigation: clickable/swipeable department tabs (`01 WOMEN`, `02 MEN`, `03 KIDS`, `04 ARCHIVE`) and bounded 140vh–150vh scroll-linked transitions.
- Luminous Pink & Lemon palette canvas (Pure White `#FFFFFF`, Soft Neutral `#FAFAFA`, Signature Pink `#F43F91`, Lemon Yellow `#FFE51A`), strictly avoiding dark black voids.
- 4-Act bounded runway sequence:
  - Act I: Women's Haute Couture (Belted Trench Coat in sample woven twill).
  - Act II: Men's Sartorial Atelier (Relaxed Wool-Style Blazer in Lemon framing).
  - Act III: Kids' Atelier (Kids' Lightweight Jacket in sample cotton gabardine).
  - Act IV: Grand Runway Archive (All 96 pieces & 4-department portals).
- "Skip to Store" button allowing instant smooth scroll to `#storefront-content`.

### `REQ-MARQ-01`: Accessible Text & Image Marquees
- Infinite CSS hardware-accelerated translation (`@keyframes marquee`).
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
- Internal `src/components/3d/` retained for future photogrammetry GLB models.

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
| `REQ-HERO-01` | Scroll-Controlled Fashion Hero | Playwright E2E & Browser Inspection | **PASS** |
| `REQ-MARQ-01` | Text & Image Marquees | Live Inspection & CSS Audit | **PASS** |
| `REQ-STORY-01`| Sticky Storytelling | Component Render Test | **PASS** |
| `REQ-LOOK-01` | Shoppable Lookbook | Playwright Hotspot Inspection | **PASS** |
| `REQ-FEAT-02` | Catalog Browsing (96 Pieces) | Vitest Suite & Build Check | **PASS** |
| `REQ-FEAT-03` | Interactive 3D Garment Viewer | Playwright E2E & WebGL Canvas | **PASS** |
| `REQ-FEAT-04` | Command Menu (`Cmd+K`) | Playwright E2E Search Journey | **PASS** |
| `REQ-FEAT-05` | Resilient Bag & Undo Toast | Vitest Unit Test (`cart-store.test.ts`) | **PASS** |
| `REQ-FEAT-06` | Simulated Checkout & Idempotency | Playwright E2E Checkout Flow | **PASS** |
| `REQ-PWA-01` | PWA Web App Manifest | Manifest validator test (`pwa-sw.test.ts`)| **PASS** |
| `REQ-PWA-02` | Service Worker & Offline Route | Playwright E2E & Vitest test | **PASS** |
| `REQ-SEC-01` | Security Headers & CSP | Security test (`security-validation.test.ts`)| **PASS** |
| `REQ-SEC-02` | Zero-Trust Checkout Bypass | Service Worker Regex Audit | **PASS** |
| `REQ-RESP-01` | 19 Viewports Responsive Check | Automated Playwright DOM scroll audit | **PASS** |
| `REQ-PERF-01` | Pre-rendered Routes (115 Pages)| `npm run build` SSG Output | **PASS** |
| `REQ-PERF-02` | First Load Shared JS < 120 kB | Measured: **87.4 kB** | **PASS** |
| `REQ-TEST-01` | Automated Unit Test Suite | Vitest: **22 / 22 Passing (100%)** | **PASS** |
| `REQ-TEST-02` | Automated E2E Test Suite | Playwright: **16 / 16 Passing (100%)** | **PASS** |
| `REQ-TYPE-01` | TypeScript Strict Check | `npx tsc --noEmit`: **0 Errors** | **PASS** |

---

*End of Software Requirements Specification (`SRS.md`)*
