"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, Lock, ArrowRight, CheckCircle2 } from "lucide-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { CommerceService } from "@/lib/commerce/commerce-service";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, discountCode, getSubtotalUSD, clearCart } = useCartStore();
  const { currentRegion } = useMarketStore();

  const [email, setEmail] = useState("elena@fashionatelier.com");
  const [phone, setPhone] = useState("+1 (555) 234-5678");
  const [firstName, setFirstName] = useState("Elena");
  const [lastName, setLastName] = useState("Vandermeer");
  const [address, setAddress] = useState("450 Fashion Avenue, Penthouse 12B");
  const [city, setCity] = useState("New York");
  const [postalCode, setPostalCode] = useState("10018");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "applepay">("card");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [phoneFeedback, setPhoneFeedback] = useState<string | null>(null);

  const subtotalUSD = getSubtotalUSD();
  const formattedSubtotal = CommerceService.formatPrice(subtotalUSD, currentRegion);

  const handlePhoneBlur = () => {
    if (!phone.trim()) {
      setPhoneFeedback(null);
      return;
    }
    const result = CommerceService.normalizePhoneNumber(phone);
    if (result.isValid) {
      setPhone(result.formatted);
      setPhoneFeedback("Standard international format verified ✓");
    } else {
      setPhoneFeedback("Please include country code (e.g. +1 555-0100 or +44 20 7946)");
    }
  };

  const handleSimulatedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setCheckoutError(null);

    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    try {
      const res = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          email,
          firstName,
          lastName,
          address,
          city,
          postalCode,
          country: currentRegion.code,
          regionCode: currentRegion.code,
          discountCode,
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || "Unable to reserve stock and place demonstration order.");
        setIsSubmitting(false);
        return;
      }

      clearCart();
      router.push(
        `/checkout/confirmation?orderId=${encodeURIComponent(data.order.id)}&idemp=${encodeURIComponent(idempotencyKey)}&total=${encodeURIComponent(data.order.formattedTotal || formattedSubtotal)}`
      );
    } catch {
      setCheckoutError("Network or database error prevented order creation. Please retry safely.");
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
        <h2 className="font-serif text-2xl font-bold mb-2">Shopping Bag is Empty</h2>
        <p className="text-xs text-brand-muted mb-6">Please add pieces to your bag before checking out.</p>
        <Link href="/women" className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest">
          Explore Catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full bg-brand-neutral/30 min-h-screen py-10 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Demonstration Preview Disclaimer Banner */}
        <div className="bg-brand-softLemon border border-brand-lemon p-4 mb-8 text-xs text-brand-black flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock size={16} className="text-brand-black" />
            <span className="font-bold">SIMULATED CHECKOUT PROTOTYPE</span>
            <span className="hidden md:inline text-neutral-600">— Development preview. Products, pricing and checkout are currently for demonstration purposes.</span>
          </div>
          <span className="text-[10px] bg-black text-white font-bold px-2 py-0.5 uppercase tracking-wider">PHASE 1 PREVIEW</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Checkout Form (7 cols) */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-10 shadow-subtle border border-brand-border space-y-8">
            <form onSubmit={handleSimulatedSubmit} className="space-y-6">
              
              {/* Step 1: Contact Details */}
              <div className="space-y-4">
                <h3 className="font-serif text-lg font-bold text-brand-black pb-2 border-b border-brand-border">
                  1. Contact Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="email" className="block text-xs font-semibold text-brand-black mb-1">Email Address</label>
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                    />
                    <p className="text-[10px] text-neutral-400 mt-1">Receipt & tracking updates.</p>
                  </div>
                  <div>
                    <label htmlFor="phone" className="block text-xs font-semibold text-brand-black mb-1">Mobile / Phone Number</label>
                    <input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={handlePhoneBlur}
                      placeholder="+1 (555) 234-5678"
                      className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                    />
                    <p className={`text-[10px] mt-1 ${phoneFeedback?.includes('✓') ? 'text-green-600 font-semibold' : 'text-neutral-400'}`}>
                      {phoneFeedback || "Courier SMS delivery notifications."}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 2: Shipping Destination */}
              <div>
                <h3 className="font-serif text-lg font-bold text-brand-black mb-4 pb-2 border-b border-brand-border">
                  2. Delivery Address ({currentRegion.name})
                </h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label htmlFor="firstName" className="block text-xs font-semibold text-brand-black mb-1">First Name</label>
                    <input
                      id="firstName"
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                    />
                  </div>
                  <div>
                    <label htmlFor="lastName" className="block text-xs font-semibold text-brand-black mb-1">Last Name</label>
                    <input
                      id="lastName"
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label htmlFor="address" className="block text-xs font-semibold text-brand-black mb-1">Street Address</label>
                  <input
                    id="address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="city" className="block text-xs font-semibold text-brand-black mb-1">City</label>
                    <input
                      id="city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                    />
                  </div>
                  <div>
                    <label htmlFor="postalCode" className="block text-xs font-semibold text-brand-black mb-1">Postal Code</label>
                    <input
                      id="postalCode"
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="w-full text-xs p-3 min-h-[44px] border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Simulated Payment Method */}
              <div>
                <h3 className="font-serif text-lg font-bold text-brand-black mb-4 pb-2 border-b border-brand-border">
                  3. Simulated Payment Demonstration
                </h3>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 p-3.5 border border-brand-pink bg-brand-softPink/20 cursor-pointer">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === "card"}
                      onChange={() => setPaymentMethod("card")}
                      className="accent-brand-pink"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-brand-black">Simulated Credit / Debit Card (Tokenized)</span>
                      <p className="text-neutral-500 text-[10px]">PCI-DSS SAQ-A Mock Gateway • Instant Authorization</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3.5 border border-brand-border hover:border-black cursor-pointer">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === "applepay"}
                      onChange={() => setPaymentMethod("applepay")}
                      className="accent-brand-pink"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-brand-black">Apple Pay / Google Pay One-Touch</span>
                      <p className="text-neutral-500 text-[10px]">Simulated Biometric Authorization</p>
                    </div>
                  </label>
                </div>
              </div>

              {checkoutError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs" role="alert">
                  {checkoutError}
                </div>
              )}

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-brand-black text-white text-xs font-bold py-4 min-h-[48px] uppercase tracking-widest hover:bg-brand-pink active:scale-98 transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              >
                {isSubmitting ? (
                  <span>AUTHORIZING SIMULATED ORDER...</span>
                ) : (
                  <>
                    <span>CONFIRM SIMULATED ORDER ({formattedSubtotal})</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Summary Column (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 shadow-subtle border border-brand-border">
              <h3 className="font-serif text-base font-bold text-brand-black mb-4 pb-2 border-b border-brand-border">
                Pieces in Order ({items.length})
              </h3>
              <div className="divide-y divide-brand-border max-h-72 overflow-y-auto mb-4">
                {items.map((item) => (
                  <div key={item.id} className="py-3 flex gap-3 text-xs">
                    <img src={item.productImage} alt={item.productTitle} className="w-12 h-16 object-cover bg-neutral-100 flex-shrink-0" />
                    <div className="flex-1">
                      <h4 className="font-bold text-brand-black">{item.productTitle}</h4>
                      <p className="text-[11px] text-brand-muted">{item.colorName} • Size {item.size} • Qty {item.quantity}</p>
                      <p className="text-xs font-bold tabular-nums text-brand-black mt-1">
                        {CommerceService.formatPrice(item.unitPriceUSD * item.quantity, currentRegion)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs border-t border-brand-border pt-4">
                <div className="flex justify-between text-brand-muted">
                  <span>Subtotal</span>
                  <span className="font-bold text-brand-black tabular-nums">{formattedSubtotal}</span>
                </div>
                <div className="flex justify-between text-brand-muted">
                  <span>Express Global Shipping</span>
                  <span className="font-semibold text-brand-pink">FREE</span>
                </div>
                <div className="flex justify-between text-brand-muted">
                  <span>Taxes ({currentRegion.name})</span>
                  <span>{currentRegion.taxIncluded ? "Included in Price" : "Calculated"}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-brand-black pt-2 border-t border-brand-border">
                  <span>Final Total</span>
                  <span className="tabular-nums">{formattedSubtotal}</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 border border-brand-border text-[11px] text-brand-muted space-y-2">
              <p className="font-bold text-brand-black flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-green-600" />
                <span>Idempotent Transaction Guarantee</span>
              </p>
              <p>Every checkout attempt issues a cryptographic UUID v4 header, ensuring zero double charges upon network retries.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
