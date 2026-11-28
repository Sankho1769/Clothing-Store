"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, Heart, Check, ArrowRight, ShieldCheck, RefreshCw } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useCartStore } from "@/lib/store/useCartStore";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface QuickViewModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

export function QuickViewModal({ product, isOpen, onClose }: QuickViewModalProps) {
  if (!isOpen || !product) return null;

  const [selectedColor, setSelectedColor] = useState(product.colors[0] || { name: "Default", hex: "#000" });
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || "M");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [addedAnimation, setAddedAnimation] = useState(false);

  const addItem = useCartStore((s) => s.addItem);
  const { toggleWishlist, isInWishlist } = useWishlistStore();
  const { currentRegion } = useMarketStore();
  const inWishlist = isInWishlist(product.id);

  const formattedPrice = CommerceService.formatPrice(product.basePriceUSD, currentRegion);

  const selectedVariant = product.variants?.find(
    (v) => v.size === selectedSize && v.colorName === selectedColor.name
  );

  const isAvailable = selectedVariant ? selectedVariant.inStock : true;

  const handleAddToBag = () => {
    if (!isAvailable) return;

    addItem({
      productId: product.id,
      productSlug: product.slug,
      productTitle: product.title,
      productImage: product.images[0],
      variantId: selectedVariant?.id || `${product.id}-${selectedSize}-${selectedColor.name}`,
      size: selectedSize,
      colorName: selectedColor.name,
      colorHex: selectedColor.hex,
      unitPriceUSD: product.basePriceUSD,
      quantity: 1,
    });

    setAddedAnimation(true);
    setTimeout(() => {
      setAddedAnimation(false);
      onClose();
    }, 1200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick preview for ${product.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="relative w-full max-w-4xl bg-white shadow-2xl border border-brand-border overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button with 44px Hit Target */}
        <button
          onClick={onClose}
          aria-label="Close product quick view"
          className="absolute top-3 right-3 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-brand-black hover:text-brand-pink transition-colors bg-white/90 shadow-sm focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
        >
          <X size={20} />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left: Product Imagery Stage */}
          <div className="relative bg-neutral-100 flex flex-col justify-between p-4 sm:p-6 border-b md:border-b-0 md:border-r border-brand-border">
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-white border border-brand-border">
              <img
                src={product.images[activeImageIndex] || product.images[0] || "/images/product-placeholder.svg"}
                alt={product.title}
                className="w-full h-full object-cover"
                decoding="async"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "/images/product-placeholder.svg";
                }}
              />
              <span className="absolute top-3 left-3 bg-brand-black text-white text-[9px] font-bold px-2 py-1 uppercase tracking-wider">
                {product.department}
              </span>
            </div>

            {/* Thumbnails */}
            {product.images.length > 1 && (
              <div className="flex gap-2 mt-3 overflow-x-auto">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`w-14 aspect-[3/4] border overflow-hidden transition-all ${
                      activeImageIndex === idx ? "border-brand-pink ring-2 ring-brand-pink" : "border-neutral-200 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Product Details, Swatches, Sizing, Add to Bag */}
          <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <span className="text-[10px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
                {product.collection}
              </span>
              <h2 className="font-serif text-2xl font-bold text-brand-black">
                {product.title}
              </h2>
              <p className="text-xs text-brand-muted mt-1">{product.subtitle}</p>

              {/* Price */}
              <div className="mt-4 pb-3 border-b border-brand-border flex items-baseline justify-between">
                <div>
                  <span className="text-xl font-bold tabular-nums text-brand-black">
                    {formattedPrice}
                  </span>
                  <span className="text-[10px] text-brand-muted block">
                    {currentRegion.taxIncluded ? "Taxes & Duties Included" : "Sales tax calculated at checkout"}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                  Ready to Ship
                </span>
              </div>

              {/* Color Selection with 44px Hit Targets */}
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-brand-black uppercase tracking-wider">Colour:</span>
                  <span className="text-brand-muted">{selectedColor.name}</span>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {product.colors.map((c, idx) => (
                    <button
                      key={c.name}
                      onClick={() => {
                        setSelectedColor(c);
                        setActiveImageIndex(idx % product.images.length);
                      }}
                      className="min-h-[44px] min-w-[44px] p-2 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                      aria-label={`Select color ${c.name}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full border transition-all block ${
                          selectedColor.name === c.name ? "ring-2 ring-brand-pink scale-110 border-black" : "border-neutral-300 opacity-80 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Size Selection with 44px Hit Targets */}
              <div className="mt-5 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-brand-black uppercase tracking-wider">Select Size:</span>
                  <span className="text-brand-pink font-semibold">{selectedSize}</span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {product.sizes.map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setSelectedSize(sz)}
                      className={`min-h-[44px] py-2 text-xs font-bold border transition-all flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                        selectedSize === sz
                          ? "bg-brand-black text-white border-brand-black shadow-sm"
                          : "bg-white text-brand-black border-neutral-200 hover:border-black"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions: Add to Bag & Wishlist with 48px CTAs */}
            <div className="space-y-3 pt-4 border-t border-brand-border">
              <div className="flex gap-3">
                <button
                  onClick={handleAddToBag}
                  disabled={!isAvailable}
                  className={`flex-1 min-h-[48px] py-3.5 text-xs font-bold tracking-widest uppercase transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                    addedAnimation
                      ? "bg-emerald-600 text-white"
                      : isAvailable
                      ? "bg-brand-black hover:bg-brand-pink text-white shadow-subtle active:scale-98"
                      : "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                  }`}
                >
                  {addedAnimation ? (
                    <>
                      <Check size={16} />
                      <span>ADDED TO BAG</span>
                    </>
                  ) : (
                    <span>ADD TO SHOPPING BAG</span>
                  )}
                </button>

                <button
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
                  className={`min-h-[48px] min-w-[48px] px-4 py-3.5 border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                    inWishlist ? "border-brand-pink text-brand-pink bg-brand-softPink/30" : "border-brand-border hover:border-black text-brand-black"
                  }`}
                >
                  <Heart size={18} fill={inWishlist ? "#F43F91" : "none"} />
                </button>
              </div>

              <div className="text-center">
                <Link
                  href={`/products/${product.slug}`}
                  onClick={onClose}
                  className="min-h-[44px] text-xs font-bold text-brand-muted hover:text-brand-pink uppercase tracking-widest inline-flex items-center justify-center gap-1 group focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                >
                  <span>View Full Product Details</span>
                  <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
