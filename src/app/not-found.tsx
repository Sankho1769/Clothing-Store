import React from "react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 py-20 bg-white">
      <span className="text-xs font-bold tracking-widest text-brand-pink uppercase mb-2">
        ERROR 404 • ROUTE NOT FOUND
      </span>
      <h1 className="font-serif text-5xl sm:text-6xl font-extrabold text-brand-black mb-4">
        Piece Unavailable
      </h1>
      <p className="text-xs text-brand-muted max-w-md leading-relaxed mb-8">
        The architectural garment or editorial page you requested does not exist or has been archived into our private reserve.
      </p>
      <div className="flex gap-4">
        <Link
          href="/"
          className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors"
        >
          Return to Flagship
        </Link>
        <Link
          href="/women"
          className="px-6 py-3 border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest hover:border-brand-black transition-colors"
        >
          Explore Catalogue
        </Link>
      </div>
    </div>
  );
}
