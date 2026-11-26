# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## PINK & LEMON — GLOBAL LUXURY FASHION PLATFORM
### Document ID: `PRD-PKLM-2026-V1.0`
### Author: Principal Product Designer & Senior Fashion Art Director

---

![Homepage Cinematic Wireframe](assets/homepage-cinematic-wireframe.svg)

---

## 1. EXECUTIVE SUMMARY & VISION

### 1.1 Executive Summary
**Pink & Lemon** is an international direct-to-consumer (D2C) luxury fashion platform delivering architectural tailoring, premium outerwear, and elevated essentials across **Men**, **Women**, and **Kids**. The digital flagship transcends conventional transactional e-commerce by fusing:
- **Zara-inspired editorial minimalism:** Stark typography, deliberate whitespace, art-directed campaign photography, and uncluttered browsing.
- **Apple-inspired interaction quality & product presentation:** Studio-lit interactive 3D WebGL garment inspection, fluid 60fps spring transitions, continuous squircle geometry, and tactile micro-interactions.
- **Enterprise-Grade Headless Engineering:** Next.js 15 App Router, React 19, TypeScript, Medusa.js 2.0 headless core, and PostgreSQL.
- **Global Inclusivity:** True multi-currency support, upfront duty disclosures, and international sizing conversions across 8 premier global markets.

### 1.2 Core Vision Statement
> *"To re-engineer luxury digital commerce into an uncompromised editorial gallery where technology exists purely to elevate the beauty, craft, and drape of fine garments."*

---

## 2. MARKET ANALYSIS & STRATEGIC BENCHMARKS

```text
       ┌────────────────────────────────────────────────────────────┐
       │                 LUXURY EDITORIAL DIGITAL LANDSCAPE        │
 HIGH  │                                                            │
       │                                   ★ PINK & LEMON           │
       │                                   (Zara Editorial +        │
E      │                                    Apple 3D Interactivity) │
D      │                                                            │
I      │      SSENSE                                                │
T      │      (Cult Minimalist)             JACQUEMUS               │
O      │                                    (Playful Luxury)        │
R      │                                                            │
I      │                                                            │
A      │                 ZARA                                       │
L      │                 (Editorial Fast-Fashion)                   │
       │                                                            │
       │      ASOS / SHEIN                  FARFETCH                │
 LOW   │      (Mass Discount / Cluttered)  (Marketplace Aggregator)│
       └────────────────────────────────────────────────────────────┘
              LOW                                          HIGH
                        INTERACTION FIDELITY & 3D INNOVATION
```

### 2.1 Strategic Differentiation Pillars
1. **Zero Vibe-Coding / Zero AI Clutter:** Unlike generic e-commerce templates that use random gradients, decorative neon blobs, and fake review badges, Pink & Lemon relies on pure architectural discipline, refined geometry, and genuine fashion art direction.
2. **Interactive 3D Garment Inspection (WebGL/R3F):** Bridges the digital sensory gap by enabling shoppers to rotate garments 360 degrees, inspect textile weaves under studio lighting, and understand drape prior to purchase.
3. **Frictionless Global Commerce:** Eliminates surprise import taxes at the doorstep by providing deterministic regional pricing and pre-calculated duties across 8 demonstration markets.

---

## 3. TARGET AUDIENCE & DETAILED USER PERSONAS

### Persona 1: The Contemporary Minimalist (Elena, 31)
- **Role & Location:** Senior Art Director, Milan / London.
- **Behavior:** Values architectural silhouettes, high-thread-count Mulberry silk, and unhurried editorial layouts. Browses primarily on iPhone 16 Pro and MacBook Pro.
- **Pain Point with Existing Sites:** Overwhelmed by flashing discount banners, aggressive countdown timers, and generic card-based layouts.
- **Pink & Lemon Solution:** Clean editorial storytelling, subtle Pink & Lemon accents, fluid swipe-to-dismiss sheets, and 60fps 3D garment inspection.

### Persona 2: The Global Cosmopolitan Professional (Marcus, 36)
- **Role & Location:** Technology Founder & Global Traveler, New York / Tokyo.
- **Behavior:** Seeks tailored wool trousers, poplin shirts, and structured trench coats that transition from boardrooms to evening galas.
- **Pain Point with Existing Sites:** Frustrated by inconsistent international sizing, hidden currency conversion markups, and clunky checkout forms.
- **Pink & Lemon Solution:** Dual US/UK/EU/JP size conversion chart on PDP, instantaneous `Cmd+K` command menu navigation, and transparent pricing in JPY and USD.

### Persona 3: The Conscious Design-Forward Parent (Priya, 34)
- **Role & Location:** Architectural Consultant, Mumbai / Singapore.
- **Behavior:** Purchases organic cotton apparel and durable playwear for children alongside high-end casualwear for herself.
- **Pain Point with Existing Sites:** Children's sections are often garish, cluttered, or difficult to filter by fabric safety.
- **Pink & Lemon Solution:** The dedicated "Kids' Atelier" featuring organic certifications, fabric hand-feel breakdowns, and multi-child cart organization.

---

## 4. BRAND IDENTITY & DESIGN SYSTEM GUIDELINES

![Brand Identity Palette](assets/brand-identity-palette.svg)

### 4.1 The Pink & Lemon Colour Philosophy
- **Pure White (`#FFFFFF`):** Dominates 80% of the visible viewport, serving as a clean gallery canvas.
- **Signature Pink (`#F43F91`):** Represents bold individuality, refined luxury, and brand recognition. Applied with precision on active CTAs, wishlist toggles, and logo accents.
- **Lemon Yellow (`#FFE51A`):** Injects sunshine, energy, and editorial contrast. Used selectively for campaign ribbons, active 3D controls, and announcement banners.
- **Ink Black (`#111111`):** Grounds typography, primary action buttons, and structural lines.
- **Soft Pink (`#FDD9E9`) & Soft Lemon (`#FFFBE6`):** Delicate pastel washes reserved for seasonal campaign backdrops and collection cards.

### 4.2 Typography Hierarchy
- **Editorial Display:** *Playfair Display* (Serif). Evokes luxury print publishing (Vogue, Harper's Bazaar). Applied to hero headlines, department entrances, and editorial lookbooks with `text-wrap: balance`.
- **Interface & Numeric:** *Inter* / *Neue Haas Grotesk* (Sans-serif). Crisp, high-legibility interface typography with `font-variant-numeric: tabular-nums` for prices and checkout line items.

---

## 5. COMPLETE PRODUCT TAXONOMY & SCOPE

The catalogue features 90+ comprehensively documented SKUs spanning three core departments:

```text
PINK & LEMON MERCHANDISING HIERARCHY
├── 1. WOMEN'S COLLECTION
│   ├── Outerwear (Silk Trench, Wool Overcoats, Tailored Blazers)
│   ├── Tops & Shirts (Silk Poplin, Drape Blouses, Asymmetric Tees)
│   ├── Dresses & Skirts (Column Silk Dresses, Pleated Midis)
│   ├── Trousers & Denim (Pleated Wide-Leg, Raw Japanese Denim)
│   └── Knitwear & Activewear (Cashmere Crews, Ribbed Seamless Sets)
├── 2. MEN'S COLLECTION
│   ├── Tailoring & Jackets (Unstructured Blazers, Trench Coats)
│   ├── Shirts & Polos (Egyptian Cotton Poplin, Merino Knit Polos)
│   ├── T-Shirts & Sweatshirts (Heavyweight 320gsm Organic Cotton)
│   ├── Trousers & Jeans (Pleated Wool Chinos, Selvedge Denim)
│   └── Knitwear & Leisure (Cashmere Hoodies, Structured Cardigans)
└── 3. KIDS' ATELIER
    ├── Junior Boys (Organic Cotton Tees, Chino Shorts, Windbreakers)
    ├── Junior Girls (Linen Sundresses, Knit Cardigans, Trench Minis)
    └── Babywear Essentials (100% GOTS Organic Rompers, Cashmere Booties)
```

---

## 6. USER JOURNEYS & EXPERIENCE WORKFLOWS

```mermaid
journey
    title International Luxury Fashion Shopping Journey
    section Discovery
      Land on Cinematic Homepage: 5: Shopper
      Inspect 3D Hero Garment: 5: Shopper
      Filter Women's Outerwear by Size & Color: 4: Shopper
    section Product Inspection
      Open Sculptural Silk Trench PDP: 5: Shopper
      Rotate Garment 360° in 3D WebGL: 5: Shopper
      Consult International Size Converter: 4: Shopper
    section Cart & Decision
      Select Size S / Signature Pink: 5: Shopper
      Add to Bag with Micro-Interaction Feedback: 5: Shopper
      Review Order Summary in Bag Drawer: 4: Shopper
    section Frictionless Checkout
      Open Distraction-Free Checkout: 5: Shopper
      Country-Specific Address & Duty Preview: 5: Shopper
      Simulate 3D Secure / Apple Pay: 5: Shopper
      Receive Instant Order Confirmation: 5: Shopper
```

---

## 7. DETAILED FUNCTIONAL REQUIREMENTS

### 7.1 Storefront & Browsing Experience
- **Cinematic Campaign Hero:** Video/WebGL hybrid hero showcasing the Spring/Summer collection with controlled camera transitions and subtle fabric motion.
- **Department Split Gateways:** Distinct, art-directed portals for Men, Women, and Kids with dedicated lookbook links.
- **Faceted Product Filter Bar:** Instant client-side filtering by Department, Category, Size, Colorway, Material, and Price. Maintains URL synchronization for shareable filtered views.

### 7.2 Interactive 3D Product Viewer (PDP)
- **Rotational Orbit:** 360-degree horizontal and vertical rotation constrained between 15° and 85° elevation to prevent disorienting camera angles.
- **Texture Detail Zoom:** Smooth zoom gesture enabling close inspection of weave textures and lemon-piped seam construction.
- **Static Photography Fallback:** One-click toggle allowing instant transition to multi-angle editorial 2D photography for accessibility and low-powered devices.

### 7.3 Shopping Bag & Wishlist
- **Optimistic State Management:** Instant quantity modifications and item deletions with automatic background server reconciliation.
- **Undo Toast Notification:** 6-second sticky notification providing an immediate *"UNDO"* action that restores removed items without data loss.
- **Demo Discount Code System:** Supports validation of demonstration promotion codes (e.g., `PINKLEMON10`, `FREESHIP`).

### 7.4 Checkout Experience
- **Simulated Demonstration Checkout:** Transparently collects shipping address, presents localized carrier options (DHL Express, FedEx International), and simulates payment confirmation.
- **Idempotency Protection:** Generates a unique UUID v4 token per checkout attempt, eliminating accidental duplicate orders.
- **Zero Real Payment Credentials:** Strictly prohibits entering real credit card details, displaying an explicit prototype notification banner.

---

## 8. NON-FUNCTIONAL REQUIREMENTS & ACCESSIBILITY

### 8.1 Performance Budgets
- **LCP:** $\le$ 2.5 seconds on fast 4G and broadband connections.
- **CLS:** $\le$ 0.1 layout shift guaranteed by locked skeleton dimensions.
- **INP:** $\le$ 200 ms for all interactive controls (size swatches, buttons, drawers).

### 8.2 Accessibility Standard (WCAG 2.2 AA)
- High-contrast visual indicators: minimum 4.5:1 ratio for normal text, 3:1 for large display titles.
- Focus rings with dual-tone contrast visible on dark and light backgrounds.
- Screen-reader compatibility: `aria-expanded`, `aria-controls`, and `aria-live` announcements across all dynamic drawers and cart state changes.

---

## 9. MULTI-PHASE PRODUCT ROADMAP

```text
PHASE 1: FRONTEND PROTOTYPE & DESIGN SYSTEM [CURRENT AUTHORIZED PHASE]
├── Design Tokens, Pink & Lemon Theme, Responsive System
├── Cinematic Editorial Homepage, Men/Women/Kids Catalogs
├── Interactive 3D WebGL Garment Viewer with Static Fallback
├── Resilient Shopping Bag, Wishlist, Filter Sync, Simulated Checkout
└── Comprehensive SDE Documentation, Test Suites, Visual Audit

PHASE 2: PWA & PERFORMANCE OPTIMIZATION
├── Web App Manifest, Service Worker Caching, Offline Catalogue
└── Advanced Micro-interactions, Touch Gestures, Lighthouse 98+

PHASE 3: HEADLESS COMMERCE BACKEND CORE
├── Medusa.js 2.0 Integration, PostgreSQL Schema, Redis Caching
└── Customer Auth (JWT/Sessions), Inventory Locking, Admin Dashboard

PHASE 4: LIVE PAYMENTS & FULFILMENT INTEGRATION
├── Stripe / Apple Pay / Klarna Integration, Webhook HMAC Verification
└── DHL / FedEx Automated Shipping Labels, Returns & Exchanges

PHASE 5: NATIVE MOBILE APPLICATIONS (IOS & ANDROID)
├── React Native & Expo Monorepo App, Shared Design Tokens
└── Native Biometric Auth, Reanimated Gestures, Push Notifications

PHASE 6: INTERNATIONAL EXPANSION & MULTI-WAREHOUSE
├── Localized Translation Files (next-intl), Multi-currency Gateway
└── Regional Tax Engine (Avalara), Borderfree Logistics

PHASE 7: ENTERPRISE PRODUCTION HARDENING
├── Sentry Distributed Tracing, SOC2 / PCI-DSS SAQ-A Audit
└── Blue/Green Deployment Pipelines, Chaos Engineering Validation
```

---

## 10. SUCCESS METRICS & KEY PERFORMANCE INDICATORS (KPIS)

| KPI Category | Metric | Target Objective |
| :--- | :--- | :--- |
| **User Engagement** | Average Session Duration | $\ge$ 3 minutes 30 seconds |
| **Product Inspection** | 3D Viewer Engagement Rate | $\ge$ 45% of PDP visitors interact with 3D model |
| **Cart Efficiency** | Add-to-Bag Latency | $\le$ 150 ms optimistic UI update |
| **Checkout Usability** | Checkout Funnel Completion (Simulated) | $\ge$ 75% start-to-finish completion |
| **Quality & Uptime** | Critical Console Error Rate | 0.00% across all routes |
| **Accessibility Score** | Automated Axe-Core Audit | 100% compliant with zero critical violations |

---

*End of Product Requirements Document (`PRD.md`)*
