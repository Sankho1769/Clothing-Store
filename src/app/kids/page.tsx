import React from "react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductGrid } from "@/components/product/ProductGrid";

export default function KidsPage() {
  const products = CommerceService.getProductsByDepartment("kids");

  return (
    <div className="w-full">
      {/* Editorial Category Header */}
      <section className="bg-brand-neutral border-b border-brand-border py-14 sm:py-20 text-center px-4">
        <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-2">
          KIDS' ATELIER &amp; BABYWEAR
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
          Junior Atelier &amp; Everyday Essentials
        </h1>
        <p className="text-xs text-brand-muted max-w-xl mx-auto mt-3">
          Gentle cotton playwear, junior lightweight jackets, and soft knitwear designed for everyday play. Demonstration preview.
        </p>
      </section>

      <ProductGrid
        products={products}
        department="kids"
        title="Kids' Atelier Archive"
        subtitle="24 durable garments designed with tagless comfort, reinforced seams, and timeless silhouettes."
      />
    </div>
  );
}
