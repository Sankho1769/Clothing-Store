import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { withTransaction } from "@/lib/db/pool";
import { getOrCreateActiveCart, loadCartState } from "@/lib/commerce/cart-server";

export const dynamic = "force-dynamic";

const reserveSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            variantId: z.string().min(1).max(80),
            quantity: z.number().int().min(1).max(20),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

class InsufficientInventoryError extends Error {
  constructor(public variantId: string) {
    super(`Insufficient inventory for variant ${variantId}`);
  }
}

export const POST = withApiPipeline(
  {
    routeName: "POST /api/checkout/reserve",
    lane: "checkout",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "checkout_reserve",
      maxPerWindow: 20,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const body = await parseBoundedJsonBody(req, reserveSchema, {
        maxBytes: 16 * 1024,
        allowEmpty: true,
      });

      const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
      if (!meta.cartId) {
        throw new AppApiError(503, "CART_UNAVAILABLE", "Cart unavailable");
      }

      const timeoutMinutes = Number(process.env.INVENTORY_RESERVATION_TIMEOUT_MINUTES || 15);
      const inputItems = body.items;

      try {
        const reservedCount = await withTransaction(async (tx) => {
          await tx.query(`SELECT commerce.release_expired_reservations();`);
          await tx.query(`SELECT commerce.release_cart_reservation($1);`, [meta.cartId]);

          let targetItems = inputItems;
          if (!targetItems || targetItems.length === 0) {
            const cartState = await loadCartState(meta.cartId!, meta, tx);
            targetItems = cartState.items.map((it) => ({
              variantId: it.variantId,
              quantity: it.quantity,
            }));
          }

          if (targetItems.length === 0) {
            return 0;
          }

          for (const item of targetItems) {
            const res = await tx.query<{ ok: boolean }>(
              `SELECT commerce.reserve_inventory_atomic($1, $2, $3, $4) AS ok;`,
              [item.variantId, meta.cartId, item.quantity, timeoutMinutes]
            );
            if (!res.rows[0]?.ok) {
              throw new InsufficientInventoryError(item.variantId);
            }
          }

          return targetItems.length;
        });

        if (reservedCount === 0) {
          throw new AppApiError(400, "EMPTY_RESERVATION", "No items to reserve");
        }

        const expiresAt = new Date(Date.now() + timeoutMinutes * 60 * 1000).toISOString();
        return NextResponse.json(
          {
            reserved: true,
            cartId: meta.cartId,
            itemCount: reservedCount,
            expiresAt,
          },
          { status: 200 }
        );
      } catch (err) {
        if (err instanceof InsufficientInventoryError) {
          return NextResponse.json(
            {
              error: "Requested quantity is no longer available",
              code: "INSUFFICIENT_INVENTORY",
              variantId: err.variantId,
            },
            { status: 409 }
          );
        }
        throw err;
      }
  }
);

export const DELETE = withApiPipeline(
  {
    routeName: "DELETE /api/checkout/reserve",
    lane: "checkout",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "checkout_reserve_release",
      maxPerWindow: 30,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const meta = await getOrCreateActiveCart(req, { createIfMissing: false });
      if (!meta.cartId) {
        return NextResponse.json({ released: 0 }, { status: 200 });
      }
      const res = await withTransaction(async (tx) => {
        const r = await tx.query<{ released: number }>(
          `SELECT commerce.release_cart_reservation($1) AS released;`,
          [meta.cartId]
        );
        return Number(r.rows[0]?.released ?? 0);
      });
      return NextResponse.json({ released: res }, { status: 200 });
  }
);
