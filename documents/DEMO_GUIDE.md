# Zequee Demonstration Guide

This is a safe portfolio demonstration outline. Use synthetic data and an isolated development environment. Do not use real customer details, payment cards, customer photographs, or reusable administrator credentials.

## Presentation flow

1. Show the editorial landing page and campaign motion; enable reduced-motion settings to show the accessible alternative.
2. Resize to mobile and desktop; demonstrate navigation and responsive product cards.
3. Open `/shop`, browse departments, search, apply catalogue filters, and open a product/variant.
4. Add an item to wishlist/cart and demonstrate quantity or cart changes.
5. Explain that customer verification requires an email delivery configuration; the current environment has only a dry-run boundary.
6. Explain PostgreSQL-backed product/inventory architecture and show only a development database with synthetic catalogue records.
7. Demonstrate checkout screens only as a simulation. Payments are disabled; no charge or financial settlement occurs.
8. Describe administration, eight role names, MFA/WebAuthn architecture and audit boundaries. Do not claim admin onboarding or all role journeys verified until an isolated admin identity has completed them.
9. Describe Storage buckets and Redis design while clearly disclosing that live Storage API and Redis acceptance are pending.
10. Close with buyer setup and production gates in `BUYER_SETUP_GUIDE.md` and `PRODUCTION_REQUIREMENTS.md`.

## Temporary test accounts

Create test identities only after a buyer-owned or isolated development environment and approved email capture path exist. Use unique addresses at a controlled test domain, generated strong passwords stored in a local password manager, short retention, and the normal verification flow. Remove test accounts through supported application administration. Never publish credentials or bypass verification with direct database edits.
