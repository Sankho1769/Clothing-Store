"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle, Package, ArrowRight, Printer } from "lucide-react";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId") || "PKLM-842910";
  const idemp = searchParams.get("idemp") || "idemp-mock-token";
  const total = searchParams.get("total") || "$680.00";

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
      <div className="w-16 h-16 bg-brand-softPink text-brand-pink rounded-full flex items-center justify-center mx-auto mb-6">
        <CheckCircle size={32} />
      </div>

      <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
        SIMULATED ORDER CONFIRMED
      </span>
      <h1 className="font-serif text-3xl sm:text-5xl font-extrabold text-brand-black mb-3">
        Thank You for Your Order
      </h1>
      <p className="text-xs text-brand-muted max-w-md mx-auto mb-8">
        Your demonstration order has been successfully placed in the Pink &amp; Lemon archive system.
      </p>

      {/* Order Card */}
      <div className="bg-brand-neutral p-6 sm:p-8 text-left border border-brand-border mb-8 space-y-4">
        <div className="flex justify-between items-center border-b border-brand-border pb-4 text-xs">
          <div>
            <span className="text-brand-muted block">Order Reference:</span>
            <span className="font-serif font-bold text-base text-brand-black">{orderId}</span>
          </div>
          <div className="text-right">
            <span className="text-brand-muted block">Total Paid:</span>
            <span className="font-bold text-base text-brand-black tabular-nums">{total}</span>
          </div>
        </div>

        <div className="text-xs space-y-1.5 text-brand-muted">
          <p><strong className="text-brand-black">Estimated Dispatch:</strong> Within 24 hours via DHL Express Worldwide</p>
          <p><strong className="text-brand-black">Tracking Number:</strong> DHL-EXP-928174291</p>
          <p><strong className="text-brand-black">Idempotency Token:</strong> <code className="text-[10px] text-neutral-600 font-mono">{idemp}</code></p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <button
          onClick={() => window.print()}
          className="px-6 py-3 border border-brand-black text-brand-black text-xs font-bold uppercase tracking-wider hover:bg-neutral-100 flex items-center justify-center gap-2"
        >
          <Printer size={15} />
          <span>Print Receipt</span>
        </button>

        <Link
          href="/"
          className="px-8 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink flex items-center justify-center gap-2"
        >
          <span>Return to Storefront</span>
          <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage() {
  return (
    <Suspense fallback={<div className="p-20 text-center text-xs">Loading order confirmation...</div>}>
      <ConfirmationContent />
    </Suspense>
  );
}
