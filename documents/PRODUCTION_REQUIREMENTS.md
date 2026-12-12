# Production Requirements Register

All items below are buyer-owned release gates. Portfolio code presence does not imply operational acceptance.

| Requirement | Why / current state | Buyer configuration and acceptance |
|---|---|---|
| Repository privacy | The repository URL was reachable without authentication during the 2026-12-12 check. | Owner must restore/confirm intended access using GitHub settings and review collaborators; no visibility change was made here. |
| PostgreSQL project | Development project is configured and live checks passed historically. | Create buyer-owned project, roles, CA, backups; verify migrations/checksums and restore. |
| Redis | Local Redis is not running; distributed checks are pending. | Select private TLS Redis, ACLs, memory/eviction limits; test failover, sessions, rate limits, leases and two app instances. |
| Supabase Storage | Buckets exist; API/authorization tests remain blocked. | Configure buyer-owned keys, backend ownership routes, synthetic upload/read/delete/denial tests, and retention. |
| Email | Current delivery is dry-run only. | Choose provider/test transport, verify domain and templates, token expiry/one-use, retries, bounce handling and redaction. |
| Administrator onboarding | No isolated test administrator accepted. | Implement/approve secure one-time bootstrap, strong password, MFA enrollment/recovery, audit checks and role authorization tests. |
| Payments | Disabled; no live gateway acceptance. | Buyer contracts, sandbox lifecycle, webhook replay/idempotency and reconciliation; explicit commercial approval before activation. |
| Shipping | No accepted provider integration or contract. | Select carriers and validate rates, labels, cancellations, customs and returns. |
| Hosting/domain/HTTPS | No public deployment is authorized. | Select host, domain, TLS termination, reverse proxy, secure headers, WAF and origin restrictions. |
| Monitoring and security | Production alerting and independent security acceptance pending. | Add log redaction/retention, monitoring, incident response, penetration testing and patch ownership. |
| Backup and recovery | Production restoration not accepted. | Set RPO/RTO, encrypted backups, restore drills and disaster recovery runbooks. |
| Legal/tax/privacy | Buyer-specific policies absent. | Determine jurisdictions, taxes, consumer terms, privacy notices, retention and deletion obligations with qualified advisors. |
| Asset rights | Demo imagery includes external Unsplash references. | Review each image and releases/marks/likeness; replace assets lacking transferable rights. |
| Virtual Studio | Independent feature, disabled. | Separate integration, consent, private-storage, deletion, worker isolation and security acceptance. |
| Capacity | 10K concurrent target is unverified. | Controlled load testing and infrastructure sizing; do not advertise capacity before evidence. |
