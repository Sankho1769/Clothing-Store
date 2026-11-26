# SOFTWARE REQUIREMENTS SPECIFICATION (SRS)
## PINK & LEMON — INTERNATIONAL FASHION E-COMMERCE PLATFORM
### Document ID: `SRS-PKLM-2026-V1.0`
### Compliant with IEEE Std 830-1998 • Status: Phase 1 Executable Prototype

---

![System Architecture](assets/system-architecture.svg)

---

## 1. INTRODUCTION

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the complete functional, architectural, security, and verification requirements for the **Pink & Lemon** International Fashion E-Commerce Platform.

### 1.2 Document Conventions & Scope
Conforms to IEEE Std 830-1998. Phase 1 delivers an executable frontend prototype built with Next.js 14 App Router, React 18, TypeScript strict mode, Three.js, React Three Fiber, and Zustand.

---

## 2. OVERALL SYSTEM DESCRIPTION

### 2.1 System Architecture & Monorepo Foundation
- **Storefront App (`src/`):** Next.js 14 App Router, React 18, Tailwind CSS, Motion for React, Three.js/R3F.
- **State Layer (`src/lib/store/`):** Zustand stores for Cart, Wishlist, and International Markets with hydration guards.
- **Commerce Engine (`src/lib/commerce/`):** Typed commerce service handling 96 luxury products and 8 international currency markets.

### 2.2 User Interfaces & Visual Design System
Strictly adheres to Anti-Vibe-Coding standards. Eliminates generic AI gradients and bloated cards in favor of pure white gallery backgrounds (`#FFFFFF`), Signature Pink (`#F43F91`), and Lemon Yellow (`#FFE51A`) accents.

---

## 3. SPECIFIC SYSTEM REQUIREMENTS

### `REQ-FEAT-01`: Cinematic Homepage Experience
- Video/3D shader hero with controlled floating animation.
- Three portal entries: Women (`/women`), Men (`/men`), and Kids (`/kids`).
- Verified via live browser subagent at `http://localhost:3000/`.

### `REQ-FEAT-02`: Multi-Department Catalog Browsing
- Complete 96-piece demonstration catalog.
- Instant client-side filtering by category and sorting by price or arrival date.

### `REQ-FEAT-03`: Interactive 3D WebGL Garment Viewer
- Three.js / React Three Fiber canvas with OrbitControls (360° rotation, constrained elevation).
- Real-time colorway switching (Signature Pink, Lemon Yellow, Ink Black, Pure White).
- Accessible 2D photo fallback toggle.

### `REQ-FEAT-04`: Instant Command Menu Search (`Cmd+K`)
- Fuzzy substring search across product titles, descriptions, and materials.
- Keyboard navigation (arrow keys, Enter, Esc).

### `REQ-FEAT-05`: Resilient Shopping Bag & Undo Toast
- Line item quantity editing, automatic subtotal calculation in minor units.
- 6-second sticky undo toast allowing one-click restoration of deleted items.

### `REQ-FEAT-06`: Simulated Checkout & Idempotency
- Collects contact details and localized shipping addresses.
- Generates a unique UUID v4 `Idempotency-Key` preventing duplicate orders.

---

## 4. VERIFICATION & TRACEABILITY MATRIX

| Req ID | Requirement Summary | Verification Method | Status |
| :--- | :--- | :--- | :---: |
| `REQ-FEAT-01` | Cinematic Homepage & 3D Hero | Live Browser Inspection | **PASS** |
| `REQ-FEAT-02` | Catalog Browsing (96 Pieces) | Vitest Suite & Build Check | **PASS** |
| `REQ-FEAT-03` | Interactive 3D Garment Viewer | Live WebGL Canvas Verification | **PASS** |
| `REQ-FEAT-04` | Command Menu (`Cmd+K`) | Keyboard Event Listener Test | **PASS** |
| `REQ-FEAT-05` | Resilient Bag & Undo Toast | Vitest Unit Test (`cart-store.test.ts`) | **PASS** |
| `REQ-FEAT-06` | Simulated Checkout & Idempotency | E2E Browser Journey | **PASS** |
| `REQ-PERF-01` | Pre-rendered Routes (112 Pages) | `npm run build` SSG Output | **PASS** |
| `REQ-PERF-02` | First Load Shared JS < 120 kB | Measured: **87.2 kB** | **PASS** |
| `REQ-TEST-01` | Automated Test Suite | Vitest: **12 / 12 Passing** | **PASS** |
| `REQ-TYPE-01` | TypeScript Strict Check | `npx tsc --noEmit`: **0 Errors** | **PASS** |

---

*End of Software Requirements Specification (`SRS.md`)*
