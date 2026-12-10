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
      }>(
        `SELECT id, customer_id, cart_id, status, fulfillment_status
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
