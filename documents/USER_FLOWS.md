# CUSTOMER, ADMINISTRATIVE & SYSTEM USER FLOWS
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `FLOW-ZKQ-2026-V9.0`
### Status: ENTERPRISE HARDENED & LOCALLY VERIFIED • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-12-01

---

## 1. CUSTOMER WORKFLOWS

### 1.1 Flow 01: Complete Customer Purchase Journey (End-to-End)
```mermaid
flowchart TD
    Start([Visitor Enters Zequee]) --> Choice{Navigation Intent}
    Choice -->|Explore Runway| Hero[Cinematic 7-Stage Hero]
    Choice -->|Instant Bypass| Skip[Skip to Shopping Strip]
    Choice -->|Direct Browse| ShopNav[Dedicated /shop or Department]
    
    Hero --> StorefrontContent[#storefront-content]
    Skip --> StorefrontContent
    ShopNav --> StorefrontContent
    
    StorefrontContent --> Catalog[Product Grid / Filters / Sort]
    Catalog --> QuickAction{Product Action}
    
    QuickAction -->|Quick View| QVModal[Quick View Modal & Swatch Pick]
    QuickAction -->|Direct PDP| PDP[Product Detail Page & Gallery]
    
    QVModal --> AddBag[Add to Shopping Bag]
    PDP --> AddBag
    
    AddBag --> BagDrawer[Slide-over Shopping Bag Drawer]
    BagDrawer --> CheckoutNav[Navigate to /checkout]
    
    CheckoutNav --> AuthChoice{Checkout Mode}
    AuthChoice -->|Guest Checkout| GuestForm[Enter Email & Shipping Address]
    AuthChoice -->|Sign In| LoginForm[Authenticate with Argon2id + __Host- Session]
    
    LoginForm --> SavedAddress[Select Saved Address]
    GuestForm --> ShippingSelect[Select Standard / DHL Express]
    SavedAddress --> ShippingSelect
    
    ShippingSelect --> ReserveStock[System Reserves Stock: reserve_inventory_atomic]
    ReserveStock -->|Stock Locked| PaymentStep[Tokenized Stripe Card Entry]
    ReserveStock -->|Oversell Conflict| OutOfStock[Display Stock Error & Prompt Alternative]
    
    PaymentStep --> SubmitPay[Authorize & Capture Payment]
    SubmitPay -->|Success| Confirmed[Order Confirmation & Tracking]
    SubmitPay -->|Failure| RetryPay[Display Error & Prompt Alternative Card]
```

---

### 1.2 Flow 02: 7-Phase Cinematic Hero Scroll Transition
```mermaid
sequenceDiagram
    autonumber
    actor User as Shopper Scrolling
    participant Engine as Lenis & Scroll Interpolator
    participant Model as Fashion Model Turntable
    participant Text as Editorial Headline & CTA
    participant Env as Architectural Environment
    
    User->>Engine: Scroll Progress: 0% -> 15% (Phase A)
    Engine->>Text: Fade Out (alpha: 1 -> 0, Y: 0 -> -20px)
    Note over Text: Text completely hidden before model travels
    
    User->>Engine: Scroll Progress: 15% -> 30% (Phase B)
    Engine->>Model: Anticipation nudge (X: ±3vw), initiate spin (0° -> 15°)
    
    User->>Engine: Scroll Progress: 30% -> 50% (Phase C)
    Engine->>Model: Continuous glide towards center (Y arc: -32px, rot: 15° -> 75°)
    Engine->>Env: Begin backdrop crossfade
    
    User->>Engine: Scroll Progress: 50% (Phase D - Central Handoff)
    Engine->>Model: Hand-off outgoing to incoming model at edge-on silhouette (0vw)
    Engine->>Env: Environment backdrop completes crossfade
    
    User->>Engine: Scroll Progress: 50% -> 80% (Phase E)
    Engine->>Model: Glide to opposite flank (rot: 75° -> 0°, Y arc settles)
    
    User->>Engine: Scroll Progress: 80% -> 90% (Phase F)
    Engine->>Model: Model settles into grounded floor contact shadow
    
    User->>Engine: Scroll Progress: 90% -> 100% (Phase G)
    Engine->>Text: Reveal new campaign headline & shopping CTA on opposite flank
```

---

### 1.3 Flow 03: Customer Wishlist & Optimistic State Sync
```mermaid
stateDiagram-v2
    [*] --> Unsaved
    Unsaved --> OptimisticSaved : Customer Clicks Heart Icon
    OptimisticSaved --> PersistedInStore : LocalStorage Sync & Header Pill Count +1
    PersistedInStore --> AuthenticatedSync : User Logged In
    AuthenticatedSync --> DatabaseSaved : Sync with commerce.wishlist_item
    DatabaseSaved --> Unsaved : Customer Removes Item
    OptimisticSaved --> Unsaved : Undo or Click Again
```

---

### 1.4 Flow 04: PWA Offline Detection & Reconnect
```mermaid
stateDiagram-v2
    [*] --> OnlineActive
    OnlineActive --> NetworkLoss : Device Loses Connection
    NetworkLoss --> OfflineMode : Service Worker Intercepts Requests
    OfflineMode --> FallbackPage : User Navigates to Uncached Route (/offline)
    OfflineMode --> CachedCatalog : User Browses Cached Images & Products
    NetworkLoss --> Reconnect : Device Reconnects to Internet
    Reconnect --> OnlineActive : Sync Cart & Resume Normal Traffic
```

---

## 2. ADMINISTRATIVE WORKFLOWS

### 2.1 Flow 05: Administrative Login with Mandatory Multi-Factor Authentication (MFA)
```mermaid
sequenceDiagram
    autonumber
    actor Admin as Staff Administrator
    participant Portal as Medusa Admin Portal
    participant API as /admin/auth
    participant MFA as TOTP / Authenticator
    participant Audit as commerce.audit_log
    
    Admin->>Portal: Enter staff email and master password
    Portal->>API: POST /admin/auth/login
    API->>API: Verify password via scrypt
    alt Valid Credentials
        API-->>Portal: HTTP 200 { mfa_required: true, temp_token }
        Portal-->>Admin: Prompt for 6-digit TOTP code
        Admin->>Portal: Input 6-digit MFA code
        Portal->>API: POST /admin/auth/mfa/verify { code, temp_token }
        API->>MFA: Validate TOTP token window (RFC 6238)
        alt MFA Valid
            API->>Audit: Log ADMIN_LOGIN_SUCCESS (Actor: Staff ID)
            API-->>Portal: HTTP 200 { admin_session_token }
            Portal-->>Admin: Grant Dashboard Access (RBAC Scope Applied)
        else MFA Invalid
            API->>Audit: Log ADMIN_MFA_FAILED
            API-->>Portal: HTTP 401 { error: "Invalid authenticator code" }
        end
    else Invalid Password
        API->>Audit: Log ADMIN_LOGIN_FAILED
        API-->>Portal: HTTP 401 { error: "Invalid credentials" }
    end
```

---

### 2.2 Flow 06: Product Creation & Variant Inventory Provisioning
```mermaid
flowchart TD
    Staff[Merchandiser] --> Form[Input Garment Details: Title, Department, Category, Fabric]
    Form --> Upload[Upload Photography to Supabase Storage Bucket: product-media]
    Upload --> Variants[Define Variant Matrix: Sizes XS-XL, Colorways, SKUs]
    Variants --> Price[Assign Multi-Currency Minor-Unit Cents: USD, EUR, GBP]
    Price --> InitialStock[Input Initial Stock Counts per Variant]
    InitialStock --> Submit[Submit Product Creation Workflow]
    
    Submit --> DBInsert[Insert into commerce.product & commerce.product_variant]
    DBInsert --> StockInsert[Insert into commerce.inventory_level: stocked = N, reserved = 0]
    StockInsert --> AuditLog[Write to commerce.audit_log: PRODUCT_CREATED]
    AuditLog --> Complete[Product Live in Catalog]
```

---

## 3. SYSTEM WORKFLOWS

### 3.1 Flow 07: Atomic Inventory Concurrency & Expiration Lifecycle
```mermaid
flowchart TD
    CartSession[Customer Initiates Checkout] --> CheckLock[Invoke commerce.reserve_inventory_atomic]
    CheckLock --> CheckAvail{available_quantity >= requested}
    
    CheckAvail -->|Yes| LockAcquired[Increment reserved_quantity & Insert inventory_reservation]
    CheckAvail -->|No| LockDenied[Return FALSE: Overselling Blocked]
    
    LockAcquired --> StartTimer[Start 15-Minute Expiration Timer]
    StartTimer --> CheckoutAction{Checkout Outcome}
    
    CheckoutAction -->|Order Placed & Paid| ConvertOrder[Decrement stocked_quantity & reserved_quantity\nDelete reservation]
    CheckoutAction -->|Customer Cancels| CancelRelease[Decrement reserved_quantity\nDelete reservation]
    CheckoutAction -->|Timer Expires (15 min)| AutoRelease[BullMQ Worker Releases Hold\nDecrement reserved_quantity]
    
    ConvertOrder --> StockFinalized[Final Warehouse Stock Updated]
    CancelRelease --> StockRestored[Stock Available to Other Shoppers]
    AutoRelease --> StockRestored
```

---

### 3.2 Flow 08: Stripe Webhook Signature Verification & Replay Protection
```mermaid
sequenceDiagram
    autonumber
    participant Stripe as Stripe Gateway
    participant WebhookAPI as /store/webhooks/stripe
    participant DB as Supabase PostgreSQL
    participant Audit as commerce.audit_log
    
    Stripe->>WebhookAPI: POST /store/webhooks/stripe (Payload + stripe-signature Header)
    WebhookAPI->>WebhookAPI: Verify HMAC-SHA256 signature against STRIPE_WEBHOOK_SECRET
    alt Invalid Signature
        WebhookAPI-->>Stripe: HTTP 400 { error: "Invalid webhook signature" }
    else Valid Signature
        WebhookAPI->>WebhookAPI: Verify event timestamp (< 300s drift to prevent replay)
        WebhookAPI->>DB: Check commerce.idempotency_record WHERE key = event.id
        alt Duplicate Event
            WebhookAPI-->>Stripe: HTTP 200 { received: true, note: "duplicate_ignored" }
        else First Time Processing
            WebhookAPI->>DB: INSERT INTO commerce.idempotency_record (key, scope: 'stripe_event')
            alt event.type == 'payment_intent.succeeded'
                WebhookAPI->>DB: Update order status to 'paid'\nClear inventory reservations
                WebhookAPI->>Audit: Log PAYMENT_CAPTURED (Amount, Order ID)
                WebhookAPI-->>Stripe: HTTP 200 { received: true }
            else event.type == 'payment_intent.payment_failed'
                WebhookAPI->>DB: Release inventory holds\nUpdate order to 'payment_failed'
                WebhookAPI->>Audit: Log PAYMENT_FAILED
                WebhookAPI-->>Stripe: HTTP 200 { received: true }
            end
        end
    end
```
