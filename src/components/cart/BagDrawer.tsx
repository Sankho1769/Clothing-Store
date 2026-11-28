"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, Trash2, Plus, Minus, ArrowRight, Tag } from "lucide-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { CommerceService } from "@/lib/commerce/commerce-service";

export function BagDrawer() {
  const {
    items,
    isOpen,
    closeBag,
    updateQuantity,
    removeItem,
    getSubtotalUSD,
    discountCode,
    discountMultiplier,
    applyDiscount,
    removeDiscount,
  } = useCartStore();

  const { currentRegion } = useMarketStore();
  const [promoInput, setPromoInput] = useState("");
  const [promoMessage, setPromoMessage] = useState<{ text: string; error: boolean } | null>(null);

  if (!isOpen) return null;

  const subtotalUSD = getSubtotalUSD();
  const formattedSubtotal = CommerceService.formatPrice(subtotalUSD, currentRegion);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyDiscount(promoInput);
    setPromoMessage({ text: res.message, error: !res.success });
    if (res.success) setPromoInput("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-elevated animate-in slide-in-from-right duration-300">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-brand-border flex items-center justify-between">
          <div>
            <h3 className="font-serif text-lg font-bold text-brand-black">Shopping Bag</h3>
            <span className="text-[11px] text-brand-muted uppercase tracking-wider">
              {items.length} {items.length === 1 ? "Item" : "Items"} • {currentRegion.name}
            </span>
          </div>
          <button
            onClick={closeBag}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-400 hover:text-black focus-visible:ring-2 focus-visible:ring-brand-pink outline-none transition-colors"
            aria-label="Close bag"
          >
            <X size={20} />
          </button>
        </div>

        {/* Free Shipping Progress Indicator */}
        <div className="bg-brand-softLemon px-6 py-2.5 border-b border-brand-border text-xs text-brand-black flex items-center justify-between">
          <span>Complimentary Worldwide Express</span>
          <span className="font-bold text-brand-pink">FREE</span>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-6 divide-y divide-brand-border" data-lenis-prevent>
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-brand-muted py-12">
              <span className="font-serif text-3xl font-bold text-neutral-300 mb-2">Empty Bag</span>
              <p>Your luxury shopping bag is currently empty.</p>
              <Link
                href="/women"
                onClick={closeBag}
                className="mt-6 px-6 py-3 bg-brand-black text-white text-[11px] font-bold uppercase tracking-wider hover:bg-brand-pink transition-colors"
              >
                Explore New Arrivals
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="py-4 flex space-x-4">
                <div className="w-16 h-20 bg-neutral-100 flex-shrink-0 overflow-hidden">
                  <img src={item.productImage} alt={item.productTitle} className="w-full h-full object-cover" />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between">
                      <h4 className="text-xs font-bold text-brand-black leading-tight">{item.productTitle}</h4>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="text-neutral-400 hover:text-brand-pink min-h-[44px] min-w-[44px] flex items-center justify-center p-1 ml-2 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                        aria-label="Remove item"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <p className="text-[11px] text-brand-muted mt-0.5">
                      {item.colorName} • Size {item.size}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {/* Quantity Controls with 44px Hit Areas */}
                    <div className="flex items-center border border-brand-border">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-500 hover:text-black hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="px-2 text-xs font-semibold tabular-nums text-brand-black">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-500 hover:text-black hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                        aria-label="Increase quantity"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    {/* Price */}
                    <div className="text-xs font-bold tabular-nums text-brand-black">
                      {CommerceService.formatPrice(item.unitPriceUSD * item.quantity, currentRegion)}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer & Checkout Call-to-Action */}
        {items.length > 0 && (
          <div className="p-6 border-t border-brand-border bg-brand-neutral/30 space-y-4">
            {/* Promo Code Input */}
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <div className="relative flex-1">
                <Tag size={13} className="absolute left-2.5 top-3 text-neutral-400" />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="VIP Promo (e.g. PINKLEMON10)"
                  className="w-full text-xs pl-8 pr-3 py-2 bg-white border border-brand-border rounded-none focus:outline-none focus:border-brand-pink"
                />
              </div>
              <button
                type="submit"
                className="px-3 bg-brand-black text-white text-[11px] font-bold uppercase tracking-wider hover:bg-neutral-800"
              >
                Apply
              </button>
            </form>

            {promoMessage && (
              <p className={`text-[11px] font-medium ${promoMessage.error ? "text-red-500" : "text-green-600"}`}>
                {promoMessage.text}
              </p>
            )}

            {discountCode && (
              <div className="flex items-center justify-between text-xs text-brand-pink bg-brand-softPink/50 px-2.5 py-1.5">
                <span>Code '{discountCode}' (10% Off)</span>
                <button onClick={removeDiscount} className="text-neutral-500 hover:text-black text-[10px] underline">
                  Remove
                </button>
              </div>
            )}

            {/* Subtotal */}
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-brand-muted">
                <span>Subtotal</span>
                <span className="tabular-nums text-brand-black font-semibold">{formattedSubtotal}</span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>Taxes &amp; Duties</span>
                <span className="text-brand-black">{currentRegion.taxIncluded ? "Included" : "Calculated at checkout"}</span>
              </div>
              <div className="flex justify-between text-brand-muted">
                <span>International Shipping</span>
                <span className="font-semibold text-brand-pink">Complimentary Express</span>
              </div>
            </div>

            {/* Checkout Action Button */}
            <Link
              href="/checkout"
              onClick={closeBag}
              className="w-full min-h-[48px] bg-brand-black text-white text-xs font-bold py-3.5 uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-brand-pink active:scale-98 transition-all shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            >
              <span>PROCEED TO SIMULATED CHECKOUT</span>
              <ArrowRight size={15} />
            </Link>

            <p className="text-[10px] text-center text-neutral-400">
              Simulated demonstration • No live charges are processed
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
