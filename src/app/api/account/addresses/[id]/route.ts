import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery, withTransaction } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

const patchAddressSchema = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withApiPipeline(
    {
      routeName: "PATCH /api/account/addresses/[id]",
      requireCsrf: true,
      privateResponse: true,
      rateLimit: { scope: "account_write", maxPerWindow: 30, windowSeconds: 60 },
    },
    async () => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const { id } = await context.params;
      const body = await parseBoundedJsonBody(req, patchAddressSchema, { maxBytes: 4 * 1024 });

      const updated = await withTransaction(async (tx) => {
        if (body.isDefault) {
          await tx.query(
            `UPDATE commerce.customer_address SET is_default = FALSE WHERE customer_id = $1;`,
            [customer.id]
          );
        }

        const res = await tx.query<{ id: string; label: string; is_default: boolean }>(
          `UPDATE commerce.customer_address
           SET label = COALESCE($3, label),
               is_default = COALESCE($4, is_default)
           WHERE id = $1 AND customer_id = $2
           RETURNING id, label, is_default;`,
          [id, customer.id, body.label ?? null, body.isDefault ?? null]
        );
        return res.rows[0] ?? null;
      });

      if (!updated) {
        throw new AppApiError(404, "ADDRESS_NOT_FOUND", "Address not found");
      }

      return NextResponse.json(
        {
          message: "Address updated",
          address: {
            id: updated.id,
            label: updated.label,
            isDefault: updated.is_default,
          },
        },
        { status: 200 }
      );
    }
  )(req);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withApiPipeline(
    {
      routeName: "DELETE /api/account/addresses/[id]",
      requireCsrf: true,
      privateResponse: true,
      rateLimit: { scope: "account_write", maxPerWindow: 30, windowSeconds: 60 },
    },
    async () => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const { id } = await context.params;
      const deleted = await dbQuery<{ id: string }>(
        `DELETE FROM commerce.customer_address
         WHERE id = $1 AND customer_id = $2
         RETURNING id;`,
        [id, customer.id],
        { retryTransient: false }
      );

      if (deleted.rows.length === 0) {
        throw new AppApiError(404, "ADDRESS_NOT_FOUND", "Address not found");
      }

      return NextResponse.json({ message: "Address deleted", addressId: id }, { status: 200 });
    }
  )(req);
}
