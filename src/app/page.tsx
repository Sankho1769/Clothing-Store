import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, Sparkles, ShieldCheck, RefreshCw, Globe } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductCard } from "@/components/product/ProductCard";
import { OrganizationJsonLd } from "@/components/seo/JsonLd";

// Dynamic import with deferred client-side WebGL initialization (drastically cuts initial page JS bundle)
const HeroScene3D = dynamic(
  () => import("@/components/3d/HeroScene3D").then((mod) => mod.HeroScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-neutral-900/60">
        <div className="flex flex-col items-center gap-2">
          <div className="w-7 h-7 border-2 border-brand-pink border-t-transparent rounded-full animate-spin" />
          <span className="text-[10px] text-brand-softLemon uppercase tracking-widest font-semibold">
            Loading Atelier 3D...
          </span>
        </div>
      </div>
    ),
  }
);

export default function HomePage() {
  const featuredProducts = CommerceService.getFeaturedProducts();
  const newArrivals = CommerceService.getNewArrivals();

  return (
    <div className="w-full">
      <OrganizationJsonLd />
      {/* 1. CINEMATIC CAMPAIGN HERO (FLAGSHIP 3D PRESENTATION) */}
      <section className="relative w-full min-h-[82vh] bg-neutral-900 text-white overflow-hidden flex items-center border-b border-neutral-800">
        
        {/* Editorial Text Container (Left) */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-pink/20 border border-brand-pink text-brand-pink text-[11px] font-bold tracking-widest uppercase">
              <Sparkles size={13} />
              <span>SPRING / SUMMER 2026 ATELIER</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
              Architectural Drapery &amp; <span className="text-brand-pink italic font-normal">Structured Silk.</span>
            </h1>

            <p className="text-sm sm:text-base text-neutral-300 max-w-lg leading-relaxed font-light">
              Masterfully engineered from pure 100% Mulberry silk and double-faced Tasmanian virgin wool. 
              Subtle lemon piping meets bold Parisian silhouette lines.
            </p>

            <div className="pt-4 flex flex-wrap gap-4">
              <Link
                href="/women"
                className="px-8 py-4 bg-brand-pink text-white text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-brand-black transition-all shadow-subtle flex items-center gap-2 group active:scale-95"
              >
                <span>EXPLORE WOMEN</span>
                <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                href="/men"
                className="px-8 py-4 bg-transparent border border-white text-white text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-brand-black transition-all flex items-center gap-2 group active:scale-95"
              >
                <span>EXPLORE MEN</span>
                <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Interactive 3D Canvas Showcase (Right) */}
          <div className="lg:col-span-5 h-[340px] sm:h-[450px] relative flex items-center justify-center">
            <div className="w-full h-full relative">
              <HeroScene3D />
              
              <div className="absolute bottom-2 right-2 bg-black/80 backdrop-blur-sm border border-neutral-700 px-3 py-1.5 text-[10px] text-brand-lemon tracking-wider font-semibold">
                ⟳ LIVE 3D R3F SHADER ATELIER
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE-PORTAL DEPARTMENT ENTRY POINTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="mb-10 text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
            THE DEPARTMENTS
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-brand-black mt-1">
            Distinctive Sartorial Expressions
          </h2>
          <p className="text-xs text-brand-muted mt-2">
            Explore ready-to-wear, architectural tailoring, and organic junior collections.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {/* Women Portal */}
          <Link href="/women" className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle">
            <img
              src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1000&q=80"
              alt="Women's Collection"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-8 text-white">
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
          <Link href="/men" className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle">
            <img
              src="https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80"
              alt="Men's Collection"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-8 text-white">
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
          <Link href="/kids" className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle">
            <img
              src="https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1000&q=80"
              alt="Kids' Collection"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-8 text-white">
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
      </section>

      {/* 3. NEW ARRIVALS GRID */}
      <section className="bg-brand-neutral/40 py-16 sm:py-24 border-y border-brand-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-brand-border">
            <div>
              <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
                JUST ARRIVED
              </span>
              <h2 className="font-serif text-3xl font-bold text-brand-black mt-1">
                Spring/Summer 2026 Drop
              </h2>
            </div>
            <Link
              href="/catalog"
              className="mt-4 sm:mt-0 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest flex items-center gap-1"
            >
              <span>VIEW FULL ARCHIVE ({CommerceService.getProducts().length} PIECES)</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. EDITORIAL STORYTELLING: CRAFTSMANSHIP & ZERO-VIBE-CODING */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="aspect-[4/5] bg-neutral-100 overflow-hidden shadow-elevated">
            <img
              src="https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=80"
              alt="Editorial Drapery Detail"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-6 lg:pl-6">
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
              PHILOSOPHY OF DRAPE
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-extrabold text-brand-black leading-tight text-balance">
              The Architecture of Clothing.
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              We reject the ephemeral noise of fast fashion and generic templates. Every garment in the Pink &amp; Lemon archive is drafted with mathematical rigor, balancing geometric shoulders against kinetic, free-flowing hems.
            </p>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              Our signature contrast — bold Parisian pink infused with sunny Sicilian lemon accents — acts not as decoration, but as an intentional structural signifier of uncompromised craftsmanship.
            </p>

            <div className="pt-4 grid grid-cols-3 gap-6 border-t border-brand-border">
              <div>
                <span className="font-serif text-2xl font-bold text-brand-black block">100%</span>
                <span className="text-[11px] text-brand-muted">Mulberry Silk &amp; Virgin Wool</span>
              </div>
              <div>
                <span className="font-serif text-2xl font-bold text-brand-black block">8</span>
                <span className="text-[11px] text-brand-muted">Global Delivery Markets</span>
              </div>
              <div>
                <span className="font-serif text-2xl font-bold text-brand-black block">60 FPS</span>
                <span className="text-[11px] text-brand-muted">3D WebGL Inspection</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SHOPPING GUARANTEES & TRUST PILLARS */}
      <section className="bg-brand-black text-white py-14 border-t border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 text-center sm:text-left">
          <div className="flex items-start gap-3.5">
            <Globe className="text-brand-lemon flex-shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">Global Express</h4>
              <p className="text-[11px] text-neutral-400">Complimentary DHL delivery on orders over $250 worldwide.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <ShieldCheck className="text-brand-pink flex-shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">DDP Pre-Calculated</h4>
              <p className="text-[11px] text-neutral-400">All regional customs, VAT, and import duties included upfront.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <RefreshCw className="text-brand-lemon flex-shrink-0 mt-1" size={24} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider mb-1">30-Day Returns</h4>
              <p className="text-[11px] text-neutral-400">Complimentary doorstep return courier collection service.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <Sparkles className="text-brand-pink flex-shrink-0 mt-1" size={24} />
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
