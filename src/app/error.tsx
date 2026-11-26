"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Storefront Client Error:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 py-20 bg-white">
      <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
        <AlertCircle size={32} />
      </div>

      <span className="text-xs font-bold tracking-widest text-brand-pink uppercase mb-2">
        APPLICATION EXCEPTION
      </span>
      <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black mb-3">
        Something Unexpected Occurred
      </h1>
      <p className="text-xs text-brand-muted max-w-md mx-auto mb-8">
        An isolated rendering interruption occurred. Our digital concierge has recorded the diagnostic trace.
      </p>

      <div className="flex gap-4">
        <button
          onClick={() => reset()}
          className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink flex items-center gap-2"
        >
          <RotateCcw size={14} />
          <span>Retry Rendering</span>
        </button>

        <Link
          href="/"
          className="px-6 py-3 border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest hover:border-black"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
