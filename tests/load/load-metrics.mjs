import crypto from "crypto";

/**
 * Shared metrics collector & HTTP cookie jar for separated Zequee load scenarios.
 * Computes offered RPS, admitted RPS, successful 2xx RPS, business tx/s,
 * expected vs unexpected 409s, 429s, timeouts, 5xx errors, and p50/p95/p99 latencies.
 */

export function createCookieJar() {
  const cookies = new Map();
  return {
    ingest(headers) {
      const setCookies = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
      for (const raw of setCookies) {
        const pair = raw.split(";")[0];
        const eq = pair.indexOf("=");
        if (eq > 0) {
          cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
        }
      }
    },
    header() {
      return Array.from(cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
  };
}

export function createMetricsCollector(name) {
  const startMs = Date.now();
  const statusCounts = {};
  const latencies = [];
  const sampleErrors = [];
  let timeouts = 0;
  let networkErrors = 0;
  let businessTxSuccess = 0;
  let expected409 = 0;
  let unexpected409 = 0;
  let http429 = 0;
  let http503 = 0;
  let http5xxOther = 0;
  let http2xx = 0;

  return {
    record({ status, latencyMs, timedOut = false, networkError = null, businessTx = false, expectedConflict = false }) {
      latencies.push(latencyMs);
      if (timedOut) timeouts++;
      if (networkError) {
        networkErrors++;
        if (sampleErrors.length < 5) sampleErrors.push(String(networkError));
        return;
      }

      const key = String(status);
      statusCounts[key] = (statusCounts[key] || 0) + 1;

      if (status >= 200 && status < 300) {
        http2xx++;
        if (businessTx) businessTxSuccess++;
      } else if (status === 409) {
        if (expectedConflict) expected409++;
        else unexpected409++;
      } else if (status === 429) {
        http429++;
      } else if (status === 503) {
        http503++;
      } else if (status >= 500) {
        http5xxOther++;
      }
    },
    summarize() {
      const elapsedSec = Math.max(0.001, (Date.now() - startMs) / 1000);
      const total = latencies.length;
      const sorted = [...latencies].sort((a, b) => a - b);
      const pct = (q) =>
        sorted.length === 0
          ? 0
          : Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))].toFixed(2));
      const admitted = total - http429 - http503 - timeouts - networkErrors;

      return {
        scenario: name,
        elapsedSeconds: Number(elapsedSec.toFixed(2)),
        totalRequests: total,
        offeredRps: Number((total / elapsedSec).toFixed(2)),
        admittedRequests: admitted,
        admittedRps: Number((admitted / elapsedSec).toFixed(2)),
        http2xxRequests: http2xx,
        successfulHttpRps: Number((http2xx / elapsedSec).toFixed(2)),
        businessTransactions: businessTxSuccess,
        businessTxPerSec: Number((businessTxSuccess / elapsedSec).toFixed(2)),
        conflicts409Expected: expected409,
        conflicts409Unexpected: unexpected409,
        rateLimited429: http429,
        rateLimitedPct: Number(((http429 / Math.max(1, total)) * 100).toFixed(2)),
        admissionShed503: http503,
        timeouts,
        http5xxOther,
        networkErrors,
        statusCounts,
        latencyMs: {
          p50: pct(0.5),
          p95: pct(0.95),
          p99: pct(0.99),
          max: sorted.length ? Number(sorted[sorted.length - 1].toFixed(2)) : 0,
        },
        sampleErrors,
      };
    },
  };
}

export async function timedFetch(url, options = {}, timeoutMs = 10000) {
  const start = performance.now();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ac.signal });
    await res.arrayBuffer();
    return {
      res,
      status: res.status,
      latencyMs: performance.now() - start,
      timedOut: false,
      networkError: null,
    };
  } catch (err) {
    const timedOut = ac.signal.aborted;
    return {
      res: null,
      status: timedOut ? 504 : 0,
      latencyMs: performance.now() - start,
      timedOut,
      networkError: timedOut ? null : err?.message || String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function randomIdemKey(prefix = "load") {
  return `${prefix}-${crypto.randomBytes(8).toString("hex")}`;
}
