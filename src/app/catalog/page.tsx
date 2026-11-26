import React from "react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductGrid } from "@/components/product/ProductGrid";

export default function CatalogPage() {
  const products = CommerceService.getProducts();

  return (
    <div className="w-full">
      <section className="bg-white border-b border-brand-border py-12 sm:py-16 text-center px-4">
        <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
          GLOBAL REPOSITORY
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
          Complete Flagship Catalogue
        </h1>
        <p className="text-xs text-brand-muted max-w-lg mx-auto mt-2">
          Explore all 96 archival pieces spanning Women, Men, and Kids.
        </p>
      </section>

      <ProductGrid
        products={products}
        title="All Archival Garments"
        subtitle="Filter by category or sort by price, arrival date, and curated collections."
      />
    </div>
  );
}
