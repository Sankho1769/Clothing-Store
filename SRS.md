# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## ZEQUEE — INTERNATIONAL FASHION E-COMMERCE PLATFORM
### Document ID: `SRS-ZKQ-2026-V6.0`
### Status: FRONTEND FROZEN • SYSTEM NAME: ZEQUEE • PRODUCTION BACKEND SPECIFICATION

---

![System Architecture](assets/system-architecture.svg)

---

## 1. INTRODUCTION

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the complete functional, architectural, security, and verification requirements for the **Zequee** International Fashion E-Commerce Platform (operating storefront under the approved editorial brand identity Pink & Lemon).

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

### `REQ-HERO-01`: Signature Seven-Stage Cinematic Fashion Runway & Motion Design System
- **Positioning & Integration:** The refined 2.5D cinematic runway experience is integrated directly into the homepage hero as the signature visual identity of Pink & Lemon across Women, Men, and Kids.
- **Seven-Stage Cinematic Sequence:** Configured in `SEVEN_CAMPAIGNS` in `src/components/hero/CinematicFashionHero.tsx`:
  1. *Stage 1 (01 / 07 — Left)*: "The Evening Atelier" (Women's Partywear) — *Midnight Glamour. Unmatched Grace.* Golden bokeh, champagne light. Direct CTA: "Shop Partywear" (`/shop?category=dresses&department=women`).
  2. *Stage 2 (02 / 07 — Right)*: "The Sartorial Lounge" (Men's Formalwear) — *Dress to Impress. Tailored Distinction.* Mahogany louvers, warm ambient sconces. Direct CTA: "Shop Formalwear" (`/shop?category=tailoring&department=men`).
  3. *Stage 3 (03 / 07 — Left)*: "The Movement Studio" (Women's Activewear) — *Power in Motion. Dynamic Grace.* Modern studio window frames, neon pink/lemon motion lines. Direct CTA: "Shop Activewear" (`/shop?category=outerwear&department=women`).
  4. *Stage 4 (04 / 07 — Right)*: "Urban Contemporary" (Men's Streetwear) — *Street Sophistication. Style Without Rules.* Architectural concrete loft, shadows, lemon tags. Direct CTA: "Shop Streetwear" (`/shop?category=outerwear&department=men`).
  5. *Stage 5 (05 / 07 — Left)*: "The Executive Suite" (Women's Formalwear) — *Modern Authority. Everyday Elegance.* Limestone columns, brass lines, executive warmth. Direct CTA: "Shop Blazers" (`/shop?category=tailoring&department=women`).
  6. *Stage 6 (06 / 07 — Right)*: "The Alpine Edit" (Winterwear) — *Winter Warmth. Elevated Resilience.* Soft drifting snowflakes, frosted blue alpine mist. Direct CTA: "Shop Outerwear" (`/shop?category=outerwear`).
  7. *Stage 7 (07 / 07 — Left)*: "The Kids Edit" (Kids' Fashion) — *Little Explorers. Big Style.* Playful adventure environment: Lemon Yellow, Navy Blue, Soft Pink, Warm White, playground arches, floating clouds, and colorful stepping dots. Supporting statement: "Big adventures begin with little moments." Direct CTA: "Shop Kids" (`/kids`).
- **Alternating Staging Hierarchy:** Staggered Left/Right spatial zoning guarantees zero overlap between models and typography across all screen resolutions.
- **Winter-to-Kids Transition (Stage 6 → Stage 7):** Winter model exits right, snowfall fades out, background morphs into warm Lemon and Pink, and children enter on the left with subtle energetic anticipation.
- **Natural Release to Homepage:** After Stage 7, smooth progression continues directly into `#storefront-content` and the full commercial shopping catalog.
- **Immediate Shopping Bypass (`REQ-HERO-02`):** In-hero shortcut button and the dedicated `SkipToShoppingStrip` immediately beneath the hero guarantee instant one-click bypass directly to `#storefront-content`.
- **Sticky Track Stacking Context (`REQ-RESP-02`):** Body and parent containers utilize `overflow-x: clip` rather than `overflow-x: hidden`, preventing ancestor scroll container boundaries from canceling `position: sticky`, ensuring the hero stage stays pinned to `top: 0` for the entire 240vh scroll duration across all viewports.
- **Catalogue Representational Integrity (`REQ-COMMERCE-02`):** Enforces 100% unique primary photography across all 36 luxury products with zero duplication. Alternate gallery angles are generated via deterministic focal-point crops (`fp-x=0.5, fp-y=0.32` and `0.68`) of that *same* garment, verified by unit test assertions.

### `REQ-3D-DEV-01`: Development-Only 3D Garment Verification Lab (`/dev-garments`)
- Standalone client inspection tool allowing independent verification of each 3D garment archetype before runtime stage composition.
- Supports 5 fixed angle inspection checkpoints: Front (0°), 3/4 (45°), Side (90°), Back (180°), Side (270°).
- Interactive material testing: Live colorway swatches, roughness/metalness sliders, and wireframe toggle.
- Diagnostic telemetry: Real-time display of vertex count, triangle count, physical bounding box dimensions (W×H×D in meters), and asset load latency.
- **Permanent Scene Graph Architecture:** All 5 models are preloaded at module startup and kept mounted in the scene graph with visibility culling (`useFrame`), eliminating `<React.Suspense>` unmounting stalls during continuous scrolling.
- **Continuous Opacity Crossfade Matrix:** Rotation-matched continuous opacity crossfading ($\sum \alpha = 1.0$) between adjacent models with zero vertex interpolation distortion.
- **The 20 Professional Design & Usability Principles:** Defined in `src/lib/motion/motion-tokens.ts`:
  1. *Squash & Stretch (A01)*: Physical volume preservation ($\text{scale}_{XZ} = \frac{1}{\sqrt{\text{scale}_Y}}$).
  2. *Anticipation (A02)*: Subtle reverse wind-up preceding major sweeps.
  3. *Staging (A03)*: Left-zone 3D turntable ($X \approx -1.35$), Right-zone typography (`col-span-6 col-start-7`); 35–45% viewport width scale.
  4. *Pose to Pose (A04)*: Declarative keyframes across 5 discrete progression stages with spline interpolation.
  5. *Follow Through (A05)*: Rotational settling lag behind scroll velocity (`rotDeltaY * 0.06`).
  6. *Slow In, Slow Out (A06)*: Framerate-independent lerp damping (`factor = Math.min(delta * 7.5, 0.38)`).
  7. *Moving in Arcs (A07)*: Sinusoidal parametric path trajectories ($Y = \sin(t \cdot \pi) \cdot 0.1$).
  8. *Secondary Action (A08)*: Coordinated typography reveals, dynamic stage wash backgrounds, and contact shadow drift.
  9. *Snappy Timing (A09)*: Sub-150ms direct UI response; instant look switcher pill jumps.
  10. *Exaggerated Feedback (A10)*: Restrained confirmation on bag add, wishlist toggle, and color selection.
  11. *Postel's Law (U01)*: Typo tolerance (`COMMON_TYPOS`), synonym expansion (`CLOTHING_SYNONYMS`), whitespace trimming, international phone normalization.
  12. *Bigger Hit Areas (U02)*: All interactive controls $\ge 44\text{–}48\text{px}$ touch targets (WCAG 2.2 AA 2.5.8) with visible focus indicators.
  13. *Doherty Threshold (U03)*: System feedback <400ms, optimistic cart updates, skeleton loaders, `aria-live="polite"` feedback.
  14. *Fitts's Law (U04)*: Mobile sticky bottom purchase bar (`lg:hidden fixed bottom-0`), generous `SKIP TO SHOPPING` shortcut strip.
  15. *Frequency of Use (U05)*: Commercial actions (Shop, Search, Bag, Wishlist) prioritized with prominent visual weight.
  16. *Hick's Law (U06)*: Curated 5-stage runway, chunked department navigation, collapsible facet filter drawer.
  17. *Jakob's Law (U07)*: Familiar luxury conventions: right slide-over cart drawer, modal quick view, `⌘K` search palette.
  18. *Miller's Law (U08)*: Chunked information architecture ($7 \pm 2$ items: 4 distinct PDP accordions, 5 runway looks, chunked filters).
  19. *Solid Drawing in 3D (U09)*: Composite clothing geometries (jacket+trousers, hoodie+jeans), PBR fabric shaders, contact shadows.
  20. *Overall Appeal (U10)*: Signature Pink & Lemon luxury palette, high contrast, zero fabricated customer reviews.

#### The 20 Principles Traceability & Implementation Matrix

| # | Principle | Applicable Components | Previous Defect | Implemented Solution | Source Files | Verification Method & Result |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A01** | Squash & Stretch | 3D Hero, Bag CTA, Wishlist | Rigid, unnatural garment acceleration | Volumetric preservation and spring microinteraction feedback | `motion-tokens.ts`, `Signature3DScene.tsx` | Vitest unit tests (PASS) |
| **A02** | Anticipation | 3D Hero Turntable | Abrupt translation jumps during scroll | 10% progress reverse wind-up rotation prior to sweeping across viewport | `motion-tokens.ts`, `Signature3DFashionHero.tsx` | `check-multi-garment-hero.mjs` (PASS) |
| **A03** | Staging the Focus | 3D Hero Stage | 3D model colliding with editorial headline text | Permanent Left-Zone turntable ($X \approx -1.35$), Right-Zone typography (`col-span-6 col-start-7`) | `Signature3DFashionHero.tsx`, `motion-tokens.ts` | 19 Viewports Audit (PASS) |
| **A04** | Pose to Pose | 5 Runway Stages | Unpredictable intermediate garment orientations | Deterministic 5-stage runway pose keyframes with smooth spline interpolation | `motion-tokens.ts` | Stage transition check (PASS) |
| **A05** | Follow Through | 3D Turntable, Slide Drawers | Robotic stops when scrolling ceases | Rotational settling damping (`rotDeltaY * 0.06`) and drawer spring settling | `Signature3DScene.tsx`, `BagDrawer.tsx` | Settling audit (PASS) |
| **A06** | Slow In / Slow Out | 3D Camera, Hero Transitions | Linear, jarring transitions | Framerate-independent lerp damping (`delta * 7.5`) and smoothstep cubic curves | `motion-tokens.ts` | 60fps smooth profile (PASS) |
| **A07** | Moving in Arcs | 3D Garment Path | Straight robotic linear translations | Sinusoidal trajectory offsets ($Y = \sin(t \cdot \pi) \cdot 0.1$) for curved motion | `motion-tokens.ts` | Continuous arc sweep (PASS) |
| **A08** | Secondary Action | Editorial Text, Hero Background | Isolated garment without atmospheric continuity | Coordinated typography reveals, dynamic stage wash backgrounds, drifting shadow | `Signature3DFashionHero.tsx` | Visual evidence gallery (PASS) |
| **A09** | Snappy Timing | UI Buttons, Swatches, Drawers | Perceived sluggishness on interactions | Sub-150ms microinteractions, 250ms dropdowns, 320ms drawer slide-overs | `motion-tokens.ts` | Interaction latency <80ms (PASS) |
| **A10** | Exaggerated Feedback | Bag Drawer, Wishlist, Swatches | Subdued, unnoticeable state changes | Visual confirmation pulse, scale bounce, and glowing active swatch ring | `ProductCard.tsx`, `ProductDetailClient.tsx` | Visual feedback audit (PASS) |
| **U01** | Postel's Law | Search Engine, Checkout Form | Failed search on common user typos; rigid phone input validation | `COMMON_TYPOS` map, `CLOTHING_SYNONYMS` expansion, Levenshtein fallback, phone normalization | `commerce-service.ts`, `CommandMenu.tsx`, `checkout/page.tsx` | 12/12 Vitest tests (PASS) |
| **U02** | Bigger Hit Areas | All Interactive Controls | Sub-44px icon buttons caused missed mobile taps | Strict $\ge 44\text{–}48\text{px}$ touch targets, visible focus indicators (`ring-2 ring-brand-pink`) | `Navbar.tsx`, `ShopClient.tsx`, `ProductCard.tsx`, `QuickViewModal.tsx` | WCAG 2.2 AA 2.5.8 audit (PASS) |
| **U03** | Doherty Threshold | Cart Drawer, Product Filters | Latency during cart updates caused duplicate clicks | Sub-150ms response, optimistic updates with rollback, `aria-live="polite"` feedback | `BagDrawer.tsx`, `ProductDetailClient.tsx` | Latency benchmarks <100ms (PASS) |
| **U04** | Fitts's Law | Mobile PDP, Hero Skip Strip | Primary purchase action below mobile fold; no fast exit from hero | Fixed bottom mobile purchase bar (`lg:hidden fixed bottom-0`), generous `SKIP TO SHOPPING` banner | `ProductDetailClient.tsx`, `SkipToShoppingStrip.tsx` | Mobile thumb-zone audit (PASS) |
| **U05** | Frequency of Use | Header Navbar, Shop Toolbar | Secondary links cluttered primary commercial paths | High-frequency actions (Shop, Search, Bag, Wishlist) visually prioritized | `Navbar.tsx`, `ShopClient.tsx` | Commercial hierarchy audit (PASS) |
| **U06** | Hick's Law | Filter Drawer, Checkout | Overwhelming filter choices, multi-step forms | 5 curated runway stages, chunked department filters, single-page simulated checkout | `ShopClient.tsx`, `checkout/page.tsx` | Decision tree audit (PASS) |
| **U07** | Jakob's Law | Cart Drawer, Quick View, Search | Unfamiliar navigation patterns confused users | Familiar luxury mental models: right slide-over cart, modal preview, `⌘K` command search | `BagDrawer.tsx`, `QuickViewModal.tsx`, `CommandMenu.tsx` | Playwright E2E 26/26 tests (PASS) |
| **U08** | Miller's Law | PDP Specifications, Filter Groups | Long monolithic specification lists | Chunked into $7 \pm 2$ items: 4 distinct PDP accordions, 5 runway looks, chunked filters | `ProductDetailClient.tsx`, `ShopClient.tsx` | Chunked IA audit (PASS) |
| **U09** | Solid Drawing in 3D | 3D Garment Geometries | Inaccurate proportions, lack of depth | Composite clothing geometry (jacket+trousers, hoodie+jeans), PBR fabric shaders, contact shadow | `Signature3DScene.tsx`, `public/models/` | `/dev-garments` telemetry audit (PASS) |
| **U10** | Overall Appeal | Brand Design System, Storefront | Inconsistent contrast, simulated reviews damaging trust | Signature Pink & Lemon luxury palette, high contrast, 100% removal of fabricated reviews | `globals.css`, `tailwind.config.ts`, `src/components/home/` | Storefront visual integrity audit (PASS) |
- **Two Distinct Interaction Paths:**
  - *Path A (Creative Exploration):* Natural, reversible browser scrolling through a bounded 220vh track drives continuous 3D garment movement, rotation, stage transitions, and natural storefront release.
  - *Path B (Direct Shopping Bypass):* Dedicated 50–70px high navigation strip immediately below the hero provides instant bypass to `#storefront-content` without requiring animation completion.

#### Verified 5-Stage Multi-Garment Runway Matrix

| Stage | Progress | Active Subject | Category & Department | Direct CTA | Evidence File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Stage 1** | **0% – 20%** | Contemporary Tailored Blazer | Women's Tailoring | [Shop Blazers](/shop?category=tailoring&department=women) | [multi-garment-01-blazer.png](assets/screenshots/multi-garment-01-blazer.png) |
| **Stage 2** | **20% – 40%** | Sartorial Formal Trench Coat | Men's Suiting | [Shop Formalwear](/shop?category=tailoring&department=men) | [multi-garment-02-formal.png](assets/screenshots/multi-garment-02-formal.png) |
| **Stage 3** | **40% – 60%** | Silk Evening Gown & Party Dress | Women's Dresses | [Shop Party Dresses](/shop?category=dresses&department=women) | [multi-garment-03-party-dress.png](assets/screenshots/multi-garment-03-party-dress.png) |
| **Stage 4** | **60% – 80%** | Heavyweight Streetwear Hoodie | Contemporary Outerwear | [Shop Streetwear](/shop?category=outerwear) | [multi-garment-04-streetwear.png](assets/screenshots/multi-garment-04-streetwear.png) |
| **Stage 5** | **80% – 100%** | Junior Playwear & Kids Fashion | Junior Atelier & Family | [Shop Kids](/shop?department=kids) + [Women](/women) + [Men](/men) | [multi-garment-05-kids.png](assets/screenshots/multi-garment-05-kids.png) |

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
| `REQ-HERO-01` | Signature 3D Fashion Hero & The 20 Principles (Animation & Commercial UX/UI) | Playwright E2E (`storefront.spec.ts:32-72`) | **VERIFIED (100%)** |
| `REQ-HERO-02` | Left-Zone Co-located Fallback Hierarchy & Context Loss Recovery | FrameRenderNotifier + ThreeErrorBoundary | **VERIFIED (100%)** |
| `REQ-RESP-02` | Sticky Track Stacking Context (`overflow-x: clip`) | Responsive Viewport Audit (`tests/responsive-audit.mjs`) | **VERIFIED (100%)** |
| `REQ-COMMERCE-02` | Catalogue Photography Representational Integrity (0 Duplicates) | Vitest (`tests/commerce-service.test.ts`) | **VERIFIED (100%)** |
| `REQ-3D-DEV-01` | Development 3D Garment Verification Lab (`/dev-garments`) | Playwright Verification (`tests/verify-all-dev-garments.mjs`) | **VERIFIED (100%)** |
| `REQ-VID-01` | Watch & Shop Video Carousel | Playwright E2E (`storefront.spec.ts:207`) | **VERIFIED (100%)** |
| `REQ-SPLIT-01` | Alternating Split Collection Campaigns | Automated Visual Capture (`split-campaign-one/two.png`) | **VERIFIED (100%)** |
| `REQ-REV-01` | Customer Review Architecture (Zero Fabricated Reviews on Live Pages) | Playwright E2E (`storefront.spec.ts:227`) | **VERIFIED (100%)** |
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

---

## 5. PRODUCTION BACKEND SYSTEM REQUIREMENTS (PHASE 3)

### `REQ-BKND-01`: Medusa v2 Modular Monolith Commerce Server
- **Framework:** Medusa.js v2 running Node.js / TypeScript.
- **Modularity:** Isolated modules for Auth, Cart, Customer, Fulfillment, Inventory, Order, Payment, Pricing, Product, and Promotion.
- **API Boundary:** RESTful JSON API documented via OpenAPI / Swagger specification with auto-generated TypeScript SDK for the Next.js storefront.

### `REQ-BKND-02`: PostgreSQL Relational Schema & Concurrency Isolation
- **RDBMS:** PostgreSQL 16 with strict foreign keys, cascade delete guards, and composite B-tree indexes on `(product_id, sku)`, `(cart_id, completed_at)`, and `(order_id, status)`.
- **Atomic Concurrency Control:** Inventory reservation executed via row-level locking (`SELECT ... FOR UPDATE`) or atomic conditional arithmetic (`stocked_quantity - reserved_quantity >= :qty`) to prevent overselling.

### `REQ-BKND-03`: Redis 7 Distributed Locking & Event Bus
- **Engine:** Redis 7 utilizing Redis Sentinel / Cluster for high availability.
- **Distributed Locks:** Redlock algorithm for cross-process checkout mutex locks (15-minute lease duration).
- **Event Bus:** BullMQ message queues for asynchronous fulfillment dispatch, customer notifications, and invoice generation.

### `REQ-BKND-04`: S3-Compatible Media Asset Pipeline
- **Object Store:** AWS S3 or Cloudflare R2 with global Cloudflare CDN distribution.
- **Asset Access:** Presigned upload URLs generated server-side for admin image uploads; public CDN caching headers (`Cache-Control: public, max-age=31536000, immutable`) for all optimized apparel assets.

### `REQ-BKND-05`: Authentication & Role-Based Access Control (RBAC)
- **Password Security:** Scrypt hashing ($N=16384, r=8, p=1$) adhering to Medusa v2 emailpass authentication standard with minimum 16-byte cryptographically secure random salt and timing-safe equality verification (`crypto.timingSafeEqual`).
- **Session Architecture:** Secure HTTP-only `SameSite=Strict` session cookie (`zequee_session`) preventing client-side script access and CSRF exposure.
- **Administrative Roles:** Granular RBAC (`admin`, `merchandiser`, `fulfillment_operator`, `customer_support`) paired with database least-privilege roles (`zequee_app`, `zequee_migrator`, `zequee_worker`).

### `REQ-BKND-06`: International DDP Taxation & Multi-Currency Engine
- **Pricing:** Multi-currency price lists supporting USD, EUR, GBP, JPY, CAD, AUD with minor-unit storage (integer cents).
- **Delivered Duty Paid (DDP):** Integration with Stripe Tax / Avalara for automatic VAT/customs calculation with zero customer doorstep surprises.
- **Carrier Rates:** DHL Express live rate quoting and label generation via XML/REST API.

### `REQ-BKND-07`: Payment Gateway Integration & Webhook Security
- **PCI-DSS SAQ-A Compliance:** Hosted Stripe Elements / Apple Pay client-side tokenization with zero cardholder data touching application servers.
- **Webhook Integrity:** Server-side raw body signature verification (`stripe-signature` header) with replay attack timestamp tolerance (max 300s).
- **Idempotency:** Enforces `Idempotency-Key` header on all order creation and capture endpoints, backed by unique database index and 24-hour expiration TTL in `commerce.idempotency_record`.

### `REQ-BKND-08`: Supabase Production Database, Least Privilege & Schema Isolation
- **Infrastructure:** Supabase PostgreSQL 16 with Supavisor transaction-mode connection pooler on Port 6543 (prepared statement caching disabled) and direct connection on Port 5432 reserved exclusively for DDL migrations. Certificate-verified TLS required (`sslmode=verify-full`).
- **Schema Isolation & Server-Side Access:** All commerce tables reside in isolated `commerce` schema. PostgREST public access is strictly revoked (`REVOKE ALL ON SCHEMA commerce FROM anon, authenticated`). Supabase Data API is disabled by default, ensuring all client traffic routes strictly through authenticated server-side Next.js API endpoints.
- **Least-Privilege Roles:** Dedicated database roles `zequee_app` (DML only), `zequee_migrator` (DDL only), and `zequee_worker` (background tasks).
- **Immutable Audit Logging:** `commerce.audit_log` with trigger `trg_prevent_audit_log_modification` raising exceptions on UPDATE or DELETE.
- **Inventory Concurrency:** Relational check constraint `chk_positive_available` and atomic reservation function `commerce.reserve_inventory_atomic` guaranteeing single authority and zero overselling.
- **Object Storage:** Supabase Storage S3-compatible API endpoint (`/storage/v1/s3`) with SigV4 authentication, public `product-media` bucket, and private `secure-attachments` bucket with 15-minute presigned URLs.

### `REQ-BKND-09`: 10,000 Concurrent Active User Scalability & Query Amplification
- **Capacity Target:** Support 10,000 concurrent active users performing shopping operations (70% browsing, 15% search, 10% cart, 5% checkout).
- **Query Amplification:** Dynamically accounts for 3 to 8 internal queries per request, yielding peak origin database load of 2,400–4,000 queries/second.
- **Connection Budget:** Maximum 50 backend connections from Supavisor to PostgreSQL, supporting up to 2,000 pooled client connections with sub-15ms query execution.
- **Performance Targets:** Browsing API p95 $\le 300\text{ms}$; Cart API p95 $\le 500\text{ms}$; Internal Checkout p95 $\le 1000\text{ms}$; HTTP 5xx error rate $< 0.1\%$; zero overselling under race conditions.
- **Load Test Validation:** Validated via staged k6 load testing suite (`tests/load/k6-10k-user-workload.js`).
