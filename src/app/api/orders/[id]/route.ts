import { NextRequest, NextResponse } from "next/server";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withApiPipeline(
    {
      routeName: "GET /api/orders/[id]",
      requireCsrf: false,
      privateResponse: true,
      rateLimit: { scope: "orders_read", maxPerWindow: 60, windowSeconds: 60 },
    },
    async () => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const { id } = await context.params;
    const orderRes = await dbQuery<{
      id: string;
      status: string;
      fulfillment_status: string;
      currency: string;
      region_code: string;
      subtotal_usd_cents: number;
      discount_usd_cents: number;
      tax_usd_cents: number;
      shipping_usd_cents: number;
      total_usd_cents: number;
      discount_code: string | null;
      carrier: string | null;
      tracking_number: string | null;
      created_at: string;
      cancelled_at: string | null;
      delivered_at: string | null;
    }>(
      `SELECT id, status, fulfillment_status, currency, region_code,
              subtotal_usd_cents, discount_usd_cents, tax_usd_cents, shipping_usd_cents, total_usd_cents,
              discount_code, carrier, tracking_number, created_at, cancelled_at, delivered_at
       FROM commerce."order"
       WHERE id = $1 AND customer_id = $2
       LIMIT 1;`,
      [id, customer.id]
    );

    if (orderRes.rows.length === 0) {
      throw new AppApiError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    const [itemsRes, returnsRes] = await Promise.all([
      dbQuery<{
        id: string;
        product_id: string;
        variant_id: string;
        sku: string;
        product_title: string;
        size: string;
        color_name: string;
        unit_price_usd_cents: number;
        quantity: number;
        line_total_usd_cents: number;
      }>(
        `SELECT id, product_id, variant_id, sku, product_title, size, color_name,
                unit_price_usd_cents, quantity, line_total_usd_cents
         FROM commerce.order_item
         WHERE order_id = $1;`,
        [id]
      ),
      dbQuery<{
        id: string;
        status: string;
        reason: string;
        requested_refund_cents: number;
        approved_refund_cents: number | null;
        created_at: string;
      }>(
        `SELECT id, status, reason, requested_refund_cents, approved_refund_cents, created_at
         FROM commerce.return_request
         WHERE order_id = $1
         ORDER BY created_at DESC;`,
        [id]
      ),
    ]);

    const o = orderRes.rows[0];
    return NextResponse.json(
      {
        order: {
          id: o.id,
          status: o.status,
          fulfillmentStatus: o.fulfillment_status,
          currency: o.currency,
          regionCode: o.region_code,
          subtotalUsdCents: Number(o.subtotal_usd_cents),
          discountUsdCents: Number(o.discount_usd_cents),
          taxUsdCents: Number(o.tax_usd_cents),
          shippingUsdCents: Number(o.shipping_usd_cents),
          totalUsdCents: Number(o.total_usd_cents),
          discountCode: o.discount_code,
          carrier: o.carrier,
          trackingNumber: o.tracking_number,
          createdAt: o.created_at,
          cancelledAt: o.cancelled_at,
          deliveredAt: o.delivered_at,
          items: itemsRes.rows.map((i) => ({
            id: i.id,
            productId: i.product_id,
            variantId: i.variant_id,
            sku: i.sku,
            title: i.product_title,
            size: i.size,
            colorName: i.color_name,
            unitPriceUsdCents: Number(i.unit_price_usd_cents),
            quantity: Number(i.quantity),
            lineTotalUsdCents: Number(i.line_total_usd_cents),
          })),
          returns: returnsRes.rows.map((r) => ({
            id: r.id,
            status: r.status,
            reason: r.reason,
            requestedRefundCents: Number(r.requested_refund_cents),
            approvedRefundCents: r.approved_refund_cents ? Number(r.approved_refund_cents) : null,
            createdAt: r.created_at,
          })),
        },
      },
      { status: 200 }
    );
  })(req);
}
