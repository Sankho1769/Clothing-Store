"use client";

import React, { useState } from "react";
import Link from "next/link";
import { User, Package, MapPin, Heart, Shield, LogOut } from "lucide-react";

export default function AccountPage() {
  const [activeTab, setActiveTab] = useState<"orders" | "profile" | "addresses">("orders");

  const mockOrders = [
    {
      id: "PKLM-718291",
      date: "May 14, 2026",
      status: "Delivered",
      total: "$680.00",
      items: "Sculptural Silk Trench Coat (Size S, Signature Pink)",
    },
    {
      id: "PKLM-639102",
      date: "April 02, 2026",
      status: "Delivered",
      total: "$520.00",
      items: "Architectural Wool Blazer (Size 40R, Ink Black)",
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="pb-6 border-b border-brand-border mb-8">
        <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
          CLIENT PORTAL (PROTOTYPE)
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black">
          Private Client Profile
        </h1>
        <p className="text-xs text-brand-muted mt-1">Elena Vandermeer • VIP Private Atelier Member</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Navigation Sidebar (3 cols) */}
        <div className="lg:col-span-3 space-y-1 text-xs">
          <button
            onClick={() => setActiveTab("orders")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-left font-bold transition-colors ${
              activeTab === "orders" ? "bg-brand-black text-white" : "bg-brand-neutral text-brand-black hover:bg-neutral-200"
            }`}
          >
            <Package size={15} />
            <span>Order History (2)</span>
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
            <span>Saved Addresses</span>
          </button>

          <Link
            href="/wishlist"
            className="w-full flex items-center gap-3 px-4 py-3 text-left font-bold bg-brand-neutral text-brand-black hover:bg-neutral-200 transition-colors"
          >
            <Heart size={15} />
            <span>Client Wishlist</span>
          </Link>
        </div>

        {/* Content Area (9 cols) */}
        <div className="lg:col-span-9">
          {activeTab === "orders" && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl font-bold text-brand-black border-b border-brand-border pb-3">
                Archival Orders &amp; Dispatch Tracking
              </h2>
              <div className="space-y-4">
                {mockOrders.map((order) => (
                  <div key={order.id} className="border border-brand-border p-5 bg-white shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-serif font-bold text-sm text-brand-black">{order.id}</span>
                        <span className="text-[10px] font-bold bg-green-100 text-green-800 px-2 py-0.5 uppercase">
                          {order.status}
                        </span>
                      </div>
                      <p className="text-xs text-brand-muted mt-1">{order.items}</p>
                      <span className="text-[11px] text-neutral-400 mt-1 block">Placed on {order.date}</span>
                    </div>

                    <div className="text-right self-end sm:self-auto">
                      <span className="text-sm font-bold tabular-nums text-brand-black block">{order.total}</span>
                      <button
                        onClick={() => alert(`Simulated tracking for ${order.id}: Dispatched via DHL Express.`)}
                        className="text-[11px] font-semibold text-brand-pink hover:underline mt-1"
                      >
                        Track Package →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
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
                  <span className="font-bold text-brand-black">Elena</span>
                </div>
                <div>
                  <span className="text-brand-muted block">Last Name:</span>
                  <span className="font-bold text-brand-black">Vandermeer</span>
                </div>
                <div>
                  <span className="text-brand-muted block">Email:</span>
                  <span className="font-bold text-brand-black">elena.vandermeer@fashionatelier.com</span>
                </div>
                <div>
                  <span className="text-brand-muted block">VIP Tier:</span>
                  <span className="font-bold text-brand-pink">Atelier Private Member</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "addresses" && (
            <div className="space-y-6 bg-white p-6 border border-brand-border">
              <h2 className="font-serif text-xl font-bold text-brand-black border-b border-brand-border pb-3">
                Saved Delivery Addresses
              </h2>
              <div className="p-4 border border-brand-pink bg-brand-softPink/20 text-xs">
                <span className="font-bold text-brand-black block mb-1">Default Address:</span>
                <p className="text-neutral-700">Elena Vandermeer</p>
                <p className="text-neutral-700">450 Fashion Avenue, Penthouse 12B</p>
                <p className="text-neutral-700">New York, NY 10018, United States</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
