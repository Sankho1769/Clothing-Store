# Deployment Guide (Future Buyer)

Zequee is currently a private portfolio project, not a publicly operated service. This document describes deployment concerns; it does not authorize deployment or certify production readiness.

## Application

Use Node.js 24.7+, `npm ci`, `npm run build`, then `npm start`. Place the app behind an HTTPS reverse proxy and configure trusted proxy count and exact allowed origins. Keep `.env.local` out of source control; production secrets belong in the host’s secret manager. No host, domain, CDN or WAF is selected by this repository.

## Data and connections

Use buyer-owned Supabase PostgreSQL with TLS hostname verification and the current CA. Migrations run only from an authorized release process using the migration identity. Runtime, admin-auth and worker identities remain separate and least-privileged. Preserve backups, test restoration, monitor connection limits, and rehearse disaster recovery before operating customer data.

## Redis and workers

Use private authenticated TLS Redis for production. Local Compose Redis is development-only. Security-sensitive session revocation, rate limits, cache invalidation and leases need multi-instance failure testing. Run the outbox worker as a separate controlled process; the repository currently has no dedicated npm worker script. Define supervised startup, graceful shutdown, concurrency limits, dead-letter alerting, and restart recovery.

## Storage and media

Keep `product-media` public-read only for reviewed commercial assets and backend-authorized writes. Keep `studio-private` private, use ownership checks and short-lived signed URLs, and prevent public caching. The current code does not provide accepted application upload/signing/ownership flows. Do not process customer photographs or enable Virtual Studio until that work is independently integrated and reviewed.

## Email, payments and shipping

Email is currently a dry-run boundary. Configure verified sender identity, DNS and deliverability only after selecting a buyer-owned provider. Payments and shipping require buyer contracts, sandbox testing, webhook verification and financial reconciliation. Live payments are disabled; do not store card data in Zequee.

## Operations and capacity

Add structured log retention/redaction, error monitoring, metrics, alerts, WAF/DDoS protection, secrets rotation process, dependency patching, backup/restore, incident response and privacy/legal policies. The architecture includes concurrency targets but 10,000-user capacity has not been verified. Conduct buyer-funded, controlled load testing before setting capacity commitments.
