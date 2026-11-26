import React from "react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductGrid } from "@/components/product/ProductGrid";

export default function MenPage() {
  const products = CommerceService.getProductsByDepartment("men");

  return (
    <div className="w-full">
      {/* Editorial Category Header */}
      <section className="bg-brand-softLemon/50 border-b border-brand-border py-14 sm:py-20 text-center px-4">
        <span className="text-[11px] font-bold tracking-widest text-brand-black uppercase block mb-2">
          MEN'S SARTORIAL &amp; TAILORING
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
          Modern Precision &amp; Everyday Comfort
        </h1>
        <p className="text-xs text-brand-muted max-w-xl mx-auto mt-3">
          Unstructured relaxed blazers, crisp woven cotton shirts, and relaxed pleated trousers. Demonstration preview.
        </p>
      </section>

      <ProductGrid
        products={products}
        department="men"
        title="Men's Collection Archive"
        subtitle="36 sartorial menswear creations cut with effortless proportion and signature lemon interior accents."
      />
    </div>
  );
}
