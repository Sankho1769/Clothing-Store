import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

const addressSchema = z
  .object({
    label: z.string().trim().min(1).max(40).default("Primary"),
    firstName: z.string().trim().min(1).max(50),
    lastName: z.string().trim().min(1).max(50),
    line1: z.string().trim().min(3).max(160),
    city: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().min(2).max(20),
    countryCode: z.string().trim().min(2).max(2).toUpperCase(),
    phone: z.string().trim().max(30).optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/account",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "account_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const [ordersRes, addressesRes] = await Promise.all([
        dbQuery<{
          id: string;
          status: string;
          total_usd_cents: number;
          currency: string;
          created_at: string;
          is_demo_order: boolean;
        }>(
          `SELECT id, status, total_usd_cents, currency, created_at, is_demo_order
           FROM commerce."order"
           WHERE customer_id = $1
           ORDER BY created_at DESC
           LIMIT 50;`,
          [customer.id]
        ),
        dbQuery<{
          id: string;
          label: string;
          first_name: string;
          last_name: string;
          line1: string;
          city: string;
          postal_code: string;
          country_code: string;
          phone: string | null;
          is_default: boolean;
        }>(
          `SELECT id, label, first_name, last_name, line1, city, postal_code, country_code, phone, is_default
           FROM commerce.customer_address
           WHERE customer_id = $1
           ORDER BY is_default DESC, created_at DESC;`,
          [customer.id]
        ),
      ]);

      return NextResponse.json(
        {
          customer,
          orders: ordersRes.rows.map((o) => ({
            id: o.id,
            status: o.status,
            totalUsdCents: o.total_usd_cents,
            currency: o.currency,
            createdAt: o.created_at,
            isDemoOrder: o.is_demo_order,
          })),
          addresses: addressesRes.rows.map((a) => ({
            id: a.id,
            label: a.label,
            firstName: a.first_name,
            lastName: a.last_name,
            line1: a.line1,
            city: a.city,
            postalCode: a.postal_code,
            countryCode: a.country_code,
            phone: a.phone,
            isDefault: a.is_default,
          })),
        },
        { status: 200 }
      );
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/account",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "account_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const d = await parseBoundedJsonBody(req, addressSchema, { maxBytes: 16 * 1024 });
      const inserted = await dbQuery<{ id: string }>(
        `INSERT INTO commerce.customer_address (
           customer_id, label, first_name, last_name, line1, city, postal_code, country_code, phone
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id;`,
        [
          customer.id,
          d.label,
          d.firstName,
          d.lastName,
          d.line1,
          d.city,
          d.postalCode,
          d.countryCode,
          d.phone ?? null,
        ],
        { retryTransient: false }
      );

      return NextResponse.json(
        { message: "Address saved", addressId: inserted.rows[0].id },
        { status: 201 }
      );
  }
);
