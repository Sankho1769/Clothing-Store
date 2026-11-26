"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, ShieldCheck, RefreshCw, Globe, ArrowUpRight } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductCard } from "@/components/product/ProductCard";
import { OrganizationJsonLd } from "@/components/seo/JsonLd";
import { CinematicFashionHero } from "@/components/hero/CinematicFashionHero";
import { TextMarquee } from "@/components/marquee/TextMarquee";
import { ImageMarquee } from "@/components/marquee/ImageMarquee";
import { StickyStorytelling } from "@/components/home/StickyStorytelling";
import { ShoppableLookbook } from "@/components/home/ShoppableLookbook";
import { Atelier3DShowcase } from "@/components/home/Atelier3DShowcase";

export default function HomePage() {
  const allProducts = CommerceService.getProducts();
  const featuredProducts = CommerceService.getFeaturedProducts();
  const newArrivals = CommerceService.getNewArrivals();

  // Split products for dual-row image marquee
  const marqueeRow1 = allProducts.slice(0, 8);
  const marqueeRow2 = allProducts.slice(8, 16);

  return (
    <div className="w-full">
      <OrganizationJsonLd />

      {/* 1. SCROLL-CONTROLLED CINEMATIC FASHION HERO */}
      <CinematicFashionHero />

      {/* Anchor Target for Skip to Store button */}
      <div id="storefront-content" className="scroll-mt-20" />

      {/* 2. OVERSIZED EDITORIAL TYPOGRAPHY MARQUEE */}
      <TextMarquee
        items={[
          "WEAR IT YOUR WAY",
          "BEYOND THE ORDINARY",
          "ARCHITECTURAL DRAPERY",
          "PARISIAN SILK & SARTORIAL WOOL",
          "AUTONOMOUS LUXURY",
        ]}
        separator="—"
        theme="lemon"
        size="lg"
        speed="normal"
        direction="left"
        showPauseButton={true}
      />

      {/* 3. NEW ARRIVALS SPOTLIGHT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-brand-border">
          <div>
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
              NEW SEASON ARRIVALS
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-black mt-1">
              Spring / Summer 2026 Atelier
            </h2>
          </div>
          <Link
            href="/catalog"
            className="mt-4 sm:mt-0 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest flex items-center gap-1 group"
          >
            <span>VIEW ALL ({allProducts.length} PIECES)</span>
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {newArrivals.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. INTERACTIVE THREE-PORTAL DEPARTMENT ENTRY POINTS */}
      <section className="bg-brand-neutral/30 py-16 sm:py-24 border-y border-brand-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
              THE DEPARTMENTS
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold text-brand-black mt-1">
              Distinctive Sartorial Expressions
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-2">
              Explore ready-to-wear, architectural tailoring, and organic junior collections.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {/* Women Portal */}
            <Link href="/women" className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border">
              <img
                src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1000&q=80"
                alt="Women's Collection"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-8 text-white">
                <span className="text-[11px] font-bold text-brand-pink tracking-widest uppercase mb-1">
                  HAUTE COUTURE &amp; TAILORING
                </span>
                <h3 className="font-serif text-3xl font-bold mb-2">Women</h3>
                <p className="text-xs text-neutral-300 font-light mb-4">
                  Silk column dresses, sculptural trench coats, and fluid tailoring.
                </p>
                <span className="text-xs font-bold text-brand-lemon tracking-widest uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  SHOP WOMEN →
                </span>
              </div>
            </Link>

            {/* Men Portal */}
            <Link href="/men" className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border">
              <img
                src="https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80"
                alt="Men's Collection"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-8 text-white">
                <span className="text-[11px] font-bold text-brand-lemon tracking-widest uppercase mb-1">
                  SARTORIAL ATELIER
                </span>
                <h3 className="font-serif text-3xl font-bold mb-2">Men</h3>
                <p className="text-xs text-neutral-300 font-light mb-4">
                  Tasmanian virgin wool blazers, Egyptian poplin, and pleated trousers.
                </p>
                <span className="text-xs font-bold text-brand-lemon tracking-widest uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  SHOP MEN →
                </span>
              </div>
            </Link>

            {/* Kids Portal */}
            <Link href="/kids" className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border">
              <img
                src="https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=1000&q=80"
                alt="Kids' Collection"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-8 text-white">
                <span className="text-[11px] font-bold text-brand-pink tracking-widest uppercase mb-1">
                  GOTS ORGANIC ATELIER
                </span>
                <h3 className="font-serif text-3xl font-bold mb-2">Kids</h3>
                <p className="text-xs text-neutral-300 font-light mb-4">
                  Gentle organic playwear, junior trench coats, and cashmere knitwear.
                </p>
                <span className="text-xs font-bold text-brand-lemon tracking-widest uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  SHOP KIDS →
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 5. DUAL-ROW IMAGE-BASED FASHION MARQUEE */}
      <section className="py-8 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4">
          <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
            RUNWAY ARCHIVE IN MOTION
          </span>
          <h2 className="font-serif text-2xl sm:text-4xl font-bold text-brand-black">
            The Continuous Collection Stream
          </h2>
        </div>

        {/* Row 1: Scrolling Left */}
        <ImageMarquee
          products={marqueeRow1}
          direction="left"
          speed="normal"
        />

        {/* Row 2: Scrolling Right in Opposite Direction */}
        <ImageMarquee
          products={marqueeRow2}
          direction="right"
          speed="normal"
          className="pt-0"
        />
      </section>

      {/* 6. STICKY FASHION STORYTELLING (ANATOMY OF DRAPE & MATERIALS) */}
      <StickyStorytelling />

      {/* 7. SHOPPABLE EDITORIAL RUNWAY LOOKBOOK */}
      <ShoppableLookbook />

      {/* 8. DEDICATED 3D GARMENT ATELIER INSPECTION SHOWCASE */}
      <Atelier3DShowcase />

      {/* 9. BESTSELLING PIECES GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-brand-border">
          <div>
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
              ICONIC PIECES
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-black mt-1">
              Curated Bestsellers
            </h2>
          </div>
          <Link
            href="/collections"
            className="mt-4 sm:mt-0 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest flex items-center gap-1 group"
          >
            <span>DISCOVER CAPSULES</span>
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {featuredProducts.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 10. INTERACTIVE COLLECTION MARQUEE */}
      <TextMarquee
        items={[]}
        interactiveLinks={[
          { text: "WOMEN'S ATELIER", href: "/women" },
          { text: "MEN'S SARTORIAL", href: "/men" },
          { text: "KIDS' ORGANIC", href: "/kids" },
          { text: "SPRING / SUMMER LOOKBOOK", href: "/lookbook" },
          { text: "FULL 96-PIECE CATALOGUE", href: "/catalog" },
          { text: "CAPSULE COLLECTIONS", href: "/collections" },
        ]}
        separator="✳"
        theme="pink"
        size="md"
        speed="slow"
        direction="right"
        showPauseButton={true}
      />

      {/* 11. NEWSLETTER & PRIVATE CLIENT CONCIERGE */}
      <section className="bg-brand-neutral py-16 sm:py-20 border-b border-brand-border">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-2">
            PRIVATE CLIENT SERVICES
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-black mb-3">
            Join the Pink &amp; Lemon Atelier
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 max-w-lg mx-auto leading-relaxed mb-6 font-light">
            Receive private runway invitations, early seasonal drop reservations, and personalized sizing consultation.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert("Thank you for subscribing to the Pink & Lemon Atelier dispatch.");
            }}
            className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
          >
            <input
              type="email"
              required
              placeholder="Enter your email address"
              className="flex-1 px-4 py-3 text-xs border border-brand-border focus:border-brand-pink focus:outline-none bg-white text-brand-black"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors shrink-0"
            >
              SUBSCRIBE
            </button>
          </form>
          <span className="text-[10px] text-neutral-400 block mt-3">
            Zero promotional spam. Unsubscribe with one click anytime.
          </span>
        </div>
      </section>

      {/* 12. SHOPPING GUARANTEES & TRUST PILLARS */}
      <section className="bg-brand-black text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-center sm:text-left">
          <div className="flex items-start gap-3.5">
            <Globe className="text-brand-lemon shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">Global Express</h4>
              <p className="text-[11px] text-neutral-400">Complimentary DHL delivery on orders over $250 worldwide.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <ShieldCheck className="text-brand-pink shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">DDP Pre-Calculated</h4>
              <p className="text-[11px] text-neutral-400">All regional customs, VAT, and import duties included upfront.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <RefreshCw className="text-brand-lemon shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">30-Day Returns</h4>
              <p className="text-[11px] text-neutral-400">Complimentary doorstep return courier collection service.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Sparkles className="text-brand-pink shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">Private Client Concierge</h4>
              <p className="text-[11px] text-neutral-400">Bespoke sizing and tailored styling advice 24/7.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
