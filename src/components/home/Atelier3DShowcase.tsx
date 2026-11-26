"use client";

import React, { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, Sparkles, Layers, RotateCw } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

const GarmentViewer3D = dynamic(
  () => import("@/components/3d/GarmentViewer3D").then((m) => m.GarmentViewer3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-neutral-900">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-2 border-brand-pink border-t-transparent rounded-full animate-spin" />
          <span className="text-[10px] text-brand-softLemon uppercase tracking-widest font-semibold">
            Initializing 3D WebGL Garment Stage...
          </span>
        </div>
      </div>
    ),
  }
);

export function Atelier3DShowcase() {
  const [selectedColor, setSelectedColor] = useState({ name: "Signature Pink", hex: "#F43F91" });
  const { currentRegion } = useMarketStore();

  const colorways = [
    { name: "Signature Pink", hex: "#F43F91" },
    { name: "Lemon Yellow", hex: "#FFE51A" },
    { name: "Ink Black", hex: "#111111" },
    { name: "Pure White", hex: "#FFFFFF" },
  ];

  const priceFormatted = CommerceService.formatPrice(68000, currentRegion);

  return (
    <section className="w-full py-16 sm:py-24 bg-neutral-950 text-white border-b border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="mb-12 text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold tracking-widest text-brand-lemon uppercase flex items-center justify-center gap-1.5 mb-2">
            <Sparkles size={13} />
            <span>INTERACTIVE 3D GARMENT ATELIER</span>
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl font-bold text-white">
            360° Architectural Inspection
          </h2>
          <p className="text-xs sm:text-sm text-neutral-400 mt-2 leading-relaxed">
            Examine our flagship Sculptural Silk Trench Coat in real-time WebGL. Rotate with cursor/touch, inspect seam tension, and switch colorways.
          </p>
        </div>

        {/* 3D Showcase Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          
          {/* 3D WebGL Canvas (Left 7 cols) */}
          <div className="lg:col-span-7 aspect-[4/5] sm:aspect-[4/3] relative bg-neutral-900 border border-neutral-800 overflow-hidden shadow-elevated">
            <GarmentViewer3D
              colorHex={selectedColor.hex}
              staticFallbackImage="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1000&q=80"
              title="Sculptural Silk Trench Coat"
              modelType="coat"
            />
            
            <div className="absolute bottom-3 left-3 bg-black/80 backdrop-blur-sm border border-neutral-700 px-3 py-1.5 text-[10px] text-brand-softLemon tracking-wider font-mono">
              ⟳ DRAG TO ROTATE 360° • PINCH TO ZOOM
            </div>
          </div>

          {/* Garment Details & Controls (Right 5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
                HAUTE COUTURE FLAGSHIP
              </span>
              <h3 className="font-serif text-3xl sm:text-4xl font-bold text-white">
                Sculptural Silk Trench Coat
              </h3>
              <p className="text-xs text-neutral-400 mt-1">
                Architectural drape in pure 100% Mulberry silk with signature Lemon interior binding.
              </p>
            </div>

            {/* Price Badge */}
            <div className="border-y border-neutral-800 py-4 flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold tabular-nums text-white">{priceFormatted}</span>
                <span className="text-xs text-neutral-400 block mt-0.5">
                  {currentRegion.taxIncluded ? "Taxes & Duties Included" : "Sales tax calculated at checkout"}
                </span>
              </div>
              <span className="text-xs text-brand-lemon font-semibold bg-brand-lemon/10 px-2 py-1 border border-brand-lemon/30">
                In Stock &amp; Ready to Ship
              </span>
            </div>

            {/* Colorway Swatch Switcher */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-white uppercase tracking-wider">Inspect Colorway:</span>
                <span className="text-brand-lemon font-medium">{selectedColor.name}</span>
              </div>
              <div className="flex items-center gap-3">
                {colorways.map((c) => {
                  const isSelected = selectedColor.name === c.name;
                  return (
                    <button
                      key={c.name}
                      onClick={() => setSelectedColor(c)}
                      className={`w-9 h-9 rounded-full border-2 transition-transform hit-slop ${
                        isSelected
                          ? "scale-110 border-white ring-2 ring-brand-pink"
                          : "border-neutral-600 hover:scale-105"
                      }`}
                      style={{ backgroundColor: c.hex }}
                      aria-label={`Inspect in ${c.name}`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Garment Specs List */}
            <div className="space-y-2 text-xs text-neutral-300">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-brand-pink rounded-full" />
                <span>Fabric: 100% Sandwashed Mulberry Silk (22 Momme)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-brand-lemon rounded-full" />
                <span>Interior: Signature Lemon Cupro piped seam bindings</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-white rounded-full" />
                <span>Closure: Double-breasted horn buttons &amp; belt sash</span>
              </div>
            </div>

            {/* CTA */}
            <div className="pt-2">
              <Link
                href="/products/sculptural-silk-trench-coat"
                className="w-full py-4 bg-brand-pink text-white text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all flex items-center justify-center gap-2 group shadow-elevated"
              >
                <span>OPEN FULL PRODUCT PAGE</span>
                <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
