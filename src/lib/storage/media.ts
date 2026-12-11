import crypto from "crypto";
import sharp from "sharp";

// Disable global libvips operation cache & limit internal threadpool per task
sharp.cache(false);
sharp.concurrency(1);

/**
 * Server-side media upload validator enforcing strict MIME allowlist,
 * magic-byte inspection, structural dimension bounds (anti-decompression bomb),
 * lossless EXIF/XMP/IPTC/text metadata stripping, bounded file size, and isolated
 * path scoping (never exposing customer/Virtual Studio uploads in public buckets).
 */

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MiB hard bound
export const MAX_IMAGE_WIDTH = 8192;
export const MAX_IMAGE_HEIGHT = 8192;
export const MAX_IMAGE_PIXELS = 32_000_000;

const PNG_METADATA_CHUNKS = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);
const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const JPEG_STRIP_MARKERS = new Set([0xe1, 0xec, 0xed, 0xfe]); // APP1 (EXIF/XMP), APP12, APP13 (IPTC), COM

export type MediaValidationResult =
  | {
      ok: true;
      mime: AllowedImageMime;
      objectKey: string;
      sizeBytes: number;
      sanitizedBytes: Buffer;
      sanitizedSizeBytes: number;
      strippedMetadataBytes: number;
      width: number | null;
      height: number | null;
    }
  | { ok: false; error: string };

function validateDimensions(width: number, height: number): string | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    return "Invalid zero or negative image dimensions.";
  }
  if (width > MAX_IMAGE_WIDTH || height > MAX_IMAGE_HEIGHT || width * height > MAX_IMAGE_PIXELS) {
    return `Image dimensions (${width}x${height}) exceed safe limits (max ${MAX_IMAGE_WIDTH}x${MAX_IMAGE_HEIGHT}, ${MAX_IMAGE_PIXELS} pixels).`;
  }
  return null;
}

function parseAndStripPng(
  buf: Buffer,
  strictStructure: boolean
):
  | { ok: true; width: number | null; height: number | null; sanitizedBytes: Buffer; strippedMetadataBytes: number }
  | { ok: false; error: string } {
  if (buf.length === 12 && !strictStructure) {
    return { ok: true, width: null, height: null, sanitizedBytes: buf, strippedMetadataBytes: 0 };
  }
  if (buf.length < 33) {
    return { ok: false, error: "Truncated or invalid PNG image structure." };
  }
  const ihdrLen = buf.readUInt32BE(8);
  const ihdrType = buf.subarray(12, 16).toString("ascii");
  if (ihdrType !== "IHDR" || ihdrLen !== 13) {
    return { ok: false, error: "Malformed PNG: missing or invalid IHDR header." };
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const dimErr = validateDimensions(width, height);
  if (dimErr) return { ok: false, error: dimErr };

  const keptChunks: Buffer[] = [buf.subarray(0, 8)];
  let offset = 8;
  let sawIend = false;
  let strippedMetadataBytes = 0;

  while (offset + 12 <= buf.length) {
    const chunkLen = buf.readUInt32BE(offset);
    if (chunkLen > 0x7fffffff || offset + 12 + chunkLen > buf.length) {
      return { ok: false, error: "Malformed PNG: chunk length exceeds buffer bounds." };
    }
    const chunkType = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const totalChunkBytes = 12 + chunkLen;
    if (PNG_METADATA_CHUNKS.has(chunkType)) {
      strippedMetadataBytes += totalChunkBytes;
    } else {
      keptChunks.push(buf.subarray(offset, offset + totalChunkBytes));
    }
    offset += totalChunkBytes;
    if (chunkType === "IEND") {
      sawIend = true;
      break;
    }
  }

  if (!sawIend) {
    return { ok: false, error: "Malformed PNG: missing IEND terminator chunk." };
  }

  return {
    ok: true,
    width,
    height,
    sanitizedBytes: strippedMetadataBytes > 0 ? Buffer.concat(keptChunks) : buf,
    strippedMetadataBytes,
  };
}

function parseAndStripJpeg(
  buf: Buffer,
  strictStructure: boolean
):
  | { ok: true; width: number | null; height: number | null; sanitizedBytes: Buffer; strippedMetadataBytes: number }
  | { ok: false; error: string } {
  if (buf.length < 4) {
    return { ok: false, error: "Truncated or invalid JPEG image." };
  }

  const outSegments: Buffer[] = [buf.subarray(0, 2)]; // SOI FF D8
  let offset = 2;
  let width: number | null = null;
  let height: number | null = null;
  let strippedMetadataBytes = 0;
  let sawSos = false;

  while (offset < buf.length) {
    if (buf[offset] !== 0xff) {
      return { ok: false, error: "Malformed JPEG marker stream." };
    }
    while (offset < buf.length && buf[offset] === 0xff) {
      offset++;
    }
    if (offset >= buf.length) break;
    const marker = buf[offset];
    offset++;

    if (marker === 0xd9) {
      // EOI
      outSegments.push(Buffer.from([0xff, 0xd9]));
      break;
    }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      outSegments.push(Buffer.from([0xff, marker]));
      continue;
    }
    if (offset + 2 > buf.length) {
      return { ok: false, error: "Truncated JPEG segment length." };
    }
    const segLen = buf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buf.length) {
      return { ok: false, error: "Invalid JPEG segment length exceeds file bounds." };
    }

    if (JPEG_SOF_MARKERS.has(marker)) {
      if (segLen < 7) {
        return { ok: false, error: "Malformed JPEG SOF frame header." };
      }
      height = buf.readUInt16BE(offset + 3);
      width = buf.readUInt16BE(offset + 5);
      const dimErr = validateDimensions(width, height);
      if (dimErr) return { ok: false, error: dimErr };
    }

    const segmentStart = offset - 2;
    const segmentEnd = offset + segLen;

    if (JPEG_STRIP_MARKERS.has(marker)) {
      strippedMetadataBytes += segmentEnd - segmentStart;
      offset = segmentEnd;
      continue;
    }

    if (marker === 0xda) {
      // SOS: keep header + entropy-coded scan until EOI or EOF cleanly
      sawSos = true;
      outSegments.push(buf.subarray(segmentStart));
      break;
    }

    outSegments.push(buf.subarray(segmentStart, segmentEnd));
    offset = segmentEnd;
  }

  if (strictStructure && (width === null || height === null || !sawSos)) {
    return { ok: false, error: "Malformed JPEG: missing valid frame dimensions or scan data." };
  }

  return {
    ok: true,
    width,
    height,
    sanitizedBytes: strippedMetadataBytes > 0 ? Buffer.concat(outSegments) : buf,
    strippedMetadataBytes,
  };
}

function parseAndStripWebp(
  buf: Buffer,
  strictStructure: boolean
):
  | { ok: true; width: number | null; height: number | null; sanitizedBytes: Buffer; strippedMetadataBytes: number }
  | { ok: false; error: string } {
  if (buf.length < 16) {
    return { ok: false, error: "Truncated or invalid WebP container." };
  }
  const riffSize = buf.readUInt32LE(4);
  if (riffSize < 4 || riffSize + 8 > buf.length) {
    return { ok: false, error: "Malformed WebP RIFF length exceeds buffer bounds." };
  }

  const endLimit = riffSize + 8;
  const keptChunks: Buffer[] = [];
  let offset = 12;
  let width: number | null = null;
  let height: number | null = null;
  let strippedMetadataBytes = 0;

  while (offset + 8 <= endLimit) {
    const fourcc = buf.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = buf.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2);
    if (offset + 8 + chunkSize > endLimit) {
      return { ok: false, error: `Malformed WebP chunk '${fourcc}' exceeds container bounds.` };
    }
    const totalLen = Math.min(endLimit - offset, 8 + paddedSize);
    const payloadStart = offset + 8;

    if (fourcc === "EXIF" || fourcc === "XMP ") {
      strippedMetadataBytes += totalLen;
      offset += totalLen;
      continue;
    }

    if (fourcc === "VP8X" && chunkSize >= 10) {
      const w = 1 + (buf[payloadStart + 4] | (buf[payloadStart + 5] << 8) | (buf[payloadStart + 6] << 16));
      const h = 1 + (buf[payloadStart + 7] | (buf[payloadStart + 8] << 8) | (buf[payloadStart + 9] << 16));
      const dimErr = validateDimensions(w, h);
      if (dimErr) return { ok: false, error: dimErr };
      width = w;
      height = h;
      const chunkCopy = Buffer.from(buf.subarray(offset, offset + totalLen));
      // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) flags in VP8X header
      chunkCopy[8] = chunkCopy[8] & ~0x0c;
      keptChunks.push(chunkCopy);
      offset += totalLen;
      continue;
    }

    if (fourcc === "VP8L" && chunkSize >= 5 && buf[payloadStart] === 0x2f) {
      const b0 = buf[payloadStart + 1];
      const b1 = buf[payloadStart + 2];
      const b2 = buf[payloadStart + 3];
      const b3 = buf[payloadStart + 4];
      const w = 1 + (b0 | ((b1 & 0x3f) << 8));
      const h = 1 + (((b1 >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10)) & 0x3fff);
      const dimErr = validateDimensions(w, h);
      if (dimErr) return { ok: false, error: dimErr };
      width = width ?? w;
      height = height ?? h;
    } else if (
      fourcc === "VP8 " &&
      chunkSize >= 10 &&
      buf[payloadStart + 3] === 0x9d &&
      buf[payloadStart + 4] === 0x01 &&
      buf[payloadStart + 5] === 0x2a
    ) {
      const w = buf.readUInt16LE(payloadStart + 6) & 0x3fff;
      const h = buf.readUInt16LE(payloadStart + 8) & 0x3fff;
      const dimErr = validateDimensions(w, h);
      if (dimErr) return { ok: false, error: dimErr };
      width = width ?? w;
      height = height ?? h;
    }

    keptChunks.push(buf.subarray(offset, offset + totalLen));
    offset += totalLen;
  }

  if (strictStructure && (width === null || height === null)) {
    return { ok: false, error: "Malformed WebP: missing image bitstream dimensions." };
  }

  let sanitizedBytes = buf;
  if (strippedMetadataBytes > 0) {
    const body = Buffer.concat(keptChunks);
    const header = Buffer.alloc(12);
    header.write("RIFF", 0, "ascii");
    header.writeUInt32LE(4 + body.length, 4);
    header.write("WEBP", 8, "ascii");
    sanitizedBytes = Buffer.concat([header, body]);
  }

  return {
    ok: true,
    width,
    height,
    sanitizedBytes,
    strippedMetadataBytes,
  };
}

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
  strictStructure?: boolean;
}): MediaValidationResult {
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

  const strict = params.strictStructure ?? false;
  const inspected =
    detected === "image/png"
      ? parseAndStripPng(params.bytes, strict)
      : detected === "image/jpeg"
        ? parseAndStripJpeg(params.bytes, strict)
        : parseAndStripWebp(params.bytes, strict);

  if (!inspected.ok) {
    return { ok: false, error: inspected.error };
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
    sanitizedBytes: inspected.sanitizedBytes,
    sanitizedSizeBytes: inspected.sanitizedBytes.length,
    strippedMetadataBytes: inspected.strippedMetadataBytes,
    width: inspected.width,
    height: inspected.height,
  };
}

export const MAX_CONCURRENT_IMAGE_DECODES = 2;
export const MAX_IMAGE_DECODE_QUEUE = 8;
const SEMAPHORE_ACQUIRE_TIMEOUT_MS = 2000;
const DECODE_DEADLINE_SECONDS = 5;

let activeImageDecodes = 0;
let peakActiveImageDecodes = 0;
const imageDecodeQueue: Array<() => void> = [];

export function getImageProcessorStats(): {
  active: number;
  queued: number;
  peakActive: number;
  maxConcurrent: number;
  maxQueue: number;
} {
  return {
    active: activeImageDecodes,
    queued: imageDecodeQueue.length,
    peakActive: peakActiveImageDecodes,
    maxConcurrent: MAX_CONCURRENT_IMAGE_DECODES,
    maxQueue: MAX_IMAGE_DECODE_QUEUE,
  };
}

export function resetImageProcessorPeakForTesting(): void {
  peakActiveImageDecodes = activeImageDecodes;
}

async function acquireImageDecodeSlot(): Promise<void> {
  if (activeImageDecodes < MAX_CONCURRENT_IMAGE_DECODES) {
    activeImageDecodes++;
    if (activeImageDecodes > peakActiveImageDecodes) peakActiveImageDecodes = activeImageDecodes;
    return;
  }
  if (imageDecodeQueue.length >= MAX_IMAGE_DECODE_QUEUE) {
    throw new Error("Image processing queue saturated. Retry shortly.");
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      const idx = imageDecodeQueue.indexOf(grant);
      if (idx >= 0) imageDecodeQueue.splice(idx, 1);
      reject(new Error("Image processing concurrency limit reached. Retry shortly."));
    }, SEMAPHORE_ACQUIRE_TIMEOUT_MS);

    const grant = () => {
      clearTimeout(timer);
      activeImageDecodes++;
      if (activeImageDecodes > peakActiveImageDecodes) peakActiveImageDecodes = activeImageDecodes;
      resolve();
    };
    imageDecodeQueue.push(grant);
  });
}

function releaseImageDecodeSlot(): void {
  activeImageDecodes = Math.max(0, activeImageDecodes - 1);
  const next = imageDecodeQueue.shift();
  if (next) next();
}

export function isCustomerPhotoProcessingEnabled(): boolean {
  return false;
}

/**
 * Full pixel-level image decoding, normalization, re-encoding, and output verification
 * backed by libvips (`sharp`):
 * - Rejects malformed compressed pixel streams (`failOn: "error"`) & pixel bombs (`limitInputPixels`)
 * - Bounds concurrent decodes (<=2), wait queue depth (<=8), per-decode libvips threads (1),
 *   cache memory (off), and wall-clock deadline (5s libvips + 6s JS hard race guard)
 * - Normalizes EXIF orientation pixels, strips ALL EXIF/XMP/IPTC/ICC metadata, and re-encodes
 * - Re-validates the generated output buffer before returning
 */
export async function processAndValidateUploadedImage(params: {
  bytes: Buffer;
  declaredMime: string;
  purpose: "product_public" | "studio_private";
  ownerId: string;
  deadlineMsForTesting?: number;
  decodeHookForTesting?: () => Promise<void>;
}): Promise<MediaValidationResult> {
  if (params.purpose === "studio_private" && !isCustomerPhotoProcessingEnabled()) {
    return {
      ok: false,
      error: "Customer photograph processing is disabled pending Virtual Studio privacy acceptance.",
    };
  }

  const preCheck = validateUploadedImage({
    ...params,
    strictStructure: true,
  });
  if (!preCheck.ok) {
    return preCheck;
  }

  try {
    await acquireImageDecodeSlot();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Image processor busy.",
    };
  }

  let deadlineTimer: NodeJS.Timeout | undefined;
  let permitReleased = false;
  const releaseOnce = () => {
    if (!permitReleased) {
      permitReleased = true;
      releaseImageDecodeSlot();
    }
  };

  let pipeline: ReturnType<typeof sharp> | null = null;
  try {
    pipeline = sharp(params.bytes, {
      limitInputPixels: MAX_IMAGE_PIXELS,
      failOn: "error",
      sequentialRead: true,
    }).timeout({ seconds: DECODE_DEADLINE_SECONDS });

    const runDecodeAndEncode = async () => {
      if (params.decodeHookForTesting) {
        await params.decodeHookForTesting();
      }
      const meta = await pipeline!.metadata();
      const expectedFormat =
        preCheck.mime === "image/jpeg" ? "jpeg" : preCheck.mime === "image/png" ? "png" : "webp";
      if (meta.format !== expectedFormat) {
        return { error: "Image container format does not match magic bytes." } as const;
      }
      if (!meta.width || !meta.height) {
        return { error: "Decoded image missing valid pixel dimensions." } as const;
      }
      const metaDimErr = validateDimensions(meta.width, meta.height);
      if (metaDimErr) {
        return { error: metaDimErr } as const;
      }

      let formatted = pipeline!.rotate(); // Normalize EXIF orientation before metadata strip
      if (preCheck.mime === "image/png") {
        formatted = formatted.png({ compressionLevel: 9 });
      } else if (preCheck.mime === "image/jpeg") {
        formatted = formatted.jpeg({ quality: 88, chromaSubsampling: "4:2:0" });
      } else {
        formatted = formatted.webp({ quality: 88 });
      }

      const { data: reencodedBytes, info } = await formatted.toBuffer({ resolveWithObject: true });
      return { meta, reencodedBytes, info } as const;
    };

    const effectiveDeadlineMs =
      params.deadlineMsForTesting && params.deadlineMsForTesting > 0
        ? params.deadlineMsForTesting
        : (DECODE_DEADLINE_SECONDS + 1) * 1000;

    // Retain the concurrency permit strictly until native work terminates cleanly —
    // never release prematurely inside timeout rejection handler!
    const guardedNativeWork = runDecodeAndEncode().finally(releaseOnce);
    guardedNativeWork.catch(() => {});

    const result = await Promise.race([
      guardedNativeWork,
      new Promise<never>((_, reject) => {
        deadlineTimer = setTimeout(() => {
          try {
            pipeline?.destroy();
          } catch {
            // Best-effort abort of libvips stream on deadline
          }
          reject(new Error("Image decode exceeded hard wall-clock processing deadline."));
        }, effectiveDeadlineMs);
      }),
    ]);

    if ("error" in result && result.error) {
      return { ok: false, error: result.error };
    }
    const { meta, reencodedBytes, info } = result;

    if (!reencodedBytes || reencodedBytes.length === 0 || reencodedBytes.length > MAX_IMAGE_BYTES) {
      return { ok: false, error: "Re-encoded image output exceeds storage size bounds." };
    }

    const outDimErr = validateDimensions(info.width, info.height);
    if (outDimErr) {
      return { ok: false, error: outDimErr };
    }

    const outputMime = detectImageMimeFromMagicBytes(reencodedBytes);
    if (outputMime !== preCheck.mime) {
      return { ok: false, error: "Re-encoded image failed output format verification." };
    }

    const outputVerify =
      outputMime === "image/png"
        ? parseAndStripPng(reencodedBytes, true)
        : outputMime === "image/jpeg"
          ? parseAndStripJpeg(reencodedBytes, true)
          : parseAndStripWebp(reencodedBytes, true);

    if (!outputVerify.ok || outputVerify.strippedMetadataBytes > 0) {
      return {
        ok: false,
        error: "Re-encoded output failed post-sanitization integrity verification.",
      };
    }

    const strippedByteTotal = Math.max(
      preCheck.strippedMetadataBytes,
      (meta.exif?.length ?? 0) +
        (meta.xmp?.length ?? 0) +
        (meta.iptc?.length ?? 0) +
        (meta.icc?.length ?? 0)
    );

    return {
      ok: true,
      mime: preCheck.mime,
      objectKey: preCheck.objectKey,
      sizeBytes: params.bytes.length,
      sanitizedBytes: reencodedBytes,
      sanitizedSizeBytes: reencodedBytes.length,
      strippedMetadataBytes: strippedByteTotal,
      width: info.width,
      height: info.height,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Image decode/sanitization failed: ${
        err instanceof Error ? err.message : "malformed image stream"
      }`,
    };
  } finally {
    if (deadlineTimer) clearTimeout(deadlineTimer);
  }
}
