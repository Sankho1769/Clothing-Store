"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { User, Package, MapPin, Heart, LogOut, Loader2 } from "lucide-react";
import { useWishlistStore } from "@/lib/store/useWishlistStore";

interface AccountCustomer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  tier: string;
  isVerified: boolean;
}

interface AccountOrder {
  id: string;
  status: string;
  totalUsdCents: number;
  currency: string;
  createdAt: string;
  isDemoOrder: boolean;
}

interface AccountAddress {
  id: string;
  label: string;
  firstName: string;
  lastName: string;
  line1: string;
  city: string;
  postalCode: string;
  countryCode: string;
  isDefault: boolean;
}

export default function AccountPage() {
  const [activeTab, setActiveTab] = useState<"orders" | "profile" | "addresses">("orders");
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<AccountCustomer | null>(null);
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [addresses, setAddresses] = useState<AccountAddress[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Auth form states
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const loadAccount = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sessionRes = await fetch("/api/auth/session", { credentials: "include" });
      if (!sessionRes.ok) {
        throw new Error("Unable to verify session");
      }
      const sessionData = await sessionRes.json();
      if (!sessionData.authenticated || !sessionData.customer) {
        setCustomer(null);
        setOrders([]);
        setAddresses([]);
        return;
      }

      const accRes = await fetch("/api/account", { credentials: "include" });
      if (!accRes.ok) {
        throw new Error("Unable to load account records");
      }
      const accData = await accRes.json();
      setCustomer(accData.customer);
      setOrders(accData.orders || []);
      setAddresses(accData.addresses || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load account");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email, password }
          : { email, password, firstName, lastName };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.issues?.[0] || data.error || "Authentication failed");
        return;
      }
      if (authMode === "register") {
        // Log in cleanly after registration
        await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ email, password }),
        });
      }
      await loadAccount();
    } catch {
      setErrorMsg("Unable to connect to authentication service");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setCustomer(null);
    setOrders([]);
    setAddresses([]);
    useWishlistStore.getState().clearWishlist();
    if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "CLEAR_PRIVATE_CACHES" });
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-7xl mx-auto px-4 py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 size={24} className="animate-spin text-brand-pink" />
        <p className="text-xs font-bold uppercase tracking-widest text-brand-muted">
          Verifying Zequee Client Session...
        </p>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-16 sm:py-24">
        <div className="border border-brand-border bg-white p-8 shadow-subtle space-y-6">
          <div className="text-center space-y-1">
            <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block">
              ZEQUEE CLIENT PORTAL
            </span>
            <h1 className="font-serif text-3xl font-extrabold text-brand-black">
              {authMode === "login" ? "Sign In" : "Create Client Account"}
            </h1>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs" role="alert">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4 text-xs">
            {authMode === "register" && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="First Name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="p-3 min-h-[44px] border border-brand-border focus:outline-none focus:border-brand-pink"
                />
                <input
                  type="text"
                  required
                  placeholder="Last Name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="p-3 min-h-[44px] border border-brand-border focus:outline-none focus:border-brand-pink"
                />
              </div>
            )}

            <input
              type="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 min-h-[44px] border border-brand-border focus:outline-none focus:border-brand-pink"
            />
            <input
              type="password"
              required
              placeholder="Password (min 10 chars, upper, lower, number)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 min-h-[44px] border border-brand-border focus:outline-none focus:border-brand-pink"
            />

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3.5 bg-brand-black text-white font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors disabled:opacity-50"
            >
              {authBusy ? "PROCESSING..." : authMode === "login" ? "SIGN IN" : "REGISTER"}
            </button>
          </form>

          <div className="text-center text-xs text-brand-muted pt-2 border-t border-brand-border">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setAuthMode(authMode === "login" ? "register" : "login");
              }}
              className="font-bold text-brand-black hover:text-brand-pink underline"
            >
              {authMode === "login"
                ? "New client? Register an account"
                : "Already registered? Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="pb-6 border-b border-brand-border mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
            AUTHENTICATED CLIENT PORTAL
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black">
            Private Client Profile
          </h1>
          <p className="text-xs text-brand-muted mt-1">
            {customer.firstName} {customer.lastName} • {customer.tier}
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-brand-border text-xs font-bold uppercase tracking-wider hover:border-brand-black"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </div>

      {errorMsg && (
        <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-700 text-xs" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-3 space-y-1 text-xs">
          <button
            onClick={() => setActiveTab("orders")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-left font-bold transition-colors ${
              activeTab === "orders" ? "bg-brand-black text-white" : "bg-brand-neutral text-brand-black hover:bg-neutral-200"
            }`}
          >
            <Package size={15} />
            <span>Order History ({orders.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("profile")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-left font-bold transition-colors ${
              activeTab === "profile" ? "bg-brand-black text-white" : "bg-brand-neutral text-brand-black hover:bg-neutral-200"
            }`}
          >
            <User size={15} />
            <span>Personal Details</span>
          </button>

          <button
            onClick={() => setActiveTab("addresses")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-left font-bold transition-colors ${
              activeTab === "addresses" ? "bg-brand-black text-white" : "bg-brand-neutral text-brand-black hover:bg-neutral-200"
            }`}
          >
            <MapPin size={15} />
            <span>Saved Addresses ({addresses.length})</span>
          </button>

          <Link
            href="/wishlist"
            className="w-full flex items-center gap-3 px-4 py-3 text-left font-bold bg-brand-neutral text-brand-black hover:bg-neutral-200 transition-colors"
          >
            <Heart size={15} />
            <span>Client Wishlist</span>
          </Link>
        </div>

        <div className="lg:col-span-9">
          {activeTab === "orders" && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl font-bold text-brand-black border-b border-brand-border pb-3">
                Archival Orders &amp; Dispatch Tracking
              </h2>
              {orders.length === 0 ? (
                <div className="p-8 border border-brand-border bg-white text-center text-xs text-brand-muted space-y-3">
                  <p>No orders recorded for this account yet.</p>
                  <Link href="/shop" className="inline-block px-5 py-2.5 bg-brand-black text-white font-bold uppercase tracking-wider">
                    Explore Collections
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div key={order.id} className="border border-brand-border p-5 bg-white shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-serif font-bold text-sm text-brand-black">{order.id}</span>
                          <span className="text-[10px] font-bold bg-brand-softPink text-brand-pink px-2 py-0.5 uppercase">
                            {order.status}
                          </span>
                          {order.isDemoOrder && (
                            <span className="text-[10px] font-bold bg-neutral-100 text-neutral-600 px-2 py-0.5 uppercase">
                              DEMO ORDER
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-neutral-400 mt-1 block">
                          Placed on {new Date(order.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="text-right self-end sm:self-auto">
                        <span className="text-sm font-bold tabular-nums text-brand-black block">
                          ${(order.totalUsdCents / 100).toFixed(2)} {order.currency}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="space-y-6 bg-white p-6 border border-brand-border">
              <h2 className="font-serif text-xl font-bold text-brand-black border-b border-brand-border pb-3">
                Client Profile Information
              </h2>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-brand-muted block">First Name:</span>
                  <span className="font-bold text-brand-black">{customer.firstName}</span>
                </div>
                <div>
                  <span className="text-brand-muted block">Last Name:</span>
                  <span className="font-bold text-brand-black">{customer.lastName}</span>
                </div>
                <div>
                  <span className="text-brand-muted block">Email:</span>
                  <span className="font-bold text-brand-black">{customer.email}</span>
                </div>
                <div>
                  <span className="text-brand-muted block">VIP Tier:</span>
                  <span className="font-bold text-brand-pink">{customer.tier}</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "addresses" && (
            <div className="space-y-6 bg-white p-6 border border-brand-border">
              <h2 className="font-serif text-xl font-bold text-brand-black border-b border-brand-border pb-3">
                Saved Delivery Addresses
              </h2>
              {addresses.length === 0 ? (
                <p className="text-xs text-brand-muted">No saved delivery addresses yet.</p>
              ) : (
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="p-4 border border-brand-border text-xs">
                      <span className="font-bold text-brand-black block mb-1">{addr.label}</span>
                      <p className="text-neutral-700">{addr.firstName} {addr.lastName}</p>
                      <p className="text-neutral-700">{addr.line1}</p>
                      <p className="text-neutral-700">{addr.city}, {addr.postalCode}, {addr.countryCode}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
