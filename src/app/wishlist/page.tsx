"use client";

import React from "react";
import Link from "next/link";
import { Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useCartStore } from "@/lib/store/useCartStore";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { PRODUCTS } from "@/lib/commerce/products-data";

export default function WishlistPage() {
  const { itemIds, toggleWishlist, clearWishlist } = useWishlistStore();
  const { addItem } = useCartStore();
  const { currentRegion } = useMarketStore();

  const wishlistProducts = PRODUCTS.filter((p) => itemIds.includes(p.id));

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-6 border-b border-brand-border mb-8">
        <div>
          <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
            SAVED PIECES
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black">
            Client Wishlist
          </h1>
        </div>

        {wishlistProducts.length > 0 && (
          <button
            onClick={clearWishlist}
            className="mt-4 sm:mt-0 text-xs text-neutral-500 hover:text-black underline"
          >
            Clear All Saved Pieces
          </button>
        )}
      </div>

      {wishlistProducts.length === 0 ? (
        <div className="text-center py-24 border border-dashed border-neutral-200">
          <h2 className="font-serif text-2xl font-bold text-neutral-400 mb-2">No Saved Pieces</h2>
          <p className="text-xs text-brand-muted max-w-md mx-auto mb-6">
            Click the heart icon on any garment in the catalogue to save it to your personal client wishlist.
          </p>
          <Link
            href="/women"
            className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors"
          >
            Explore Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {wishlistProducts.map((product) => {
            const formattedPrice = CommerceService.formatPrice(product.basePriceUSD, currentRegion);

            return (
              <div key={product.id} className="group relative flex flex-col border border-brand-border bg-white p-3">
                <div className="aspect-[3/4] bg-neutral-100 overflow-hidden mb-3 relative">
                  <img src={product.images[0]} alt={product.title} className="w-full h-full object-cover" />
                  
                  <button
                    onClick={() => toggleWishlist(product.id)}
                    className="absolute top-2 right-2 p-1.5 bg-white/90 text-brand-pink hover:bg-white hit-slop shadow-sm"
                    aria-label="Remove from wishlist"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] text-brand-muted uppercase tracking-wider">{product.department}</span>
                    <h3 className="font-serif text-sm font-bold text-brand-black line-clamp-1">{product.title}</h3>
                    <p className="text-xs font-bold tabular-nums text-brand-black mt-1">{formattedPrice}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-brand-border flex gap-2">
                    <button
                      onClick={() => {
                        addItem({
                          productId: product.id,
                          productSlug: product.slug,
                          productTitle: product.title,
                          productImage: product.images[0],
                          variantId: `${product.id}-default`,
                          size: product.sizes[0] || "M",
                          colorName: product.colors[0]?.name || "Black",
                          colorHex: product.colors[0]?.hex || "#111",
                          unitPriceUSD: product.basePriceUSD,
                          quantity: 1,
                        });
                      }}
                      className="flex-1 py-2 bg-brand-black text-white text-[10px] font-bold uppercase tracking-wider hover:bg-brand-pink transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ShoppingBag size={12} />
                      <span>Move to Bag</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
