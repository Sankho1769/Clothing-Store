import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db/pool";
import { getOrCreateActiveCart, loadCartState } from "@/lib/commerce/cart-server";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
} from "@/lib/security/http";

const reserveSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().min(1).max(80),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .optional(),
});

class InsufficientInventoryError extends Error {
  constructor(public variantId: string) {
    super(`Insufficient inventory for variant ${variantId}`);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();
    const rl = await enforceRateLimit(req, "checkout_reserve", 20, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const body = await req.json().catch(() => ({}));
    const parsed = reserveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reservation payload" }, { status: 400 });
    }

    const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
    if (!meta.cartId) {
      return NextResponse.json({ error: "Cart unavailable" }, { status: 503 });
    }

    const timeoutMinutes = Number(process.env.INVENTORY_RESERVATION_TIMEOUT_MINUTES || 15);
    const inputItems = parsed.data.items;

    const reservedCount = await withTransaction(async (tx) => {
      await tx.query(`SELECT commerce.release_expired_reservations();`);
      // Release any previous uncompleted hold for this cart before re-reserving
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
      return NextResponse.json({ error: "No items to reserve" }, { status: 400 });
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
    console.error("[POST /api/checkout/reserve] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Reservation service unavailable" }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();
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
  } catch (err) {
    console.error("[DELETE /api/checkout/reserve] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Reservation release failed" }, { status: 503 });
  }
}
