import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const returnSchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
    requestedRefundCents: z.number().int().min(1).optional(),
  })
  .strict();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withApiPipeline(
    {
      routeName: "POST /api/orders/[id]/returns",
      requireCsrf: true,
      privateResponse: true,
      rateLimit: { scope: "order_return_request", maxPerWindow: 10, windowSeconds: 60 },
    },
    async () => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const { id } = await context.params;
    const body = await parseBoundedJsonBody(req, returnSchema, { maxBytes: 8 * 1024 });

    const created = await withTransaction(async (tx) => {
      const orderRes = await tx.query<{
        id: string;
        customer_id: string | null;
        status: string;
        fulfillment_status: string;
        total_usd_cents: number;
      }>(
        `SELECT id, customer_id, status, fulfillment_status, total_usd_cents
         FROM commerce."order"
         WHERE id = $1
         FOR UPDATE;`,
        [id]
      );

      if (orderRes.rows.length === 0) {
        throw new AppApiError(404, "ORDER_NOT_FOUND", "Order not found");
      }

      const order = orderRes.rows[0];
      if (order.customer_id !== customer.id) {
        throw new AppApiError(403, "FORBIDDEN", "Forbidden");
      }

      if (!["paid", "fulfilled"].includes(order.status)) {
        throw new AppApiError(
          409,
          "ORDER_NOT_ELIGIBLE_FOR_RETURN",
          `Orders with payment status "${order.status}" are not eligible for return`
        );
      }

      const priorReturns = await tx.query<{ allocated: string }>(
        `SELECT COALESCE(SUM(COALESCE(approved_refund_cents, requested_refund_cents)), 0)::text AS allocated
         FROM commerce.return_request
         WHERE order_id = $1 AND status != 'rejected';`,
        [order.id]
      );
      const alreadyAllocated = Number(priorReturns.rows[0]?.allocated ?? "0");
      const maxRemaining = Math.max(0, Number(order.total_usd_cents) - alreadyAllocated);
      const requestedCents = body.requestedRefundCents ?? maxRemaining;

      if (requestedCents <= 0 || requestedCents > maxRemaining) {
        throw new AppApiError(
          409,
          "REFUND_EXCEEDS_ELIGIBLE_AMOUNT",
          `Requested refund exceeds remaining eligible paid total (${maxRemaining} cents)`
        );
      }

      const ins = await tx.query<{ id: string; status: string }>(
        `INSERT INTO commerce.return_request (order_id, customer_id, reason, requested_refund_cents)
         VALUES ($1, $2, $3, $4)
         RETURNING id, status;`,
        [order.id, customer.id, body.reason, requestedCents]
      );

      await tx.query(
        `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
         VALUES ('order', $1, 'RETURN_REQUESTED', $2::jsonb);`,
        [
          order.id,
          JSON.stringify({
            orderId: order.id,
            returnId: ins.rows[0].id,
            customerId: customer.id,
            requestedRefundCents: requestedCents,
          }),
        ]
      );

      return ins.rows[0];
    });

    await writeAuditLog({
      actorId: customer.id,
      actorRole: "customer",
      action: "RETURN_REQUESTED",
      resourceType: "return_request",
      resourceId: created.id,
      req,
    }).catch(() => {});

    return NextResponse.json(
      {
        returnId: created.id,
        orderId: id,
        status: created.status,
      },
      { status: 201 }
    );
  })(req);
}
