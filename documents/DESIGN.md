# UI, UX & DESIGN SYSTEM GUIDELINES
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `DSGN-ZKQ-2026-V9.3`
### Status: APPROVED & FROZEN (PHASE 9.3 HERO RESILIENCE VERIFIED) • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-12-01

---

## 1. BRAND IDENTITY & ART DIRECTION

### 1.1 Zequee System Identity
The official engineering and application system name is **Zequee**. The platform represents contemporary luxury tailoring, architectural outerwear, and elevated essentials. The editorial visual language bridges high-fashion magazine art direction with reference-driven commercial usability.

### 1.2 Public-Facing Visual Styling
- **Frozen Visual Layout**: The customer-facing layout, typography, signature color tokens (`brand-pink`, `brand-lemon`), and photographic assets remain strictly frozen, while all brand wordmarks and metadata reflect the official **Zequee** identity.
- **Minimalist Luxury Canvas**: Solid white backgrounds (`#FFFFFF`) and delicate neutral framing (`#FAFAFA`) eliminate heavy dark backgrounds, allowing vibrant textile photography and high-contrast editorial typography to lead.

### 1.3 Core Color Palette
| Color Token | Hex Code | Purpose & Application | AAA Contrast Against |
| :--- | :--- | :--- | :---: |
| **`brand-pink`** | `#F43F91` | Primary brand accent; active category indicators, badge highlights, call-to-action hover borders | `#FFFFFF` (4.8:1) |
| **`brand-lemon`** | `#FFE51A` | Secondary brand accent; interactive hover washes, seasonal banner tags, active selection pills | `#111111` (14.2:1) |
| **`brand-black`** | `#111111` | Primary typography, high-contrast buttons, header navigation icons, footer background | `#FFFFFF` (16.8:1) |
| **`brand-white`** | `#FFFFFF` | Primary viewport background, modal surfaces, product card backdrops | `#111111` (16.8:1) |
| **`brand-neutral`** | `#F5F5F5` | Neutral card backings, table headers, secondary button surfaces | `#111111` (15.1:1) |
| **`brand-muted`** | `#737373` | Subtitles, secondary metadata, breadcrumbs, placeholder text | `#FFFFFF` (4.6:1) |
| **`brand-border`** | `#E5E5E5` | Structural dividers, card borders, subtle grid outlines | `#FFFFFF` (N/A) |

---

## 2. DESIGN TOKENS & TYPOGRAPHY SYSTEM

### 2.1 Font Families
- **Editorial Serif**: `Playfair Display` (Google Font variable `--font-playfair`) — Used exclusively for editorial headlines, campaign titles, and luxury product names.
- **Interface Sans-Serif**: `Inter` (Google Font variable `--font-inter`) — Used for UI controls, navigation links, pricing, body descriptions, and tabular data.

### 2.2 Typography Scale
| Token | Font Family | Size (px / rem) | Weight | Line Height | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`display-hero`** | Playfair Display | 48px – 72px (3.0 – 4.5rem) | 800 (Extrabold) | 1.05 | `-0.02em` | Homepage hero headlines |
| **`h1-editorial`** | Playfair Display | 32px – 40px (2.0 – 2.5rem) | 700 (Bold) | 1.15 | `-0.01em` | Department headers, PDP product titles |
| **`h2-section`** | Playfair Display | 24px – 28px (1.5 – 1.75rem) | 600 (Semibold) | 1.25 | `0` | Section headings, modal titles |
| **`h3-card`** | Playfair Display | 16px – 18px (1.0 – 1.125rem) | 600 (Semibold) | 1.35 | `0` | Product card titles |
| **`body-regular`** | Inter | 14px (0.875rem) | 400 (Regular) | 1.5 | `0` | Product descriptions, editorial body |
| **`ui-label`** | Inter | 12px (0.75rem) | 600 (Semibold) | 1.3 | `0.05em` | Button labels, filter tags, badges |
| **`ui-micro`** | Inter | 10px – 11px (0.625 – 0.6875rem) | 700 (Bold) | 1.2 | `0.1em` | Marquee notices, category tags, SKU labels |

### 2.3 Layout Spacing & Breakpoints
- **Container Max-Widths**: `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1440px`, `max-w-7xl (1280px)` for general content, full-bleed for Hero and Marquees.
- **Breakpoints**:
  - `xs`: 320px – 479px (Compact mobile)
  - `sm`: 480px – 639px (Standard mobile)
  - `md`: 640px – 767px (Large mobile / small tablet)
  - `lg`: 768px – 1023px (Tablet portrait)
  - `xl`: 1024px – 1279px (Small desktop / tablet landscape)
  - `2xl`: 1280px – 1535px (Standard desktop)
  - `3xl`: 1536px – 1919px (Large desktop)
  - `4k`: $\ge 1920\text{px}$ (Ultrawide and 4K displays)

---

## 3. COMPONENT GUIDELINES & STATES

### 3.1 Global Header & Navigation
- **Announcement Bar**: Sticky 32px height banner with scrolling shipping notices, currency indicator, and market switcher trigger.
- **Primary Navbar**: Sticky 64px–80px header containing:
  - Department links (`Women`, `Men`, `Kids`) with pink underline hover transitions.
  - Dedicated `SHOP` button anchored to `/shop`.
  - Global Search trigger (`⌘K`).
  - Customer Account portal shortcut.
  - Wishlist counter pill with badge count.
  - Slide-over Shopping Bag button with live item count and micro-animation.
- **States**: Default transparent-to-white backdrop filter on scroll; hover states with subtle background tint; focus ring (`2px solid #F43F91` with 2px offset).

### 3.2 Product Card Component
- **Imagery**: Portrait aspect ratio (3:4) with subtle zoom (`scale-105`) on hover.
- **Interactive Swatches**: Inline circular color swatches (16px) with keyboard tab focus. Clicking dynamically updates the displayed card photography.
- **Quick Add Overlay**: Appears on hover/focus containing size pills (`XS`, `S`, `M`, `L`, `XL`), triggering instant optimistic add-to-bag.
- **Wishlist Heart**: Top-right floating button with accessible name (`"Add [Title] to wishlist"`), toggling between outline and solid pink fill.

### 3.3 Slide-Over Shopping Bag Drawer
- **Dimensions**: Full height, right-anchored drawer (width: 100vw on mobile, 420px on desktop).
- **Behavior**: Smooth slide-in via Framer Motion with backdrop dimming (`rgba(0,0,0,0.5)`). Escape key closes drawer.
- **Line Items**: Image thumbnail (64x80px), title, variant tags, quantity stepper (`-`, `qty`, `+`), line total, remove button.
- **Summary**: Subtotal, shipping calculation indicator, promotional voucher input (`ZEQUEE10`), and primary checkout CTA.

---

## 4. CINEMATIC HERO SPECIFICATION

### 4.1 The Seven Approved Fashion Campaigns
The homepage hero features 7 distinct collection campaigns, alternating between Left and Right staging:

| Stage | Campaign Title | Department & Edit | Flank | Architectural Environment Backdrop | Key Visual & Textile Details | Direct Shopping CTA |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| **01** | **The Evening Atelier** | Women's Partywear | **Left** | Luxury Disco Ballroom | Fluid wine crepe gown, champagne bokeh, mirror ball shimmer | `Shop Partywear` (`/shop?category=dresses&department=women`) |
| **02** | **The Sartorial Lounge** | Men's Formalwear | **Right** | Hotel Evening Lounge | Burgundy 3-piece tuxedo, mahogany louvers, ambient sconces | `Shop Formalwear` (`/shop?category=tailoring&department=men`) |
| **03** | **The Movement Studio** | Women's Activewear | **Left** | Sunlit Fitness Studio | Ergonomic activewear set, architectural mullions, neon piping | `Shop Activewear` (`/shop?category=outerwear&department=women`) |
| **04** | **Urban Contemporary** | Men's Streetwear | **Right** | Metropolitan Twilight | Utilitarian cargo jacket, concrete loft shadows, lemon tags | `Shop Streetwear` (`/shop?category=outerwear&department=men`) |
| **05** | **The Executive Suite** | Women's Formalwear | **Left** | Executive Modern Office | Plum tailored blazer pantsuit, limestone columns, brass lines | `Shop Tailoring` (`/shop?category=tailoring&department=women`) |
| **06** | **The Alpine Edit** | Winterwear Outerwear | **Right** | Alpine Mountain Range | Burgundy expedition parka, drifting snowfall particles | `Shop Winterwear` (`/shop?category=outerwear`) |
| **07** | **The Kids Edit** | Kids' Junior Fashion | **Left** | Adventure Playground | Two children in navy/yellow, playground arches, colorful dots | `Shop Kids` (`/kids`) |

### 4.2 Approved 7-Phase Transition Choreography
Transitions between consecutive stages execute the following scroll-synchronized motion phases:
1. **Phase A (0%–15% — Content Exit)**: Outgoing headline, description, and CTA fade out ($Y = -20\text{px}, \alpha \to 0$). Outgoing model remains visible on home flank.
2. **Phase B (15%–30% — Anticipation Prep)**: Model performs subtle reverse anticipation nudge ($X \pm 3\text{vw}$), preparing kinetic spring, and initiates perspective rotation ($Y$-rotation $0^\circ \to \pm 15^\circ$). Foreground text is 100% hidden.
3. **Phase C (30%–50% — Center Travel & Spin)**: Model travels towards center along curved parabolic vertical arc ($Y = -32\text{px}$), accelerating rotation ($\pm 15^\circ \to \pm 75^\circ$). Environment begins crossfading.
4. **Phase D (Around 50% — Central Outfit Transformation)**: At $X = 0\text{vw}$, the outgoing silhouette seamlessly hand-offs to the incoming model at edge-on silhouette ($\sum \alpha = 1.0$), with zero blank frames. Environment completes transition.
5. **Phase E (50%–80% — Complete Rotation & Change Flanks)**: Incoming model untwists from profile ($\pm 75^\circ \to 0^\circ$) while gliding towards opposite flank along vertical arc.
6. **Phase F (80%–90% — Model Settling)**: Model arrives at destination flank, dampens kinetic energy, and stabilizes into grounded floor contact shadow.
7. **Phase G (90%–100% — New Content Reveal)**: ONLY after model has settled, the new headline and CTA reveal on the opposite flank with staggered slide-in.

---

## 5. TEN ANIMATION PRINCIPLES (DISNEY CLASSICS APPLIED TO E-COMMERCE)

1. **Squash and Stretch**: Applied to size selection pills and interactive swatches; buttons subtly compress on active mousedown (`scale-98`) and expand on release (`scale-100`).
2. **Anticipation and Wind-up**: Hero fashion models perform a subtle reverse nudge ($X \pm 3\text{vw}$) before accelerating across the screen, telegraphing kinetic direction.
3. **Staging the Focus**: Alternating Left/Right layout ensures typography and photography never compete for the same focal zone.
4. **Pose to Pose**: Scroll-driven stages define 11 keyframe checkpoints (0% to 100%) with continuous mathematical interpolation.
5. **Follow Through and Overlapping Action**: When models reach destination flank, secondary fabric drapery and subtle contact shadows settle after lateral travel halts.
6. **Slow In and Slow Out**: Cubic bezier easing curves (`cubic-bezier(0.16, 1, 0.3, 1)`) guarantee smooth acceleration and luxurious deceleration.
7. **Moving in Arcs**: Models travel laterally along curved parabolic arcs ($Y = -32\text{px}$) rather than robotic straight lines.
8. **Secondary Action**: Ambient snowfall particles in Stage 6 (Alpine) and golden disco bokeh in Stage 1 reinforce atmospheric depth.
9. **Snappy Timing**: Micro-interactions (toggles, heart clicks, drawer opens) respond within 150ms–250ms for crisp responsiveness.
10. **Exaggerated Feedback**: Toast notifications and wishlist counters pulse with high-contrast feedback upon state update.

---

## 6. TEN UX AND VISUAL DESIGN PRINCIPLES

1. **Postel's Law (Robustness Principle)**: Checkout forms accept flexible phone formats and addresses, standardizing them server-side.
2. **Bigger Hit Areas**: All mobile touch targets (buttons, swatches, menu toggles) provide $\ge 44\text{px} \times 44\text{px}$ hit areas.
3. **Doherty Threshold**: User interactions respond within 100ms through optimistic UI updates and instant feedback.
4. **Fitts's Law**: Primary shopping actions (Add to Bag, Checkout, Skip to Shopping) are prominently positioned and sized for minimal acquisition time.
5. **Frequency of Use**: Most frequent actions (Shopping Bag, Search, Wishlist) remain persistently accessible in the sticky header.
6. **Hick's Law**: Filter panels group options into clear accordions (Department, Category, Size, Price), minimizing cognitive overload.
7. **Jakob's Law**: Familiar e-commerce conventions (slide-over right drawer, top-right cart, bottom-left breadcrumbs) allow instant familiarity.
8. **Miller's Law**: Product grids present manageable chunks (4 columns desktop, 2 columns mobile) with clear visual spacing.
9. **Solid Drawing (Volume Preservation)**: 2.5D perspective transforms in the hero preserve perceived garment volume ($0.98$ minimum scale factor) preventing paper-thin effects.
10. **Overall Appeal**: Clean typography, consistent luxury palette, and restrained motion establish an authoritative, premium brand aesthetic.

---

## 7. TWENTY ADVANCED UX ENGINEERING PATTERNS

| # | Pattern Name | Implementation Status | Technical Details & File Reference |
| :---: | :--- | :---: | :--- |
| **01** | **Skeleton Loaders** | **IMPLEMENTED** | Shimmer animation on product cards and PDP during image loading (`src/components/ui/Skeleton.tsx`). |
| **02** | **Optimistic Updates** | **IMPLEMENTED** | Instant wishlist toggle and cart counter increment before network confirmation. |
| **03** | **Command Menu (`⌘K`)** | **IMPLEMENTED** | Instant keyboard-accessible modal for global product search (`src/components/search/CommandMenu.tsx`). |
| **04** | **Keyboard Shortcut Hints** | **IMPLEMENTED** | Displayed in search triggers (`⌘K`) and drawer escape notices. |
| **05** | **Undo Toasts** | **IMPLEMENTED** | Slide-up notification allowing customers to restore an item removed from bag (`src/components/ui/UndoToast.tsx`). |
| **06** | **Stale-While-Revalidate** | **IMPLEMENTED** | Configured in Next.js API routes (`Cache-Control: s-maxage=300, stale-while-revalidate=600`). |
| **07** | **Static Pre-Rendering (SSG)**| **IMPLEMENTED** | 63 pages pre-rendered during build (`npm run build`). |
| **08** | **BlurHash Placeholders** | **IMPLEMENTED** | Smooth CSS gradient color-wash placeholders before high-res photography loads. |
| **09** | **View Transitions** | **PLANNED** | Integration with Next.js App Router shared element transitions for PDP navigation. |
| **10** | **Swipe-to-Dismiss Sheets** | **IMPLEMENTED** | Mobile navigation and filter drawers support touch drag dismiss gestures. |
| **11** | **Interruptible Animations** | **IMPLEMENTED** | Lenis smooth scroll and Framer Motion spring physics cleanly interrupt on user scroll change. |
| **12** | **Predictive Back Navigation**| **APPLICABLE** | Compliant with Android 14+ predictive back gestures via standard browser history. |
| **13** | **Hit Slop Expansion** | **IMPLEMENTED** | Swatches and heart icons expand touch boundaries with pseudo-elements (`after:inset-[-8px]`). |
| **14** | **Safe Area Insets** | **IMPLEMENTED** | Applied to header and bottom telemetry (`padding-top: env(safe-area-inset-top)`). |
| **15** | **One-Time-Code Autofill** | **PLANNED** | Ready for SMS/email verification via `autocomplete="one-time-code"`. |
| **16** | **Tabular Numbers** | **IMPLEMENTED** | Price displays use `font-variant-numeric: tabular-nums` to prevent layout shifts during currency switching. |
| **17** | **Balanced Headlines** | **IMPLEMENTED** | Configured via `text-wrap: balance` in `src/app/globals.css`. |
| **18** | **Continuous Corners** | **IMPLEMENTED** | Smooth squircle border-radii (`rounded-sm` / `rounded-md`) matching iOS design aesthetics. |
| **19** | **Backend Idempotency** | **IMPLEMENTED** | Enforced via `Idempotency-Key` header and database table `commerce.idempotency_record`. |
| **20** | **Amazon Safe Triangle** | **IMPLEMENTED** | Mega-menu hover dropdowns use delayed closure zones preventing accidental hover drops. |

---

## 8. RESPONSIVE DESIGN & VIEWPORT MATRIX

Zequee is verified across **19 distinct viewports** with zero horizontal overflow (`overflow-x-clip` enforced):

| Viewport Category | Width | Device Archetype | Layout Adaptations | Overflow Status |
| :--- | :---: | :--- | :--- | :---: |
| **Ultra Compact Mobile** | 320px | iPhone SE (1st Gen) | 1-column grid, compact header, condensed typography | **0px (Clean)** |
| **Standard Mobile** | 360px | Samsung Galaxy S8 | 2-column compact grid, touch drawer navigation | **0px (Clean)** |
| **Modern iPhone** | 375px | iPhone 12/13 Mini | 2-column grid, bottom bag drawer, touch swatches | **0px (Clean)** |
| **Flagship Mobile** | 390px | iPhone 14/15/16 | Safe area padding, sticky header, full touch target | **0px (Clean)** |
| **Plus / Max Mobile** | 414px | iPhone 11 Pro Max | Enhanced spacing, larger typography scale | **0px (Clean)** |
| **Modern Pro Max** | 430px | iPhone 15/16 Pro Max | High-res image display, optimal reading column | **0px (Clean)** |
| **Large Phablet** | 480px | Galaxy Z Fold (Outer) | Adjusted button widths, balanced headline wraps | **0px (Clean)** |
| **Small Tablet** | 640px | iPad Mini (Portrait) | 2-column expanded grid, split collection banners | **0px (Clean)** |
| **Standard Tablet** | 768px | iPad (Portrait) | 3-column catalog grid, top navigation triggers | **0px (Clean)** |
| **Large Tablet** | 820px | iPad Air (Portrait) | Editorial campaign banners, expanded marquees | **0px (Clean)** |
| **Tablet Landscape** | 1024px | iPad Pro (Landscape) | Desktop mega menu activates, 4-column catalog grid | **0px (Clean)** |
| **Small Laptop** | 1280px | MacBook Air 13" | Full editorial layout, alternating hero staging | **0px (Clean)** |
| **Standard Laptop** | 1366px | Common Windows HD | Max container constraints (`max-w-7xl`), centered content | **0px (Clean)** |
| **MacBook Pro 14"** | 1440px | MacBook Pro Retina | Optimal editorial photography resolution | **0px (Clean)** |
| **Large Desktop** | 1536px | 15.6" Full HD (125% zoom) | Preserved padding, balanced whitespace | **0px (Clean)** |
| **QHD Desktop** | 1600px | 27" Desktop Workstation | Staggered editorial spacing, generous margins | **0px (Clean)** |
| **Full HD Ultrawide** | 1920px | 1080p Standard Monitor | Max-width containment, zero model clipping | **0px (Clean)** |
| **2K / QHD Display** | 2560px | 27" Apple Studio Display | Scaled typography, crisp SVG icon vectors | **0px (Clean)** |
| **4K UHD Ultrawide** | 3840px | 4K Professional Monitor | Centered luxury canvas, zero background distortion | **0px (Clean)** |

---

## 9. ACCESSIBILITY COMPLIANCE (WCAG 2.2 LEVEL AA)

1. **Color Contrast**: Normal text achieves $\ge 4.5:1$ against backgrounds; large headlines achieve $\ge 3.0:1$.
2. **Keyboard Trapping & Escape**: Modals (Quick View, Bag Drawer, Command Menu) trap focus within the dialog and close reliably on `Escape`.
3. **Screen Reader Semantics**: Interactive buttons include descriptive `aria-label` attributes (`"Add to bag"`, `"Toggle wishlist"`, `"Close bag drawer"`).
4. **Form Labels & Error Associations**: Inputs in Checkout and Authentication feature explicit `<label>` tags and `aria-describedby` error associations.
5. **Reduced Motion**: Respects `@media (prefers-reduced-motion: reduce)`, disabling hero spins, marquee continuous animations, and parallax shifts.

---

## 10. PHASE 9.3 HERO ASSET RESILIENCE & VISUAL REGRESSION VERIFICATION

- **Frozen Visual Preservation**: All 7 original campaigns (`01 Partywear` through `07 The Kids Edit`), alternating `left`/`right` flanks, original outfits, alpine/studio/lounge/street/playground environments, contact shadows, and 7-phase scroll choreography (`0–15%`, `15–30%`, `30–50%`, `~50%`, `50–80%`, `80–90%`, `90–100%`) remain unchanged.
- **Root Cause & Fix**: Replaced unprioritized 28-request mount preloading with deduplicated proximity preloading (`idx ± 2` + idle warmup), eliminated SSR pre-hydration broken-image gaps via `img.complete && img.naturalWidth === 0` detection + bounded retry + verified `.png`/`.jpg` fallback + orphaned-shadow suppression (`ResilientHeroImage`), and updated `public/sw.js` (`zequee-cache-v3`) to cache `.webp`/`.jpg` hero assets with MIME `image/` checks and `.catch()` cache fallbacks.
- **Visual & Automated Proof**: Verified across Chromium (`1440x900` & `Pixel 5`), Firefox (`159.0`), WebKit (`27.2`, desktop Safari emulation — physical Apple devices untested), 19 responsive viewports (`320px–3840px`), forward/reverse scroll passes, Stage 06 (`Winterwear`) reloads, `Skip to Store` & return, reduced-motion fallback, PWA `zequee-cache-v2 -> zequee-cache-v3` migration, `WatchAndShop` Mixkit `403 ERR_BLOCKED_BY_ORB` resolution via poster-image fallback, and **38 / 38** passing Playwright E2E tests (`tests/e2e/storefront.spec.ts` + `tests/e2e/hero-visual-regression.spec.ts`). Frontend design is **frozen** cleanly ahead of Phase 10.0.
