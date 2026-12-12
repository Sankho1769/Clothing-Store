"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Heart, Eye, Plus, Check } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { useCartStore } from "@/lib/store/useCartStore";

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || { name: "Default", hex: "#111" });
  const [showQuickAddSizes, setShowQuickAddSizes] = useState(false);
  const [addedAnimation, setAddedAnimation] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  const { toggleWishlist, isInWishlist } = useWishlistStore();
  const { currentRegion } = useMarketStore();
  const addItem = useCartStore((s) => s.addItem);
  const inWishlist = isInWishlist(product.id);

  // Synchronize displayed image with selected colour variant index
  const colorIndex = Math.max(
    0,
    product.colors.findIndex((c) => c.name === selectedColor.name)
  );
  const baseImage =
    product.images[colorIndex % product.images.length] ||
    product.images[0] ||
    "/images/product-placeholder.svg";
  const hoverImage =
    product.images[(colorIndex + 1) % product.images.length] ||
    product.images[1] ||
    baseImage;

  const displayImage = imageError
    ? "/images/product-placeholder.svg"
    : isHovered
    ? hoverImage
    : baseImage;

  // Cached images can finish before React hydrates and attaches onLoad. Read
  // the committed element state as well so those product cards do not remain
  // hidden behind their loading skeleton.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) setImageLoaded(true);
  }, [displayImage]);

  const formattedPrice = CommerceService.formatPrice(product.basePriceUSD, currentRegion);

  const handleQuickAdd = (size: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    addItem({
      productId: product.id,
      productSlug: product.slug,
      productTitle: product.title,
      productImage: displayImage,
      variantId: `${product.id}-${size}-${selectedColor.name}`,
      size,
      colorName: selectedColor.name,
      colorHex: selectedColor.hex,
      unitPriceUSD: product.basePriceUSD,
      quantity: 1,
    });

    setAddedAnimation(true);
    setShowQuickAddSizes(false);
    setTimeout(() => setAddedAnimation(false), 1500);
  };

  return (
    <article className="group relative flex flex-col bg-white border border-transparent hover:border-brand-border transition-colors">
      {/* Product Image Frame */}
      <div
        className="relative w-full aspect-[3/4] bg-neutral-100 overflow-hidden"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setShowQuickAddSizes(false);
        }}
      >
        <Link href={`/products/${product.slug}`} className="block w-full h-full focus:outline-none">
          {/* Subtle Skeleton Placeholder while image is decoding */}
          {!imageLoaded && !imageError && (
            <div data-testid="product-card-image-skeleton" className="absolute inset-0 bg-neutral-100 animate-pulse" />
          )}
          <img
            ref={imageRef}
            data-testid="product-card-image"
            src={displayImage}
            alt={`${product.title} - ${selectedColor.name}`}
            className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${
              imageLoaded || imageError ? "opacity-100" : "opacity-0"
            }`}
            loading="lazy"
            decoding="async"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageError(true)}
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10 pointer-events-none">
          {product.isNewArrival && (
            <span className="bg-brand-pink text-white text-[9px] font-bold px-2 py-0.5 tracking-wider uppercase shadow-subtle">
              NEW
            </span>
          )}
          {product.isBestseller && (
            <span className="bg-brand-lemon text-brand-black text-[9px] font-bold px-2 py-0.5 tracking-wider uppercase shadow-subtle">
              BESTSELLER
            </span>
          )}
        </div>

        {/* Wishlist Button with 44px+ Hit Area */}
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute top-2 right-2 min-h-[44px] min-w-[44px] p-2 bg-white/90 hover:bg-white text-brand-black rounded-none shadow-sm transition-colors z-10 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
            inWishlist ? "text-brand-pink" : "hover:text-brand-pink"
          }`}
          aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart size={16} fill={inWishlist ? "#F43F91" : "none"} />
        </button>

        {/* Hover Action Bar with 44px Interaction Targets */}
        <div className="absolute bottom-0 inset-x-0 p-2 bg-white/95 backdrop-blur-sm border-t border-brand-border flex items-center justify-between gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          {onQuickView && (
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView(product);
              }}
              className="flex-1 min-h-[44px] py-2 px-2 bg-white hover:bg-neutral-100 border border-brand-border text-brand-black text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-1 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label={`Quick view for ${product.title}`}
            >
              <Eye size={14} />
              <span>PREVIEW</span>
            </button>
          )}

          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowQuickAddSizes(!showQuickAddSizes);
            }}
            className={`flex-1 min-h-[44px] py-2 px-2 border text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-1 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
              addedAnimation
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-brand-black hover:bg-brand-pink text-white border-brand-black hover:border-brand-pink"
            }`}
          >
            {addedAnimation ? (
              <>
                <Check size={13} />
                <span>ADDED</span>
              </>
            ) : (
              <>
                <Plus size={13} />
                <span>QUICK ADD</span>
              </>
            )}
          </button>
        </div>

        {/* Quick Size Selection Overlay when Quick Add is clicked */}
        {showQuickAddSizes && (
          <div
            className="absolute inset-0 bg-white/95 backdrop-blur-sm p-4 flex flex-col justify-center items-center text-center z-20 animate-in fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider mb-2">
              Select Size
            </span>
            <div className="flex flex-wrap justify-center gap-1.5 max-w-[200px] mb-3">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  onClick={(e) => handleQuickAdd(sz, e)}
                  className="min-h-[44px] min-w-[44px] p-2 bg-white hover:bg-brand-pink hover:text-white border border-brand-border text-xs font-bold text-brand-black transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                >
                  {sz}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowQuickAddSizes(false)}
              className="text-[10px] text-brand-muted hover:text-black underline uppercase min-h-[44px] px-3 flex items-center justify-center"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Editorial Content Info */}
      <div className="pt-3 pb-2 px-1 flex flex-col flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
            {product.category}
          </span>

          {/* Color Swatches with Expanded Hit Slop */}
          <div className="flex items-center -space-x-1">
            {product.colors.map((color) => (
              <button
                key={color.name}
                onClick={() => {
                  setSelectedColor(color);
                  setImageLoaded(true);
                }}
                className="p-1.5 min-h-[32px] min-w-[32px] flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink rounded-full outline-none"
                aria-label={`Select colorway ${color.name}`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full border transition-transform block ${
                    selectedColor.name === color.name ? "ring-2 ring-brand-pink scale-110 border-black" : "border-neutral-300"
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              </button>
            ))}
          </div>
        </div>

        <Link href={`/products/${product.slug}`} className="focus:outline-none">
          <h3 className="font-serif text-sm sm:text-base font-bold text-brand-black group-hover:text-brand-pink transition-colors line-clamp-1">
            {product.title}
          </h3>
        </Link>

        <p className="text-xs text-neutral-600 line-clamp-1 mt-0.5">
          {product.subtitle}
        </p>

        {/* Price & Tax */}
        <div className="mt-2.5 pt-2 border-t border-neutral-100 flex items-center justify-between">
          <span className="text-sm font-bold tabular-nums text-brand-black">
            {formattedPrice}
          </span>
          <span className="text-xs text-neutral-500">
            {currentRegion.taxIncluded ? "Tax Incl." : "+ Tax"}
          </span>
        </div>
      </div>
    </article>
  );
}
