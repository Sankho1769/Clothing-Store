"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Trash2, Plus, Minus, ShieldCheck, Tag } from "lucide-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { CommerceService } from "@/lib/commerce/commerce-service";

export default function BagPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    getSubtotalUSD,
    discountCode,
    applyDiscount,
    removeDiscount,
  } = useCartStore();

  const { currentRegion } = useMarketStore();
  const subtotalUSD = getSubtotalUSD();
  const formattedSubtotal = CommerceService.formatPrice(subtotalUSD, currentRegion);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black mb-8 border-b border-brand-border pb-4">
        Shopping Bag ({items.length})
      </h1>

      {items.length === 0 ? (
        <div className="text-center py-20 border border-neutral-200">
          <p className="text-sm text-brand-muted mb-4">Your bag is empty.</p>
          <Link
            href="/women"
            className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink"
          >
            Browse Collections
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Items List (8 cols) */}
          <div className="lg:col-span-8 divide-y divide-brand-border">
            {items.map((item) => (
              <div key={item.id} className="py-6 flex gap-6">
                <div className="w-24 h-32 bg-neutral-100 flex-shrink-0 overflow-hidden">
                  <img src={item.productImage} alt={item.productTitle} className="w-full h-full object-cover" />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start">
                      <Link href={`/products/${item.productSlug}`} className="font-serif text-base font-bold text-brand-black hover:text-brand-pink">
                        {item.productTitle}
                      </Link>
                      <button onClick={() => removeItem(item.id)} className="text-neutral-400 hover:text-brand-pink hit-slop p-1">
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <p className="text-xs text-brand-muted mt-1">
                      Color: {item.colorName} • Size: {item.size}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <div className="flex items-center border border-brand-border">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="px-3 py-1.5 text-neutral-500 hover:text-black">
                        <Minus size={12} />
                      </button>
                      <span className="px-4 text-xs font-semibold tabular-nums">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="px-3 py-1.5 text-neutral-500 hover:text-black">
                        <Plus size={12} />
                      </button>
                    </div>

                    <span className="text-sm font-bold tabular-nums text-brand-black">
                      {CommerceService.formatPrice(item.unitPriceUSD * item.quantity, currentRegion)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary (4 cols) */}
          <div className="lg:col-span-4 bg-brand-neutral p-6 sm:p-8 space-y-6 self-start border border-brand-border">
            <h3 className="font-serif text-lg font-bold text-brand-black">Order Summary</h3>

            <div className="space-y-3 text-xs border-b border-brand-border pb-4">
              <div className="flex justify-between text-brand-muted">
                <span>Subtotal</span>
                <span className="tabular-nums font-bold text-brand-black">{formattedSubtotal}</span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>Estimated Taxes &amp; Duties</span>
                <span className="text-brand-black">{currentRegion.taxIncluded ? "Included" : "Calculated at checkout"}</span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>Shipping ({currentRegion.name})</span>
                <span className="font-semibold text-brand-pink">Complimentary Express</span>
              </div>
            </div>

            <div className="flex justify-between text-sm font-bold text-brand-black pt-2">
              <span>Total Amount</span>
              <span className="tabular-nums text-lg text-brand-black">{formattedSubtotal}</span>
            </div>

            <Link
              href="/checkout"
              className="w-full bg-brand-black text-white text-xs font-bold py-4 uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-brand-pink transition-colors shadow-subtle"
            >
              <span>PROCEED TO CHECKOUT</span>
              <ArrowRight size={15} />
            </Link>

            <div className="text-[11px] text-neutral-500 flex items-center gap-2 justify-center pt-2">
              <ShieldCheck size={14} className="text-green-600" />
              <span>Simulated prototype • No charges applied</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
