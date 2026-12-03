"use client";

import React, { useCallback, useEffect, useState } from "react";

interface OverviewData {
  admin: { id: string; email: string; role: string; aal: string };
  overview: {
    totalOrders: number;
    paidRevenueUsdCents: number;
    pendingOrders: number;
    cancelledOrders: number;
    lowStockVariantsCount: number;
    pendingReturnRequests: number;
    outboxPending: number;
    outboxDeadLetter: number;
  };
}

interface AdminProductRow {
  id: string;
  slug: string;
  title: string;
  department: string;
  category: string;
  basePriceUsd: number;
  status: string;
  isFeatured: boolean;
  variantCount: number;
}

interface InventoryRow {
  variant_id: string;
  sku: string;
  product_title: string;
  size: string;
  stocked_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
}

interface AdminOrderRow {
  id: string;
  customer_email: string;
  status: string;
  fulfillment_status: string;
  total_usd_cents: number;
  currency: string;
  is_demo_order: boolean;
  created_at: string;
}

type AdminTab = "overview" | "products" | "inventory" | "orders" | "discounts" | "customers" | "staff" | "audit";

export default function AdminDashboardPage() {
  const [phase, setPhase] = useState<"loading" | "login" | "mfa" | "ready">("loading");
  const [tab, setTab] = useState<AdminTab>("overview");
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [discounts, setDiscounts] = useState<
    Array<{ code: string; description: string; discount_type: string; value: number; uses_count: number; is_active: boolean }>
  >([]);
  const [customers, setCustomers] = useState<
    Array<{ id: string; email: string; firstName: string; lastName: string; isActive: boolean; orderCount: number }>
  >([]);
  const [staff, setStaff] = useState<
    Array<{ id: string; email: string; role: string; mfa_enabled: boolean; is_active: boolean }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; actor_role: string; action: string; resource_type: string; resource_id: string; created_at: string }>
  >([]);

  const loadDashboard = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.status === 401) {
      setPhase("login");
      return;
    }
    if (res.status === 403) {
      const data = await res.json().catch(() => ({}));
      if (data?.code === "MFA_REQUIRED") {
        setPhase("mfa");
        return;
      }
      setError(data?.detail || data?.message || "Access denied.");
      setPhase("ready");
      return;
    }
    if (!res.ok) {
      setError("Failed to load administrative overview.");
      setPhase("login");
      return;
    }
    const json = (await res.json()) as OverviewData;
    setOverview(json);
    setPhase("ready");
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setPhase("login");
          return;
        }
        if (res.status === 403) {
          const data = await res.json().catch(() => ({}));
          if (!active) return;
          if (data?.code === "MFA_REQUIRED") {
            setPhase("mfa");
            return;
          }
          setError(data?.detail || data?.message || "Access denied.");
          setPhase("ready");
          return;
        }
        if (!res.ok) {
          setError("Failed to load administrative overview.");
          setPhase("login");
          return;
        }
        const json = (await res.json()) as OverviewData;
        if (active) {
          setOverview(json);
          setPhase("ready");
        }
      })
      .catch(() => {
        if (active) {
          setError("Unable to reach administrative overview endpoint.");
          setPhase("login");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadTabData = useCallback(async (selected: AdminTab) => {
    setError(null);
    if (selected === "overview") {
      await loadDashboard();
      return;
    }
    const endpoint =
      selected === "products"
        ? "/api/admin/products"
        : selected === "inventory"
          ? "/api/admin/inventory"
          : selected === "orders"
            ? "/api/admin/orders"
            : selected === "discounts"
              ? "/api/admin/discounts"
              : selected === "customers"
                ? "/api/admin/customers"
                : selected === "staff"
                  ? "/api/admin/staff"
                  : "/api/admin/audit-logs";

    const res = await fetch(endpoint, { cache: "no-store" });
    if (res.status === 403) {
      setError("Your administrative role does not permit viewing this module.");
      return;
    }
    if (!res.ok) {
      setError(`Failed to load ${selected} data (${res.status}).`);
      return;
    }
    const data = await res.json();
    if (selected === "products") setProducts(data.products ?? []);
    if (selected === "inventory") setInventory(data.levels ?? []);
    if (selected === "orders") setOrders(data.orders ?? []);
    if (selected === "discounts") setDiscounts(data.discounts ?? []);
    if (selected === "customers") setCustomers(data.customers ?? []);
    if (selected === "staff") setStaff(data.staff ?? []);
    if (selected === "audit") setAuditLogs(data.auditLogs ?? []);
  }, [loadDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.detail || data?.error || "Administrative login failed.");
      return;
    }
    setPassword("");
    setPhase("mfa");
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: totpCode.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data?.detail || data?.error || "MFA verification failed.");
      return;
    }
    setTotpCode("");
    await loadDashboard();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setOverview(null);
    setPhase("login");
  };

  const handleRestock = async (variantId: string) => {
    setError(null);
    setStatusMessage(null);
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variantId,
        deltaStocked: 5,
        movementType: "restock",
        reason: "Admin console +5 restock adjustment",
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data?.detail || "Unable to adjust stock.");
      return;
    }
    setStatusMessage(`Added +5 stocked units to ${variantId}.`);
    await loadTabData("inventory");
  };

  return (
    <main className="min-h-screen bg-[#0c0c0d] px-6 py-10 text-zinc-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-zinc-400">
              Zequee Internal Operations
            </p>
            <h1 className="text-2xl font-medium tracking-tight">Protected Admin Console (AAL2)</h1>
          </div>
          {phase === "ready" && overview && (
            <div className="flex items-center gap-4 text-xs text-zinc-300">
              <span>
                {overview.admin.email} · <strong>{overview.admin.role}</strong> ({overview.admin.aal})
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded border border-zinc-700 px-3 py-1.5 hover:bg-zinc-800"
              >
                Sign Out
              </button>
            </div>
          )}
        </header>

        {error && (
          <div className="rounded border border-red-700/70 bg-red-950/40 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}
        {statusMessage && (
          <div className="rounded border border-emerald-700/70 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
            {statusMessage}
          </div>
        )}

        {phase === "loading" && <p className="text-sm text-zinc-400">Verifying administrative session…</p>}

        {phase === "login" && (
          <form onSubmit={handleLogin} className="max-w-md space-y-4 rounded border border-zinc-800 bg-zinc-900/50 p-6">
            <h2 className="text-lg font-medium">Primary Admin Authentication</h2>
            <label className="block space-y-1 text-xs uppercase tracking-wider text-zinc-400">
              <span>Admin Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="block space-y-1 text-xs uppercase tracking-wider text-zinc-400">
              <span>Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </label>
            <button type="submit" className="w-full rounded bg-white px-4 py-2 text-sm font-medium text-black">
              Continue to MFA
            </button>
          </form>
        )}

        {phase === "mfa" && (
          <form onSubmit={handleMfaVerify} className="max-w-md space-y-4 rounded border border-zinc-800 bg-zinc-900/50 p-6">
            <h2 className="text-lg font-medium">Step-Up Verification (AAL2 TOTP)</h2>
            <label className="block space-y-1 text-xs uppercase tracking-wider text-zinc-400">
              <span>6-Digit Authenticator Code</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </label>
            <button type="submit" className="w-full rounded bg-white px-4 py-2 text-sm font-medium text-black">
              Verify AAL2 Session
            </button>
          </form>
        )}

        {phase === "ready" && (
          <>
            <nav className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
              {(["overview", "products", "inventory", "orders", "discounts", "customers", "staff", "audit"] as AdminTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    void loadTabData(t);
                  }}
                  className={`rounded px-3 py-1.5 text-xs uppercase tracking-wider ${
                    tab === t ? "bg-white text-black" : "border border-zinc-800 text-zinc-300 hover:bg-zinc-900"
                  }`}
                >
                  {t}
                </button>
              ))}
            </nav>

            {tab === "overview" && overview && (
              <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded border border-zinc-800 bg-zinc-900/40 p-4">
                  <p className="text-xs text-zinc-400">Total Orders</p>
                  <p className="mt-1 text-2xl font-medium">{overview.overview.totalOrders}</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-900/40 p-4">
                  <p className="text-xs text-zinc-400">Paid Revenue (USD)</p>
                  <p className="mt-1 text-2xl font-medium">
                    ${(overview.overview.paidRevenueUsdCents / 100).toFixed(2)}
                  </p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-900/40 p-4">
                  <p className="text-xs text-zinc-400">Low-Stock SKUs</p>
                  <p className="mt-1 text-2xl font-medium">{overview.overview.lowStockVariantsCount}</p>
                </div>
                <div className="rounded border border-zinc-800 bg-zinc-900/40 p-4">
                  <p className="text-xs text-zinc-400">Pending Returns / Outbox DLQ</p>
                  <p className="mt-1 text-2xl font-medium">
                    {overview.overview.pendingReturnRequests} / {overview.overview.outboxDeadLetter}
                  </p>
                </div>
              </section>
            )}

            {tab === "products" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">Title</th>
                      <th className="p-3">Dept / Category</th>
                      <th className="p-3">Base Price</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Variants</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.length === 0 ? (
                      <tr><td colSpan={5} className="p-4 text-zinc-400">No catalogue rows found.</td></tr>
                    ) : (
                      products.map((p) => (
                        <tr key={p.id} className="border-b border-zinc-900">
                          <td className="p-3 font-medium">{p.title}</td>
                          <td className="p-3 text-zinc-400">{p.department} / {p.category}</td>
                          <td className="p-3">${p.basePriceUsd}</td>
                          <td className="p-3">{p.status}</td>
                          <td className="p-3">{p.variantCount}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === "inventory" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">SKU</th>
                      <th className="p-3">Product / Size</th>
                      <th className="p-3">Stocked</th>
                      <th className="p-3">Reserved</th>
                      <th className="p-3">Available</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.length === 0 ? (
                      <tr><td colSpan={6} className="p-4 text-zinc-400">No inventory records available.</td></tr>
                    ) : (
                      inventory.map((row) => (
                        <tr key={row.variant_id} className="border-b border-zinc-900">
                          <td className="p-3 font-mono text-xs">{row.sku}</td>
                          <td className="p-3">{row.product_title} ({row.size})</td>
                          <td className="p-3">{row.stocked_quantity}</td>
                          <td className="p-3">{row.reserved_quantity}</td>
                          <td className="p-3">{row.available_quantity}</td>
                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() => void handleRestock(row.variant_id)}
                              className="rounded border border-zinc-700 px-2 py-1 text-xs hover:bg-zinc-800"
                            >
                              +5 Restock
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === "orders" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">Order ID</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Payment / Fulfillment</th>
                      <th className="p-3">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.length === 0 ? (
                      <tr><td colSpan={4} className="p-4 text-zinc-400">No orders recorded yet.</td></tr>
                    ) : (
                      orders.map((o) => (
                        <tr key={o.id} className="border-b border-zinc-900">
                          <td className="p-3 font-mono text-xs">{o.id}</td>
                          <td className="p-3">{o.customer_email}</td>
                          <td className="p-3">{o.status} / {o.fulfillment_status}</td>
                          <td className="p-3">${(o.total_usd_cents / 100).toFixed(2)} {o.currency}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === "discounts" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">Code</th>
                      <th className="p-3">Type / Value</th>
                      <th className="p-3">Uses</th>
                      <th className="p-3">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {discounts.length === 0 ? (
                      <tr><td colSpan={4} className="p-4 text-zinc-400">No discounts configured.</td></tr>
                    ) : (
                      discounts.map((d) => (
                        <tr key={d.code} className="border-b border-zinc-900">
                          <td className="p-3 font-mono text-xs">{d.code}</td>
                          <td className="p-3">{d.discount_type} ({d.value})</td>
                          <td className="p-3">{d.uses_count}</td>
                          <td className="p-3">{d.is_active ? "Active" : "Inactive"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === "customers" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Orders</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.length === 0 ? (
                      <tr><td colSpan={4} className="p-4 text-zinc-400">No customer records found.</td></tr>
                    ) : (
                      customers.map((c) => (
                        <tr key={c.id} className="border-b border-zinc-900">
                          <td className="p-3">{c.firstName} {c.lastName}</td>
                          <td className="p-3 text-zinc-400">{c.email}</td>
                          <td className="p-3">{c.orderCount}</td>
                          <td className="p-3">{c.isActive ? "Active" : "Suspended"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === "staff" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">MFA</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.length === 0 ? (
                      <tr><td colSpan={4} className="p-4 text-zinc-400">No staff accounts found.</td></tr>
                    ) : (
                      staff.map((s) => (
                        <tr key={s.id} className="border-b border-zinc-900">
                          <td className="p-3">{s.email}</td>
                          <td className="p-3 font-mono text-xs">{s.role}</td>
                          <td className="p-3">{s.mfa_enabled ? "Enabled" : "Unenrolled"}</td>
                          <td className="p-3">{s.is_active ? "Active" : "Disabled"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {tab === "audit" && (
              <section className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase text-zinc-400">
                    <tr>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Action</th>
                      <th className="p-3">Resource</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.length === 0 ? (
                      <tr><td colSpan={4} className="p-4 text-zinc-400">No audit entries available.</td></tr>
                    ) : (
                      auditLogs.map((a) => (
                        <tr key={a.id} className="border-b border-zinc-900">
                          <td className="p-3 text-xs text-zinc-400">{a.created_at}</td>
                          <td className="p-3">{a.actor_role}</td>
                          <td className="p-3 font-mono text-xs">{a.action}</td>
                          <td className="p-3 text-xs">{a.resource_type}:{a.resource_id}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
