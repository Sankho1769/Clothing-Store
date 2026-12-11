import { NextRequest, NextResponse } from "next/server";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { canTransitionOrderStatus } from "@/lib/commerce/order-lifecycle";
import { withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withApiPipeline(
    {
      routeName: "POST /api/orders/[id]/cancel",
      requireCsrf: true,
      privateResponse: true,
      rateLimit: { scope: "order_cancel", maxPerWindow: 10, windowSeconds: 60 },
    },
    async () => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const { id } = await context.params;

    const outcome = await withTransaction(async (tx) => {
      const orderRes = await tx.query<{
        id: string;
        customer_id: string | null;
        cart_id: string | null;
        status: string;
        fulfillment_status: string;
        total_usd_cents: number;
      }>(
        `SELECT id, customer_id, cart_id, status, fulfillment_status, total_usd_cents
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

      if (order.status === "cancelled") {
        return { alreadyCancelled: true as const };
      }

      if (
        !canTransitionOrderStatus(order.status, "cancelled") ||
        ["shipped", "delivered", "returned"].includes(order.fulfillment_status)
      ) {
        throw new AppApiError(
          409,
          "ORDER_CANNOT_BE_CANCELLED",
          `Order in state "${order.status}/${order.fulfillment_status}" cannot be cancelled`
        );
      }

      const payRes = await tx.query<{
        status: string;
        provider_intent_id: string | null;
        amount_usd_cents: number;
        refunded_usd_cents: number;
        refund_pending_cents: number;
      }>(
        `SELECT status, provider_intent_id, amount_usd_cents,
                refunded_usd_cents, COALESCE(refund_pending_cents, 0) AS refund_pending_cents
         FROM commerce.payment_record
         WHERE order_id = $1
         FOR UPDATE;`,
        [order.id]
      );
      const pay = payRes.rows[0];

      await tx.query(
        `UPDATE commerce."order"
         SET status = 'cancelled',
             fulfillment_status = 'cancelled',
             cancelled_at = NOW(),
             updated_at = NOW()
         WHERE id = $1;`,
        [order.id]
      );

      if (order.cart_id) {
        await tx.query(`SELECT commerce.release_cart_reservation($1);`, [order.cart_id]);
      }

      await tx.query(`SELECT commerce.restore_order_inventory_atomic($1, $2);`, [
        order.id,
        customer.id,
      ]);

      if (pay) {
        if (pay.status === "authorized") {
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = 'void_pending',
                 updated_at = NOW()
             WHERE order_id = $1;`,
            [order.id]
          );
          await tx.query(
            `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
             VALUES ('order', $1, 'PAYMENT_AUTHORIZATION_VOID_REQUIRED', $2::jsonb);`,
            [
              order.id,
              JSON.stringify({
                orderId: order.id,
                customerId: customer.id,
                providerIntentId: pay.provider_intent_id,
              }),
            ]
          );
        } else if (pay.status === "captured" || pay.status === "partially_refunded") {
          const capturedCents = Number(pay.amount_usd_cents ?? order.total_usd_cents);
          const remainingRefundable = Math.max(
            0,
            capturedCents - Number(pay.refunded_usd_cents ?? 0) - Number(pay.refund_pending_cents ?? 0)
          );
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = CASE WHEN $2 > 0 THEN 'refund_pending' ELSE status END,
                 refund_pending_cents = COALESCE(refund_pending_cents, 0) + $2,
                 updated_at = NOW()
             WHERE order_id = $1;`,
            [order.id, remainingRefundable]
          );
          if (remainingRefundable > 0) {
            await tx.query(
              `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
               VALUES ('order', $1, 'ORDER_CANCELLED_REFUND_REQUIRED', $2::jsonb);`,
              [
                order.id,
                JSON.stringify({
                  orderId: order.id,
                  customerId: customer.id,
                  providerIntentId: pay.provider_intent_id,
                  refundPendingCents: remainingRefundable,
                }),
              ]
            );
          }
        } else if (["requires_provider_approval", "requires_payment_method", "failed"].includes(pay.status)) {
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = 'cancelled',
                 updated_at = NOW()
             WHERE order_id = $1;`,
            [order.id]
          );
        }
      }

      await tx.query(
        `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
         VALUES ('order', $1, 'ORDER_CANCELLED', $2::jsonb);`,
        [order.id, JSON.stringify({ orderId: order.id, customerId: customer.id })]
      );

      return { alreadyCancelled: false as const };
    });

    await writeAuditLog({
      actorId: customer.id,
      actorRole: "customer",
      action: "ORDER_CANCELLED_BY_CUSTOMER",
      resourceType: "order",
      resourceId: id,
      req,
    }).catch(() => {});

    return NextResponse.json(
      {
        orderId: id,
        status: "cancelled",
        alreadyCancelled: outcome.alreadyCancelled,
      },
      { status: 200 }
    );
  })(req);
}
