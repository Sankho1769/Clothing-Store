import React, { Suspense } from "react";
import { Metadata } from "next";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { ShopClient } from "./ShopClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop All Collections | Zequee",
  description:
    "Explore the complete Zequee clothing store. Shop Women, Men, and Kids ready-to-wear, tailoring, dresses, shirts, and accessories with instant filtering and localized checkout.",
};

export default async function ShopPage() {
  const { products } = await ProductRepository.listProducts({ limit: 100 });

  return (
    <Suspense
      fallback={
        <div className="w-full min-h-[60vh] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-brand-pink border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-bold uppercase tracking-widest text-brand-black">
              Loading Storefront Catalogue...
            </span>
          </div>
        </div>
      }
    >
      <ShopClient initialProducts={products} />
    </Suspense>
  );
}
