import crypto from "crypto";

/**
 * Server-side media upload validator enforcing strict MIME allowlist,
 * magic-byte inspection, bounded file size, and isolated path scoping
 * (never exposing customer/Virtual Studio uploads in public catalogue buckets).
 */

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MiB hard bound

export function detectImageMimeFromMagicBytes(buf: Buffer): AllowedImageMime | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export function validateUploadedImage(params: {
  bytes: Buffer;
  declaredMime: string;
  purpose: "product_public" | "studio_private";
  ownerId: string;
}): { ok: true; mime: AllowedImageMime; objectKey: string; sizeBytes: number } | { ok: false; error: string } {
  if (params.bytes.length === 0) {
    return { ok: false, error: "Empty file rejected." };
  }
  if (params.bytes.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: "File exceeds 8 MiB upload limit." };
  }

  const detected = detectImageMimeFromMagicBytes(params.bytes);
  if (!detected) {
    return { ok: false, error: "Unsupported or corrupted image signature (JPEG, PNG, WEBP only)." };
  }

  if (detected !== params.declaredMime.toLowerCase().trim()) {
    return { ok: false, error: "Declared Content-Type does not match image magic bytes." };
  }

  const ext = detected === "image/jpeg" ? "jpg" : detected === "image/png" ? "png" : "webp";
  const safeOwner = params.ownerId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "anonymous";
  const randomId = crypto.randomBytes(12).toString("hex");
  const objectKey =
    params.purpose === "studio_private"
      ? `studio-private/${safeOwner}/${randomId}.${ext}`
      : `product-media/${safeOwner}/${randomId}.${ext}`;

  return {
    ok: true,
    mime: detected,
    objectKey,
    sizeBytes: params.bytes.length,
  };
}
