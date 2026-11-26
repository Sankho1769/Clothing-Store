import React from "react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductGrid } from "@/components/product/ProductGrid";

export default function WomenPage() {
  const products = CommerceService.getProductsByDepartment("women");

  return (
    <div className="w-full">
      {/* Editorial Category Header */}
      <section className="bg-brand-softPink/40 border-b border-brand-border py-14 sm:py-20 text-center px-4">
        <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-2">
          WOMEN'S READY-TO-WEAR &amp; ATELIER
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
          Refined Silhouettes &amp; Silk Drape
        </h1>
        <p className="text-xs text-brand-muted max-w-xl mx-auto mt-3">
          From architectural silk trench coats to column evening dresses, explore pieces crafted with rigorous modern tailoring.
        </p>
      </section>

      <ProductGrid
        products={products}
        department="women"
        title="Women's Collection Archive"
        subtitle="36 masterfully tailored pieces in pure Mulberry silk, virgin wool, and structured poplin."
      />
    </div>
  );
}
