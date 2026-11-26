"use client";

import React from "react";
import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center text-center px-4 py-20 bg-white">
      <div className="w-16 h-16 bg-brand-softPink text-brand-pink rounded-full flex items-center justify-center mx-auto mb-6">
        <WifiOff size={30} />
      </div>

      <span className="text-xs font-bold tracking-widest text-brand-pink uppercase mb-2">
        OFFLINE MODE • PROGRESSIVE WEB APP
      </span>
      <h1 className="font-serif text-3xl sm:text-5xl font-extrabold text-brand-black mb-3">
        Connectivity Interrupted
      </h1>
      <p className="text-xs text-brand-muted max-w-md mx-auto leading-relaxed mb-6">
        You are currently browsing the Pink &amp; Lemon archive offline. Previously cached collections remain available.
        Prices and live inventory will revalidate as soon as your internet connection is restored.
      </p>

      <div className="p-4 bg-brand-neutral border border-brand-border text-xs text-brand-black max-w-sm mx-auto mb-8 text-left space-y-1">
        <p className="font-semibold text-brand-black">Offline Safety Boundary:</p>
        <p className="text-neutral-500 text-[11px]">
          Simulated checkout and customer orders require active secure network connectivity and cannot be submitted offline.
        </p>
      </div>

      <div className="flex gap-4">
        <Link
          href="/"
          className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors"
        >
          View Cached Flagship
        </Link>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-3 border border-brand-black text-brand-black text-xs font-bold uppercase tracking-widest hover:bg-neutral-100 transition-colors flex items-center gap-1.5"
        >
          <RefreshCw size={14} />
          <span>Retry Connection</span>
        </button>
      </div>
    </div>
  );
}
