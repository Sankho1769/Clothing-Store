import crypto from "node:crypto";
import { loadEnvLocal } from "./env-loader.mjs";

const PROJECT_REF = "rqnenxraiprrxusgjmmc";
const TEST_PREFIX = "codex-live-verification";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j7ZcAAAAASUVORK5CYII=",
  "base64"
);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function encodeObjectPath(key) {
  return key.split("/").map(encodeURIComponent).join("/");
}

function requireResponse(response, expected, label) {
  if (!expected(response)) {
    throw new Error(`${label} returned HTTP ${response.status}.`);
  }
}

loadEnvLocal();

assert(
  process.env.ZEQUEE_STORAGE_LIVE_TESTS === "true",
  "Set ZEQUEE_STORAGE_LIVE_TESTS=true to run live Storage tests that create and delete synthetic objects."
);

const projectUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
assert(projectUrl.protocol === "https:", "Storage tests require an HTTPS project URL.");
assert(projectUrl.hostname === `${PROJECT_REF}.supabase.co`, "Storage tests are restricted to the authorized Zequee project.");

const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const placeholderKey = /\[YOUR-|your_|placeholder/i;
assert(serviceKey && !placeholderKey.test(serviceKey), "A real server-only SUPABASE_SECRET_KEY is required; do not paste it into chat or source control.");
assert(anonKey && !placeholderKey.test(anonKey), "A real public Supabase publishable key is required in local environment configuration.");

const baseUrl = projectUrl.origin;
function apiKeyHeaders(key) {
  const headers = { apikey: key };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;
  return headers;
}

const serviceHeaders = apiKeyHeaders(serviceKey);
const anonHeaders = apiKeyHeaders(anonKey);
const runId = crypto.randomUUID();
const productKey = `${TEST_PREFIX}/${runId}-product.png`;
const privateKey = `${TEST_PREFIX}/${runId}-private.png`;
const anonymousKey = `${TEST_PREFIX}/${runId}-anonymous.png`;
const createdObjects = [];

async function upload(bucket, key, headers) {
  return fetch(`${baseUrl}/storage/v1/object/${bucket}/${encodeObjectPath(key)}`, {
    method: "POST",
    headers: {
      ...headers,
      "content-type": "image/png",
      "cache-control": "no-store",
      "x-upsert": "false",
    },
    body: PNG,
  });
}

async function deleteObject(bucket, key) {
  return fetch(`${baseUrl}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers: { ...serviceHeaders, "content-type": "application/json" },
    body: JSON.stringify({ prefixes: [key] }),
  });
}

async function inspectBucket(id) {
  const response = await fetch(`${baseUrl}/storage/v1/bucket/${id}`, {
    method: "HEAD",
    headers: serviceHeaders,
  });
  requireResponse(response, (res) => res.ok, `${id} metadata`);
}

try {
  await inspectBucket("product-media");
  await inspectBucket("studio-private");

  const productUpload = await upload("product-media", productKey, serviceHeaders);
  requireResponse(productUpload, (res) => res.ok, "product-media synthetic upload");
  createdObjects.push(["product-media", productKey]);

  const publicRead = await fetch(
    `${baseUrl}/storage/v1/object/public/product-media/${encodeObjectPath(productKey)}`
  );
  requireResponse(publicRead, (res) => res.ok, "product-media anonymous public read");
  const publicBytes = Buffer.from(await publicRead.arrayBuffer());
  assert(crypto.timingSafeEqual(crypto.createHash("sha256").update(publicBytes).digest(), crypto.createHash("sha256").update(PNG).digest()), "product-media download content did not match the synthetic upload.");

  const duplicateUpload = await upload("product-media", productKey, serviceHeaders);
  requireResponse(duplicateUpload, (res) => !res.ok, "product-media overwrite prevention");

  const anonymousWrite = await upload("product-media", anonymousKey, anonHeaders);
  requireResponse(anonymousWrite, (res) => !res.ok, "product-media anonymous write denial");

  const anonymousDelete = await fetch(`${baseUrl}/storage/v1/object/product-media`, {
    method: "DELETE",
    headers: { ...anonHeaders, "content-type": "application/json" },
    body: JSON.stringify({ prefixes: [productKey] }),
  });
  requireResponse(anonymousDelete, (res) => !res.ok, "product-media anonymous deletion denial");

  const privateUpload = await upload("studio-private", privateKey, serviceHeaders);
  requireResponse(privateUpload, (res) => res.ok, "studio-private synthetic upload");
  createdObjects.push(["studio-private", privateKey]);

  const publicPrivateRead = await fetch(
    `${baseUrl}/storage/v1/object/public/studio-private/${encodeObjectPath(privateKey)}`
  );
  requireResponse(publicPrivateRead, (res) => !res.ok, "studio-private public access denial");

  const privateList = await fetch(`${baseUrl}/storage/v1/object/list/studio-private`, {
    method: "POST",
    headers: { ...anonHeaders, "content-type": "application/json" },
    body: JSON.stringify({ prefix: TEST_PREFIX, limit: 100, offset: 0 }),
  });
  requireResponse(privateList, (res) => !res.ok, "studio-private anonymous listing denial");

  const signedResponse = await fetch(
    `${baseUrl}/storage/v1/object/sign/studio-private/${encodeObjectPath(privateKey)}`,
    {
      method: "POST",
      headers: { ...serviceHeaders, "content-type": "application/json" },
      body: JSON.stringify({ expiresIn: 60 }),
    }
  );
  requireResponse(signedResponse, (res) => res.ok, "studio-private short-lived signing");
  const signedBody = await signedResponse.json();
  assert(typeof signedBody.signedURL === "string", "Storage did not return a signed URL.");
  const signedUrl = new URL(signedBody.signedURL, baseUrl);
  assert(signedUrl.origin === baseUrl, "Signed URL origin did not match the Zequee project.");
  const signedRead = await fetch(signedUrl);
  requireResponse(signedRead, (res) => res.ok, "studio-private signed read");

  console.log("PASS Storage bucket API: product-media and studio-private exist.");
  console.log("PASS product-media: anonymous public read; authenticated backend upload; no overwrite; anonymous writes/deletes denied.");
  console.log("PASS studio-private: no public read/list; short-lived signed read works.");
  console.log("NOTE Storage service-role operations bypass RLS; application-level admin ownership was not exercised by this API test.");
} finally {
  const cleanupResults = await Promise.all(createdObjects.map(([bucket, key]) => deleteObject(bucket, key)));
  const cleanupFailures = cleanupResults.filter((response) => !response.ok);
  if (cleanupFailures.length) {
    throw new Error(`Synthetic object cleanup failed for ${cleanupFailures.map((response) => `HTTP ${response.status}`).join(", ")}.`);
  }
}
