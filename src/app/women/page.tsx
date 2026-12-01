import React from "react";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { ProductGrid } from "@/components/product/ProductGrid";

export const dynamic = "force-dynamic";

export default async function WomenPage() {
  const { products } = await ProductRepository.listProducts({ department: "women", limit: 100 });

  return (
    <div className="w-full">
      {/* Editorial Category Header */}
      <section className="bg-brand-softPink/40 border-b border-brand-border py-14 sm:py-20 text-center px-4">
        <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-2">
          WOMEN&apos;S READY-TO-WEAR &amp; ATELIER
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
        subtitle={`${products.length} curated pieces in pure Mulberry-style silk blends, virgin wool, and structured poplin (demonstration catalogue).`}
      />
    </div>
  );
}
