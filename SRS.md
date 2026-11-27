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

### `REQ-HERO-01`: Signature Scroll-Controlled 3D Fashion Hero & Motion Design System
- **Positioning & Integration:** The refined Style in Motion 3D garment experience is integrated directly into the homepage hero as the signature visual identity of Pink & Lemon.
- **Centralized Motion Design System (10 Principles):** Defined in `src/lib/motion/motion-tokens.ts`:
  1. *Squash & Stretch*: Physical volume preservation ($\text{scale}_{XZ} = \frac{1}{\sqrt{\text{scale}_Y}}$).
  2. *Anticipation*: Subtle reverse wind-up preceding major sweeps.
  3. *Staging*: 35–45% desktop viewport width scale with strict typography zone separation.
  4. *Pose to Pose*: Declarative keyframes across 9 checkpoints (0%, 10%, 25%, 40%, 50%, 60%, 75%, 90%, 100%).
  5. *Follow Through*: Rotational settling lag behind scroll velocity.
  6. *Slow In, Slow Out*: Framerate-independent lerp damping (`factor = Math.min(delta * 7.5, 0.38)`).
  7. *Moving in Arcs*: Sinusoidal parametric path trajectories.
  8. *Secondary Action*: Coordinated typography reveals, background washes (`#FFF0F6`, `#FEFCE8`), and contact shadow drift.
  9. *Snappy Timing*: 80–150ms direct UI response.
  10. *Exaggerated Feedback*: Restrained confirmation on bag add and color selection.
- **Two Distinct Interaction Paths:**
  - *Path A (Creative Exploration):* Natural, reversible browser scrolling through a bounded 200vh–220vh track drives continuous 3D garment movement, rotation, colorway shifts (Pink, Lemon, Chalk White), macro zoom, and natural release.
  - *Path B (Direct Shopping Bypass):* Dedicated 50–70px high navigation strip immediately below the hero provides instant bypass to `#storefront-content` without requiring animation completion.
- **Fabric Realism & PBR Shading:** Soft matte woven twill fabric specification (`roughness: 0.82`, `metalness: 0.03`, `envMapIntensity: 0.35`) eliminating glossy plastic reflections while preserving high-definition normal-mapped creases, seams, and collar clasps.
- **Model Scale & Camera Framing:** Calibrated camera distance (`position: [0, 0, 5.2]`, `fov: 42`) and desktop model scale (`scale: 1.65` base, `2.45` macro) maintaining garment width within 35–45% of viewport width with zero sleeve/collar clipping and separate non-colliding typography zones.
- **Preload & Photographic Fallback:** Immediate high-resolution garment photography poster displayed during asset hydration, fading seamlessly once Three.js canvas reports ready.
- **Reduced Motion & WebGL Fallback:** Complete static single-screen campaign hero displayed on devices requesting reduced motion or lacking WebGL support, with zero oversized scroll track.

#### Verified 9-Checkpoint Matrix

| Checkpoint | Progress | Garment Pose & Staging | Colorway | Visual Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **CP-01** | **0%** | Front 3/4 angle, left offset ($X = -1.35$), stable baseline | Signature Pink (`#F43F91`) | [checkpoint-0.png](assets/screenshots/checkpoint-0.png) |
| **CP-02** | **10%** | Anticipation wind-up, subtle reverse nudge, Stage 1 typography | Signature Pink (`#F43F91`) | [checkpoint-10.png](assets/screenshots/checkpoint-10.png) |
| **CP-03** | **25%** | Kinetic arc sweep across screen, 90° profile rotation | Signature Pink (`#F43F91`) | [checkpoint-25.png](assets/screenshots/checkpoint-25.png) |
| **CP-04** | **40%** | 180° rotation displaying rear drape, raglan seams, and twill weave | Transitional Tint | [checkpoint-40.png](assets/screenshots/checkpoint-40.png) |
| **CP-05** | **50%** | Right settling ($X = +1.0$), Lemon colorway shift with warm wash | Lemon Yellow (`#FFE51A`) | [checkpoint-50.png](assets/screenshots/checkpoint-50.png) |
| **CP-06** | **60%** | Architectural silhouette, 3/4 front rotation, subtle vertical arc | Lemon Yellow (`#FFE51A`) | [checkpoint-60.png](assets/screenshots/checkpoint-60.png) |
| **CP-07** | **75%** | Centered macro zoom ($X = 0, \text{scale} = 2.45$) on zip & collar clasp | Crisp Chalk White (`#FFFFFF`) | [checkpoint-75.png](assets/screenshots/checkpoint-75.png) |
| **CP-08** | **90%** | De-escalation zoom returning toward hero proportion | Crisp Chalk White (`#FFFFFF`) | [checkpoint-90.png](assets/screenshots/checkpoint-90.png) |
| **CP-09** | **100%** | Collection finale composition releasing smoothly into storefront | Full Spectrum | [checkpoint-100.png](assets/screenshots/checkpoint-100.png) |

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
| `REQ-HERO-01` | Signature 3D Fashion Hero & Motion System (10 Principles) | Playwright E2E (`storefront.spec.ts:32-72`) | **VERIFIED (100%)** |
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
