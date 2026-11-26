"use client";

import React, { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Heart, ShieldCheck, RefreshCw, Globe, Check } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { SizeGuideModal } from "@/components/product/SizeGuideModal";
import { ProductCard } from "@/components/product/ProductCard";
import { useCartStore } from "@/lib/store/useCartStore";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useMarketStore } from "@/lib/store/useMarketStore";

// Dynamic import for GarmentViewer3D to isolate WebGL bundle and optimize initial load
const GarmentViewer3D = dynamic(
  () => import("@/components/3d/GarmentViewer3D").then((mod) => mod.GarmentViewer3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full aspect-[4/5] bg-brand-neutral flex items-center justify-center border border-brand-border">
        <div className="flex flex-col items-center gap-2">
          <div className="w-7 h-7 border-2 border-brand-pink border-t-transparent rounded-full animate-spin" />
          <span className="text-[10px] text-brand-black uppercase tracking-widest font-semibold">
            Initializing 3D Garment...
          </span>
        </div>
      </div>
    ),
  }
);

interface ProductDetailClientProps {
  product: Product;
}

export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || { name: "Signature Pink", hex: "#F43F91" });
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || "M");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [addedAnimation, setAddedAnimation] = useState(false);

  const addItem = useCartStore((s) => s.addItem);
  const { toggleWishlist, isInWishlist } = useWishlistStore();
  const { currentRegion } = useMarketStore();
  const inWishlist = isInWishlist(product.id);

  const formattedPrice = CommerceService.formatPrice(product.basePriceUSD, currentRegion);
  const relatedProducts = CommerceService.getRelatedProducts(product, 4);

  const selectedVariant = product.variants.find(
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
    setTimeout(() => setAddedAnimation(false), 1500);
  };

  return (
    <div className="w-full">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 border-b border-brand-border text-xs text-brand-muted">
        <Link href="/" className="hover:text-black">Home</Link>
        <span className="mx-2">/</span>
        <Link href={`/${product.department}`} className="capitalize hover:text-black">{product.department}</Link>
        <span className="mx-2">/</span>
        <Link href={`/${product.department}?category=${product.category}`} className="capitalize hover:text-black">{product.category}</Link>
        <span className="mx-2">/</span>
        <span className="text-brand-black font-semibold">{product.title}</span>
      </nav>

      {/* Main Product Showcase Layout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          
          {/* Left Column: 3D Garment Stage or Multi-angle Photography (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {product.has3DModel ? (
              <GarmentViewer3D
                colorHex={selectedColor.hex}
                staticFallbackImage={product.images[activeImageIndex] || product.images[0]}
                title={product.title}
                modelType={product.model3DType}
              />
            ) : (
              <div className="w-full aspect-[4/5] bg-neutral-100 overflow-hidden shadow-subtle border border-brand-border">
                <img
                  src={product.images[activeImageIndex] || product.images[0]}
                  alt={product.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Thumbnail Navigation Strip */}
            <div className="flex gap-3 overflow-x-auto pb-2">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-20 aspect-[3/4] flex-shrink-0 border overflow-hidden transition-all ${
                    activeImageIndex === idx ? "border-brand-pink ring-1 ring-brand-pink" : "border-neutral-200 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={img} alt={`${product.title} angle ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Editorial Details, Swatches, Sizing, CTAs (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
                {product.collection}
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black tracking-tight text-balance">
                {product.title}
              </h1>
              <p className="text-xs text-brand-muted mt-1">{product.subtitle}</p>
            </div>

            {/* Price with Tabular Numbers (Pattern 16) */}
            <div className="border-y border-brand-border py-4 flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold tabular-nums text-brand-black">{formattedPrice}</span>
                <span className="text-xs text-neutral-400 block mt-0.5">
                  {currentRegion.taxIncluded ? "Taxes & Duties Included" : "Sales tax calculated at checkout"}
                </span>
              </div>
              <span className="text-xs text-green-700 font-semibold bg-green-50 px-2 py-1 border border-green-200">
                In Stock &amp; Ready to Ship
              </span>
            </div>

            {/* Colour Swatches Selector */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-brand-black uppercase tracking-wider">Colour:</span>
                <span className="text-brand-muted font-medium">{selectedColor.name}</span>
              </div>
              <div className="flex items-center gap-3">
                {product.colors.map((color) => {
                  const isSelected = selectedColor.name === color.name;
                  return (
                    <button
                      key={color.name}
                      onClick={() => setSelectedColor(color)}
                      className={`w-8 h-8 rounded-full border-2 transition-transform hit-slop flex items-center justify-center ${
                        isSelected ? "scale-110 border-brand-black ring-2 ring-brand-pink" : "border-neutral-300 hover:scale-105"
                      }`}
                      style={{ backgroundColor: color.hex }}
                      aria-label={`Select color ${color.name}`}
                    >
                      {isSelected && (
                        <Check size={14} className={color.name.includes("White") ? "text-black" : "text-white"} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector Grid with Size Guide */}
            <div className="space-y-2 pt-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-brand-black uppercase tracking-wider">Select Size:</span>
                <button
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-brand-pink font-semibold hover:underline hit-slop"
                >
                  Size Guide 📏
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {product.sizes.map((size) => {
                  const isSelected = selectedSize === size;
                  return (
                    <button
                      key={size}
                      onClick={() => setSelectedSize(size)}
                      className={`py-2.5 text-xs font-bold transition-all border ${
                        isSelected
                          ? "bg-brand-black text-white border-brand-black"
                          : "bg-white text-brand-black border-brand-border hover:border-black"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action CTAs: Add to Bag & Wishlist */}
            <div className="pt-4 flex gap-3">
              <button
                onClick={handleAddToBag}
                disabled={!isAvailable}
                className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest transition-all shadow-subtle ${
                  isAvailable
                    ? "bg-brand-black text-white hover:bg-brand-pink active:scale-98"
                    : "bg-neutral-200 text-neutral-400 cursor-not-allowed"
                }`}
              >
                {addedAnimation ? "ADDED TO SHOPPING BAG ✓" : isAvailable ? "ADD TO SHOPPING BAG" : "OUT OF STOCK"}
              </button>

              <button
                onClick={() => toggleWishlist(product.id)}
                className={`px-5 border border-brand-black transition-colors hit-slop flex items-center justify-center ${
                  inWishlist ? "bg-brand-softPink text-brand-pink border-brand-pink" : "bg-white hover:text-brand-pink"
                }`}
                aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
              >
                <Heart size={20} fill={inWishlist ? "#F43F91" : "none"} />
              </button>
            </div>

            {/* Fabric Details & Garment Care Specs */}
            <div className="border-t border-brand-border pt-6 space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-brand-black uppercase tracking-wider mb-1">Fabric &amp; Composition</h4>
                <p className="text-brand-muted leading-relaxed">{product.material}</p>
              </div>

              <div>
                <h4 className="font-bold text-brand-black uppercase tracking-wider mb-1">Care &amp; Maintenance</h4>
                <p className="text-brand-muted leading-relaxed">{product.careInstructions}</p>
              </div>

              <div>
                <h4 className="font-bold text-brand-black uppercase tracking-wider mb-1">Description &amp; Fit</h4>
                <p className="text-brand-muted leading-relaxed">{product.description}</p>
              </div>
            </div>

            {/* Delivery & Return Assurances */}
            <div className="bg-brand-neutral p-4 space-y-2.5 text-[11px] text-brand-black">
              <div className="flex items-center gap-2">
                <Globe size={15} className="text-brand-pink" />
                <span>Worldwide Express Delivery via DHL (Tracked)</span>
              </div>
              <div className="flex items-center gap-2">
                <RefreshCw size={15} className="text-brand-lemon" />
                <span>Complimentary 30-day global returns &amp; exchanges</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-brand-black" />
                <span>Direct-to-consumer authenticity guarantee</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <section className="bg-brand-neutral/30 border-t border-brand-border py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h3 className="font-serif text-2xl font-bold text-brand-black mb-8 border-b border-brand-border pb-4">
              Complete the Atelier Look
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        department={product.department}
      />
    </div>
  );
}
