import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import {
  canTransitionFulfillmentStatus,
  canTransitionOrderStatus,
  canTransitionReturnStatus,
} from "@/lib/commerce/order-lifecycle";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const adminOrderPatchSchema = z
  .object({
    orderId: z.string().min(4).max(64),
    status: z.enum(["pending_payment", "authorized", "paid", "payment_failed", "fulfilled", "cancelled", "refunded"]).optional(),
    fulfillmentStatus: z.enum(["unfulfilled", "processing", "packed", "shipped", "delivered", "cancelled", "returned"]).optional(),
    carrier: z.string().trim().max(60).optional(),
    trackingNumber: z.string().trim().max(120).optional(),
    returnAction: z
      .object({
        returnId: z.string().uuid(),
        nextStatus: z.enum(["approved", "rejected", "received", "refunded"]),
        approvedRefundCents: z.number().int().min(0).optional(),
        restock: z.boolean().optional(),
        adminNote: z.string().trim().max(300).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/orders",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_orders_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "orders:read");
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "25") || 25));
    const offset = Math.max(0, Number(searchParams.get("offset") || "0") || 0);

    const [ordersRes, returnsRes] = await Promise.all([
      dbQuery<{
        id: string;
        customer_email: string;
        status: string;
        fulfillment_status: string;
        total_usd_cents: number;
        currency: string;
        carrier: string | null;
        tracking_number: string | null;
        is_demo_order: boolean;
        created_at: string;
      }>(
        `SELECT id, customer_email, status, fulfillment_status, total_usd_cents,
                currency, carrier, tracking_number, is_demo_order, created_at
         FROM commerce."order"
         ORDER BY created_at DESC
         LIMIT $1 OFFSET $2;`,
        [limit, offset],
        { role: "admin" }
      ),
      dbQuery<{
        id: string;
        order_id: string;
        status: string;
        reason: string;
        requested_refund_cents: number;
        approved_refund_cents: number | null;
        restock: boolean;
        created_at: string;
      }>(
        `SELECT id, order_id, status, reason, requested_refund_cents, approved_refund_cents, restock, created_at
         FROM commerce.return_request
         ORDER BY created_at DESC
         LIMIT 50;`,
        [],
        { role: "admin" }
      ),
    ]);

    return NextResponse.json(
      { orders: ordersRes.rows, returns: returnsRes.rows, pagination: { limit, offset } },
      { status: 200 }
    );
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/admin/orders",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_orders_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const body = await parseBoundedJsonBody(req, adminOrderPatchSchema, { maxBytes: 8 * 1024 });
    const requiredPerm = body.returnAction
      ? body.returnAction.nextStatus === "refunded"
        ? "orders:refund"
        : "returns:review"
      : body.status === "refunded"
        ? "orders:refund"
        : "orders:fulfill";
    const admin = await requireAdminPermission(req, requiredPerm);

    const updated = await withTransaction(
      async (tx) => {
        const orderRes = await tx.query<{
          id: string;
          status: string;
          fulfillment_status: string;
          total_usd_cents: number;
        }>(
          `SELECT id, status, fulfillment_status, total_usd_cents
           FROM commerce."order"
           WHERE id = $1
           FOR UPDATE;`,
          [body.orderId]
        );
        if (orderRes.rows.length === 0) {
          throw new AppApiError(404, "ORDER_NOT_FOUND", "Order not found");
        }
        const current = orderRes.rows[0];

        if (body.status && !canTransitionOrderStatus(current.status, body.status)) {
          throw new AppApiError(
            409,
            "INVALID_ORDER_TRANSITION",
            `Cannot transition order status "${current.status}" -> "${body.status}"`
          );
        }

        let effectiveStatus = body.status ?? current.status;
        if (
          body.fulfillmentStatus &&
          !canTransitionFulfillmentStatus(
            current.fulfillment_status,
            body.fulfillmentStatus,
            effectiveStatus
          )
        ) {
          throw new AppApiError(
            409,
            "INVALID_FULFILLMENT_TRANSITION",
            `Cannot transition fulfillment "${current.fulfillment_status}" -> "${body.fulfillmentStatus}" while order is "${effectiveStatus}"`
          );
        }

        await tx.query(
          `UPDATE commerce."order"
           SET status = COALESCE($2, status),
               fulfillment_status = COALESCE($3, fulfillment_status),
               carrier = COALESCE($4, carrier),
               tracking_number = COALESCE($5, tracking_number),
               delivered_at = CASE WHEN $3 = 'delivered' THEN NOW() ELSE delivered_at END,
               updated_at = NOW()
           WHERE id = $1;`,
          [
            current.id,
            body.status ?? null,
            body.fulfillmentStatus ?? null,
            body.carrier ?? null,
            body.trackingNumber ?? null,
          ]
        );

        if (body.fulfillmentStatus === "shipped") {
          await tx.query(
            `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
             VALUES ('order', $1, 'ORDER_SHIPPED', $2::jsonb);`,
            [
              current.id,
              JSON.stringify({
                orderId: current.id,
                carrier: body.carrier ?? null,
                trackingNumber: body.trackingNumber ?? null,
              }),
            ]
          );
        }

        if (body.returnAction) {
          const retRes = await tx.query<{
            id: string;
            status: string;
            requested_refund_cents: number;
            approved_refund_cents: number | null;
          }>(
            `SELECT id, status, requested_refund_cents, approved_refund_cents
             FROM commerce.return_request
             WHERE id = $1 AND order_id = $2
             FOR UPDATE;`,
            [body.returnAction.returnId, current.id]
          );
          if (retRes.rows.length === 0) {
            throw new AppApiError(404, "RETURN_NOT_FOUND", "Return request not found");
          }
          const ret = retRes.rows[0];
          if (!canTransitionReturnStatus(ret.status, body.returnAction.nextStatus)) {
            throw new AppApiError(
              409,
              "INVALID_RETURN_TRANSITION",
              `Cannot transition return "${ret.status}" -> "${body.returnAction.nextStatus}"`
            );
          }

          if (body.returnAction.nextStatus === "refunded") {
            const refundCents =
              body.returnAction.approvedRefundCents ??
              ret.approved_refund_cents ??
              Number(ret.requested_refund_cents);

            // Lock payment_record FOR UPDATE to prevent concurrent refund duplication
            const payRes = await tx.query<{ refunded_usd_cents: number; amount_usd_cents: number }>(
              `SELECT refunded_usd_cents, amount_usd_cents
               FROM commerce.payment_record
               WHERE order_id = $1
               FOR UPDATE;`,
              [current.id]
            );

            const alreadyRefunded = Number(payRes.rows[0]?.refunded_usd_cents ?? 0);
            const paidCap = Number(payRes.rows[0]?.amount_usd_cents ?? current.total_usd_cents);
            const nextCumulative = alreadyRefunded + refundCents;
            if (refundCents <= 0 || nextCumulative > paidCap) {
              throw new AppApiError(
                409,
                "REFUND_EXCEEDS_ELIGIBLE_PAID_AMOUNT",
                `Cumulative refund (${nextCumulative}c) exceeds eligible paid total (${paidCap}c)`
              );
            }

            const paymentStatus = nextCumulative === paidCap ? "refunded" : "partially_refunded";
            if (payRes.rows.length > 0) {
              await tx.query(
                `UPDATE commerce.payment_record
                 SET refunded_usd_cents = $2, status = $3, updated_at = NOW()
                 WHERE order_id = $1;`,
                [current.id, nextCumulative, paymentStatus]
              );
            }

            if (nextCumulative === paidCap) {
              effectiveStatus = "refunded";
              await tx.query(
                `UPDATE commerce."order"
                 SET status = 'refunded', fulfillment_status = 'returned', updated_at = NOW()
                 WHERE id = $1;`,
                [current.id]
              );
            }

            await tx.query(
              `UPDATE commerce.return_request
               SET status = 'refunded',
                   approved_refund_cents = $2,
                   restock = COALESCE($3, restock),
                   admin_note = COALESCE($4, admin_note),
                   updated_at = NOW()
               WHERE id = $1;`,
              [ret.id, refundCents, body.returnAction.restock ?? false, body.returnAction.adminNote ?? null]
            );

            if (body.returnAction.restock) {
              const itemsRes = await tx.query<{ variant_id: string; quantity: number }>(
                `SELECT variant_id, quantity FROM commerce.order_item WHERE order_id = $1;`,
                [current.id]
              );
              for (const item of itemsRes.rows) {
                await tx.query(
                  `UPDATE commerce.inventory_level
                   SET stocked_quantity = stocked_quantity + $2, updated_at = NOW()
                   WHERE variant_id = $1;`,
                  [item.variant_id, item.quantity]
                );
                await tx.query(
                  `INSERT INTO commerce.inventory_movement (
                     variant_id, delta_stocked, movement_type, actor_id, reference_id, reason
                   ) VALUES ($1, $2, 'return_restock', $3, $4, 'Approved return restock');`,
                  [item.variant_id, item.quantity, admin.adminId, current.id]
                );
              }
            }

            await tx.query(
              `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
               VALUES ('order', $1, 'ORDER_REFUNDED', $2::jsonb);`,
              [current.id, JSON.stringify({ orderId: current.id, returnId: ret.id, refundCents })]
            );
          } else {
            await tx.query(
              `UPDATE commerce.return_request
               SET status = $2,
                   approved_refund_cents = COALESCE($3, approved_refund_cents),
                   restock = COALESCE($4, restock),
                   admin_note = COALESCE($5, admin_note),
                   updated_at = NOW()
               WHERE id = $1;`,
              [
                ret.id,
                body.returnAction.nextStatus,
                body.returnAction.approvedRefundCents ?? null,
                body.returnAction.restock ?? false,
                body.returnAction.adminNote ?? null,
              ]
            );
            if (body.returnAction.nextStatus === "approved") {
              await tx.query(
                `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
                 VALUES ('order', $1, 'RETURN_APPROVED', $2::jsonb);`,
                [current.id, JSON.stringify({ orderId: current.id, returnId: ret.id })]
              );
            }
          }
        }

        return { orderId: current.id, status: effectiveStatus };
      },
      { role: "admin" }
    );

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_ORDER_UPDATED",
      resourceType: "order",
      resourceId: body.orderId,
      req,
    }).catch(() => {});

    return NextResponse.json(updated, { status: 200 });
  }
);
