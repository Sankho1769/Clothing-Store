/**
 * Shared environment classification, placeholder-rejection, and fail-closed
 * production startup configuration validators.
 */

const PLACEHOLDER_REGEX = /\[YOUR-|your_cryptographically_secure|placeholder/i;

export function isRuntimeProduction(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

export function isPlaceholderValue(value: string | undefined | null): boolean {
  if (!value) return false;
  return PLACEHOLDER_REGEX.test(value);
}

export function assertValidRuntimeSecret(
  value: string | undefined,
  label: string,
  minLength = 32
): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || isPlaceholderValue(trimmed) || trimmed.length < minLength) {
    throw new Error(
      `${label} must be set to a cryptographically strong secret (min ${minLength} chars, non-placeholder) in production.`
    );
  }
  return trimmed;
}

/**
 * Embedded PGlite fallback under NODE_ENV=production is permitted ONLY when
 * an explicit Playwright local E2E harness declares both flags cleanly AND
 * no explicit deployment stage (`production`/`staging`) or non-local host exists.
 */
export function isIsolatedLocalE2ePglitePermitted(): boolean {
  const stage = process.env.ZEQUEE_DEPLOYMENT_STAGE?.trim().toLowerCase();
  if (stage === "production" || stage === "staging") {
    return false;
  }

  if (
    process.env.ZEQUEE_ALLOW_LOCAL_E2E_DB !== "true" ||
    process.env.ZEQUEE_E2E_HARNESS !== "playwright-local"
  ) {
    return false;
  }

  const deployedSignals = [
    process.env.VERCEL,
    process.env.KUBERNETES_SERVICE_HOST,
    process.env.FLY_APP_NAME,
    process.env.RENDER,
    process.env.RAILWAY_ENVIRONMENT,
  ];
  if (deployedSignals.some((v) => Boolean(v && v.trim()))) {
    return false;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      const host = new URL(siteUrl).hostname.toLowerCase();
      if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Validates that deployed production runtime configuration satisfies all
 * database, TLS, secret, and identity isolation invariants.
 */
export function assertSecureProductionConfig(): void {
  if (!isRuntimeProduction()) return;
  if (isIsolatedLocalE2ePglitePermitted()) return;

  if (process.env.ZEQUEE_REQUIRE_POSTGRES === "false") {
    throw new Error(
      "Unsafe production configuration: ZEQUEE_REQUIRE_POSTGRES=false cannot disable PostgreSQL in production."
    );
  }

  const poolerUrl = process.env.POSTGRES_POOLER_URL?.trim();
  if (!poolerUrl || isPlaceholderValue(poolerUrl)) {
    throw new Error(
      "Missing or placeholder POSTGRES_POOLER_URL: deployed production fails closed without remote PostgreSQL credentials."
    );
  }

  assertValidRuntimeSecret(process.env.JWT_SECRET, "JWT_SECRET", 32);
  assertValidRuntimeSecret(process.env.COOKIE_SECRET, "COOKIE_SECRET", 32);
  assertValidRuntimeSecret(process.env.ADMIN_MFA_ENCRYPTION_KEY, "ADMIN_MFA_ENCRYPTION_KEY", 16);
}
