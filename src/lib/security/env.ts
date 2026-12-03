/**
 * Shared environment classification and placeholder-rejection helpers
 * so production runtime paths never accept unedited template values.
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
