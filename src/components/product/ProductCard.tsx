"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [selectedColor, setSelectedColor] = useState(product.colors[0]);
  
  const { toggleWishlist, isInWishlist } = useWishlistStore();
  const { currentRegion } = useMarketStore();
  const inWishlist = isInWishlist(product.id);

  const formattedPrice = CommerceService.formatPrice(product.basePriceUSD, currentRegion);

  return (
    <article className="group relative flex flex-col bg-white">
      {/* Product Image Frame */}
      <div
        className="relative w-full aspect-[3/4] bg-neutral-100 overflow-hidden"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <Link href={`/products/${product.slug}`} className="block w-full h-full focus:outline-none">
          <img
            src={isHovered && product.images[1] ? product.images[1] : product.images[0]}
            alt={product.title}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            loading="lazy"
          />
        </Link>

        {/* 3D Interactive Badge (Pattern 04) */}
        {product.has3DModel && (
          <span className="absolute top-2.5 left-2.5 bg-brand-black/90 text-brand-lemon text-[9px] font-bold px-2 py-1 tracking-wider uppercase">
            3D WEBGL
          </span>
        )}

        {/* New Arrival Badge */}
        {product.isNewArrival && !product.has3DModel && (
          <span className="absolute top-2.5 left-2.5 bg-brand-pink text-white text-[9px] font-bold px-2 py-1 tracking-wider uppercase">
            NEW
          </span>
        )}

        {/* Wishlist Button with Hit-Slop (Pattern 13) */}
        <button
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product.id);
          }}
          className={`absolute top-2.5 right-2.5 p-2 bg-white/90 hover:bg-white text-brand-black rounded-none shadow-sm transition-colors hit-slop ${
            inWishlist ? "text-brand-pink" : "hover:text-brand-pink"
          }`}
          aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart size={16} fill={inWishlist ? "#F43F91" : "none"} />
        </button>
      </div>

      {/* Editorial Content Info */}
      <div className="pt-3 pb-2 flex flex-col flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-semibold tracking-widest text-brand-muted uppercase">
            {product.category}
          </span>

          {/* Color Swatches */}
          <div className="flex items-center space-x-1">
            {product.colors.map((color) => (
              <button
                key={color.name}
                onClick={() => setSelectedColor(color)}
                className={`w-2.5 h-2.5 rounded-full border ${
                  selectedColor.name === color.name ? "ring-1 ring-brand-black" : "border-neutral-300"
                }`}
                style={{ backgroundColor: color.hex }}
                aria-label={`Select ${color.name}`}
              />
            ))}
          </div>
        </div>

        <Link href={`/products/${product.slug}`} className="focus:outline-none">
          <h3 className="font-serif text-sm font-bold text-brand-black group-hover:text-brand-pink transition-colors line-clamp-1">
            {product.title}
          </h3>
        </Link>

        <p className="text-[11px] text-brand-muted line-clamp-1 mt-0.5">
          {product.subtitle}
        </p>

        {/* Price in Tabular Numbers (Pattern 16) */}
        <div className="mt-2 pt-1 border-t border-neutral-100 flex items-center justify-between">
          <span className="text-xs font-bold tabular-nums text-brand-black">
            {formattedPrice}
          </span>
          <span className="text-[10px] text-neutral-400">
            {currentRegion.taxIncluded ? "Tax Incl." : "+ Tax"}
          </span>
        </div>
      </div>
    </article>
  );
}
