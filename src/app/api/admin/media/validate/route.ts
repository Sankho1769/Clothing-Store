import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { processAndValidateUploadedImage } from "@/lib/storage/media";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

async function readBoundedBinaryBody(req: NextRequest, maxBytes: number): Promise<Buffer> {
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Uploaded media exceeds 8 MiB size limit");
  }

  const stream = req.body;
  if (!stream) {
    const ab = await req.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Uploaded media exceeds 8 MiB size limit");
    }
    return Buffer.from(ab);
  }

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      if (req.signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new AppApiError(499, "REQUEST_ABORTED", "Client aborted upload");
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Uploaded media exceeds 8 MiB size limit");
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/media/validate",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_media_validate", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "media:validate");
    const declaredMime = req.headers.get("content-type") || "";
    const bytes = await readBoundedBinaryBody(req, MAX_UPLOAD_BYTES);

    const validation = await processAndValidateUploadedImage({
      bytes,
      declaredMime,
      purpose: "product_public",
      ownerId: admin.adminId,
    });

    if (!validation.ok) {
      throw new AppApiError(400, "INVALID_MEDIA_UPLOAD", validation.error);
    }

    return NextResponse.json(
      {
        valid: true,
        mime: validation.mime,
        objectKey: validation.objectKey,
        sizeBytes: validation.sizeBytes,
        sanitizedSizeBytes: validation.sanitizedSizeBytes,
        strippedMetadataBytes: validation.strippedMetadataBytes,
        width: validation.width,
        height: validation.height,
      },
      { status: 200 }
    );
  }
);
