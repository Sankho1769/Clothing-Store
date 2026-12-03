import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { validateUploadedImage } from "@/lib/storage/media";

export const dynamic = "force-dynamic";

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
    const arrayBuffer = await req.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);

    const validation = validateUploadedImage({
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
      },
      { status: 200 }
    );
  }
);
