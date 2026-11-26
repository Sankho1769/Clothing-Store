"use client";

import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-brand-black text-white pt-16 pb-12 border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-neutral-800">
          
          {/* Brand Manifesto Column */}
          <div className="lg:col-span-2">
            <span className="font-serif text-2xl font-bold tracking-tight text-white block mb-4">
              PINK &amp; LEMON
            </span>
            <p className="text-xs leading-relaxed text-neutral-400 max-w-sm mb-6">
              A modern digital fashion atelier founded on the principles of architectural drapery,
              uncompromising fabric integrity, and deliberate minimalist aesthetics. Engineered for the global cosmopolitan.
            </p>
            <div className="flex items-center space-x-3 text-xs text-neutral-400">
              <span className="inline-block w-2 h-2 rounded-full bg-brand-pink" />
              <span>Signature Pink &amp; Lemon Accent Atelier</span>
            </div>
          </div>

          {/* Column 1: Client Service */}
          <div>
            <h4 className="text-xs font-bold tracking-widest uppercase text-brand-lemon mb-4">
              Client Service
            </h4>
            <ul className="space-y-2.5 text-xs text-neutral-400">
              <li><Link href="/support" className="hover:text-white transition-colors">Contact Atelier</Link></li>
              <li><Link href="/support#shipping" className="hover:text-white transition-colors">International Express Shipping</Link></li>
              <li><Link href="/support#returns" className="hover:text-white transition-colors">Complimentary Returns &amp; Exchanges</Link></li>
              <li><Link href="/support#sizing" className="hover:text-white transition-colors">Global Size Conversion</Link></li>
              <li><Link href="/account" className="hover:text-white transition-colors">Track Order Status</Link></li>
            </ul>
          </div>

          {/* Column 2: Collections */}
          <div>
            <h4 className="text-xs font-bold tracking-widest uppercase text-brand-lemon mb-4">
              Collections
            </h4>
            <ul className="space-y-2.5 text-xs text-neutral-400">
              <li><Link href="/women" className="hover:text-white transition-colors">Women's Ready-to-Wear</Link></li>
              <li><Link href="/men" className="hover:text-white transition-colors">Men's Tailoring &amp; Shirts</Link></li>
              <li><Link href="/kids" className="hover:text-white transition-colors">Kids' Atelier &amp; Babywear</Link></li>
              <li><Link href="/collections" className="hover:text-white transition-colors">Spring/Summer 2026</Link></li>
              <li><Link href="/lookbook" className="hover:text-white transition-colors">Digital Shoppable Lookbook</Link></li>
            </ul>
          </div>

          {/* Column 3: Newsletter */}
          <div>
            <h4 className="text-xs font-bold tracking-widest uppercase text-brand-lemon mb-4">
              Private Client Gazette
            </h4>
            <p className="text-xs text-neutral-400 mb-3">
              Receive private previews of limited seasonal capsules and lookbooks.
            </p>
            <form onSubmit={(e) => { e.preventDefault(); alert("Thank you for subscribing to Pink & Lemon Private Gazette."); }} className="space-y-2">
              <input
                type="email"
                placeholder="Enter your email address"
                required
                className="w-full bg-neutral-900 border border-neutral-700 text-white text-xs px-3 py-2.5 rounded-none focus:outline-none focus:border-brand-pink transition-colors placeholder:text-neutral-500"
              />
              <button
                type="submit"
                className="w-full bg-white text-brand-black text-[11px] font-bold py-2.5 uppercase tracking-wider hover:bg-brand-pink hover:text-white transition-colors"
              >
                Subscribe
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Legal & Demonstration Disclosure Notice */}
        <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-[11px] text-neutral-500 space-y-4 md:space-y-0">
          <div>
            <p>© {new Date().getFullYear()} PINK &amp; LEMON FLAGSHIP ATELIER. ALL RIGHTS RESERVED.</p>
            <p className="text-neutral-400 mt-1">
              Development preview. Products, pricing and checkout are currently for demonstration purposes.
            </p>
          </div>
          <div className="flex space-x-6">
            <span className="text-neutral-400">Phase 1 Commercial Prototype</span>
            <Link href="/support" className="hover:text-neutral-300">Privacy Policy</Link>
            <Link href="/support" className="hover:text-neutral-300">Terms of Service</Link>
            <Link href="/support" className="hover:text-neutral-300">Security Disclosure</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
