"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductCard } from "@/components/product/ProductCard";
import { QuickViewModal } from "@/components/product/QuickViewModal";
import { OrganizationJsonLd } from "@/components/seo/JsonLd";
import { CommercialFashionHero } from "@/components/hero/CommercialFashionHero";
import { StyleInMotion3D } from "@/components/home/StyleInMotion3D";
import { CollectionCampaignOne } from "@/components/home/CollectionCampaignOne";
import { CollectionCampaignTwo } from "@/components/home/CollectionCampaignTwo";
import { TextMarquee } from "@/components/marquee/TextMarquee";
import { ImageMarquee } from "@/components/marquee/ImageMarquee";
import { WatchAndShop } from "@/components/home/WatchAndShop";
import { EditorialCraftsmanshipShowcase } from "@/components/home/EditorialCraftsmanshipShowcase";
import { NewsletterSection } from "@/components/home/NewsletterSection";

export default function HomePage() {
  const allProducts = CommerceService.getProducts();
  const newArrivals = CommerceService.getNewArrivals();
  
  // Modal quick view state
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Curated collections for Section 7 (Campaign One: Women Tailoring) and Section 9 (Campaign Two: Menswear)
  const campaignOneProducts = allProducts
    .filter((p) => p.department === "women" && (p.category === "tailoring" || p.category === "outerwear"))
    .slice(0, 4);

  const campaignTwoProducts = allProducts
    .filter((p) => p.department === "men")
    .slice(0, 4);

  // Dual-row Image Marquee items (distinct curated slices to avoid repeating new arrivals)
  const marqueeRow1 = allProducts.slice(12, 20);
  const marqueeRow2 = allProducts.slice(20, 28);

  return (
    <div className="w-full bg-white">
      <OrganizationJsonLd />

      {/* SECTION 3 — MAIN FASHION HERO (Natural browser flow, high-impact campaign) */}
      <CommercialFashionHero />

      {/* Anchor Target for Skip to Store button */}
      <div id="storefront-content" className="scroll-mt-24" />

      {/* SECTION 4 — SHOP BY DEPARTMENT (Distinct clickable Women, Men & Kids tiles) */}
      <section
        id="shop-by-department"
        aria-label="Shop by Department Portals"
        className="w-full py-14 sm:py-20 bg-white border-b border-brand-border"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center max-w-xl mx-auto">
            <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
              THE ATELIER DEPARTMENTS
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black tracking-tight">
              Shop by Department
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-1.5 font-light">
              Explore contemporary ready-to-wear, architectural tailoring, and lightweight junior essentials.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {/* Women Portal Tile */}
            <Link
              href="/women"
              className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border"
            >
              <img
                src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=85"
                alt="Women's Collection"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <span className="text-[10px] font-bold text-brand-pink tracking-widest uppercase mb-1">
                  WOMEN&apos;S COLLECTION
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold mb-1.5">Women</h3>
                <p className="text-xs text-neutral-300 font-light mb-4 leading-relaxed">
                  Belted trench coats, column crepe dresses, and fluid tailoring.
                </p>
                <span className="text-xs font-bold text-brand-lemon tracking-widest uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  SHOP WOMEN (36) →
                </span>
              </div>
            </Link>

            {/* Men Portal Tile */}
            <Link
              href="/men"
              className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border"
            >
              <img
                src="https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?auto=format&fit=crop&w=1000&q=80"
                alt="Men's Collection"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <span className="text-[10px] font-bold text-brand-lemon tracking-widest uppercase mb-1">
                  MEN&apos;S ESSENTIALS
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold mb-1.5">Men</h3>
                <p className="text-xs text-neutral-300 font-light mb-4 leading-relaxed">
                  Relaxed wool-style blazers, crisp poplin shirts, and pleated trousers.
                </p>
                <span className="text-xs font-bold text-brand-lemon tracking-widest uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  SHOP MEN (36) →
                </span>
              </div>
            </Link>

            {/* Kids Portal Tile */}
            <Link
              href="/kids"
              className="group relative block aspect-[3/4] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border"
            >
              <img
                src="https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1000&q=80"
                alt="Kids' Collection"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <span className="text-[10px] font-bold text-brand-pink tracking-widest uppercase mb-1">
                  KIDS&apos; ESSENTIALS
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold mb-1.5">Kids</h3>
                <p className="text-xs text-neutral-300 font-light mb-4 leading-relaxed">
                  Junior lightweight gabardine jackets, soft playwear, and knitwear.
                </p>
                <span className="text-xs font-bold text-brand-lemon tracking-widest uppercase flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  SHOP KIDS (24) →
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 5 — NEW ARRIVALS (Shoppable product grid with View All action) */}
      <section
        id="new-season-arrivals"
        aria-label="New Season Arrivals"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-brand-border">
          <div>
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
              NEW SEASON ARRIVALS
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black tracking-tight">
              Spring / Summer 2026 Atelier
            </h2>
          </div>

          <Link
            href="/shop?sort=newest"
            className="mt-4 sm:mt-0 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest flex items-center gap-1.5 group"
          >
            <span>VIEW ALL NEW ARRIVALS →</span>
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {newArrivals.slice(0, 4).map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onQuickView={(p) => setQuickViewProduct(p)}
            />
          ))}
        </div>
      </section>

      {/* SIGNATURE SCROLL-CONTROLLED 3D FASHION EXPERIENCE — STYLE IN MOTION */}
      <StyleInMotion3D />

      {/* SECTION 6 — COLLECTION CAMPAIGN ONE (Split Editorial Banner) */}
      <CollectionCampaignOne />

      {/* SECTION 7 — COLLECTION PRODUCT GRID ONE (Associated matching products) */}
      <section
        aria-label="Atelier Capsule Collection Products"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-b border-brand-border"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 pb-4 border-b border-brand-border">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
              MATCHING CAPSULE PIECES
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-black">
              Tailoring &amp; Outerwear Essentials
            </h3>
          </div>

          <Link
            href="/shop?department=women"
            className="mt-3 sm:mt-0 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest"
          >
            View All Women's Pieces →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {campaignOneProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onQuickView={(p) => setQuickViewProduct(p)}
            />
          ))}
        </div>
      </section>

      {/* SECTION 8 — COLLECTION CAMPAIGN TWO (Alternating Split Editorial Banner) */}
      <CollectionCampaignTwo />

      {/* SECTION 9 — ADDITIONAL COLLECTION PRODUCTS (Associated Menswear pieces) */}
      <section
        aria-label="Modern Sartorial Menswear Products"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-b border-brand-border"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 pb-4 border-b border-brand-border">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-brand-lemon bg-brand-black px-2 py-0.5 uppercase inline-block mb-1">
              MODERN ESSENTIALS
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-black">
              Modern Men&apos;s Tailoring &amp; Layering
            </h3>
          </div>

          <Link
            href="/shop?department=men"
            className="mt-3 sm:mt-0 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest"
          >
            View All Men's Pieces →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {campaignTwoProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onQuickView={(p) => setQuickViewProduct(p)}
            />
          ))}
        </div>
      </section>

      {/* SECTION 10 — ANIMATED EDITORIAL MARQUEE */}
      <TextMarquee
        items={[
          "WEAR IT YOUR WAY",
          "BEYOND THE ORDINARY",
          "CONTEMPORARY TAILORING",
          "AUTHENTIC GARMENT DRAPE",
          "MODERN ATELIER SILHOUETTES",
        ]}
        separator="—"
        theme="lemon"
        size="lg"
        speed="normal"
        direction="left"
        showPauseButton={true}
      />

      {/* SECTION 11 — DUAL-ROW CONTINUOUS IMAGE MARQUEE */}
      <div className="w-full bg-white overflow-hidden border-b border-brand-border">
        {/* Row 1: Scrolling Left with Title and Pause Button */}
        <ImageMarquee
          products={marqueeRow1}
          direction="left"
          speed="normal"
          title="The Continuous Collection Stream"
          subtitle="RUNWAY ARCHIVE IN MOTION"
          className="pb-2"
        />

        {/* Row 2: Scrolling Right in Opposite Direction */}
        <ImageMarquee
          products={marqueeRow2}
          direction="right"
          speed="normal"
          className="pt-0 pb-6 sm:pb-10"
        />
      </div>

      {/* SECTION 12 — WATCH & SHOP (Dedicated Shoppable Video Carousel) */}
      <WatchAndShop onQuickView={(p) => setQuickViewProduct(p)} />

      {/* SECTION 13 — SELECTED EDITORIAL CRAFTSMANSHIP & TEXTILE SHOWCASE */}
      <EditorialCraftsmanshipShowcase />

      {/* SECTION 14 — MINIMAL NEWSLETTER SECTION */}
      <NewsletterSection />

      {/* Quick View Modal Dialog */}
      {quickViewProduct && (
        <QuickViewModal
          product={quickViewProduct}
          isOpen={true}
          onClose={() => setQuickViewProduct(null)}
        />
      )}
    </div>
  );
}
