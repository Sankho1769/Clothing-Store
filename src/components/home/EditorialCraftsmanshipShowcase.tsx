"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, ZoomIn, Eye, CheckCircle2 } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface CraftsmanshipAngle {
  id: string;
  title: string;
  tag: string;
  headline: string;
  description: string;
  image: string;
  macroZoom: string;
  details: string[];
}

const PERSPECTIVES: CraftsmanshipAngle[] = [
  {
    id: "tailoring",
    title: "01 / ARCHITECTURAL SILHOUETTE",
    tag: "DRAPE & STRUCTURE",
    headline: "Precision Form Meets Fluid Kinetic Drape",
    description:
      "Engineered with structured raglan sleeves, crisp storm flaps, and deliberate geometric proportion. Designed to hold shape while moving effortlessly.",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=85",
    macroZoom: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=85",
    details: ["Structured Raglan Construction", "Unlined Breathable Architecture", "Precision Storm Flap Draping"],
  },
  {
    id: "piping",
    title: "02 / SIGNATURE LEMON PIPING",
    tag: "INTERNAL ATELIER FINISH",
    headline: "Deliberate Color-Blocked Interior Seam Architecture",
    description:
      "Every interior seam is bound with signature Lemon Yellow cotton piping. A discrete mark of atelier craftsmanship visible only to the wearer.",
    image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=85",
    macroZoom: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85",
    details: ["Hand-Finished Seam Bindings", "Signature Lemon Accent Detailing", "Reinforced Stress Points"],
  },
  {
    id: "textile",
    title: "03 / TEXTILE INTEGRITY",
    tag: "SURFACE & WEAVE",
    headline: "High-Density Woven Twill with Natural Luster",
    description:
      "Selected for weight, hand-feel, and graceful aging. High-density yarns resist creasing while maintaining a soft, luminous drape under natural light.",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=85",
    macroZoom: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=85",
    details: ["High-Density Yarn Count", "Wrinkle-Resistant Memory Weave", "Refined Subtle Sheen"],
  },
];

export function EditorialCraftsmanshipShowcase() {
  const [activeTab, setActiveTab] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const { currentRegion } = useMarketStore();
  const current = PERSPECTIVES[activeTab];

  return (
    <section className="w-full py-16 sm:py-24 bg-[#FAFAFA] text-brand-black border-y border-brand-border" aria-label="Atelier Craftsmanship Showcase">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-6 border-b border-brand-border gap-6">
          <div className="max-w-2xl">
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase flex items-center gap-1.5 mb-2">
              <Sparkles size={13} />
              <span>TEXTILE INTEGRITY &amp; ATELIER CRAFTSMANSHIP</span>
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
              Anatomy of Contemporary Luxury
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-2 leading-relaxed">
              Multi-angle photography and macro textile inspection. Real garment craftsmanship without artificial 3D approximations.
            </p>
          </div>

          {/* Perspective Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {PERSPECTIVES.map((p, idx) => (
              <button
                key={p.id}
                onClick={() => {
                  setActiveTab(idx);
                  setIsZoomed(false);
                }}
                className={`px-2.5 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs font-bold tracking-wider uppercase transition-all whitespace-nowrap border ${
                  activeTab === idx
                    ? "bg-brand-black text-white border-brand-black shadow-subtle"
                    : "bg-white text-brand-black border-brand-border hover:border-brand-pink"
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Editorial Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Main Visual Stage (7 cols) */}
          <div className="lg:col-span-7">
            <div className="relative aspect-[4/5] bg-white border border-brand-border shadow-subtle overflow-hidden group">
              <img
                src={isZoomed ? current.macroZoom : current.image}
                alt={current.headline}
                className="w-full h-full object-cover transition-all duration-700 ease-out"
              />

              {/* Tag & Macro Toggle Overlay */}
              <div className="absolute top-4 left-4 z-10">
                <span className="inline-block px-3 py-1 bg-brand-pink text-white text-[10px] font-bold uppercase tracking-widest">
                  {current.tag}
                </span>
              </div>

              <div className="absolute bottom-4 right-4 z-10 flex gap-2">
                <button
                  onClick={() => setIsZoomed(!isZoomed)}
                  className="px-3 py-2 bg-white/95 text-brand-black text-xs font-bold tracking-wider uppercase backdrop-blur-sm border border-brand-border shadow-subtle hover:bg-brand-lemon transition-colors flex items-center gap-1.5"
                  aria-label={isZoomed ? "Switch to standard studio view" : "Switch to macro fabric view"}
                >
                  <ZoomIn size={14} />
                  <span>{isZoomed ? "STANDARD VIEW" : "MACRO FABRIC ZOOM"}</span>
                </button>
              </div>

              {/* Angle watermark */}
              <div className="absolute bottom-4 left-4 z-10 bg-black/70 backdrop-blur-sm text-white px-3 py-1.5 text-[10px] font-mono tracking-widest uppercase">
                {isZoomed ? "MACRO WEAVE INSPECTION • 4X" : "STUDIO ANGLE • SS2026 ATELIER"}
              </div>
            </div>
          </div>

          {/* Editorial Technical Description (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <span className="text-xs font-bold tracking-widest text-brand-lemon bg-brand-black px-2.5 py-1 uppercase inline-block">
              {current.title}
            </span>

            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-black leading-snug">
              {current.headline}
            </h3>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
              {current.description}
            </p>

            {/* Atelier Feature Checklist */}
            <div className="space-y-3 pt-2 border-t border-brand-border">
              {current.details.map((detail, idx) => (
                <div key={idx} className="flex items-center gap-2.5 text-xs text-brand-black font-medium">
                  <CheckCircle2 size={16} className="text-brand-pink shrink-0" />
                  <span>{detail}</span>
                </div>
              ))}
            </div>

            {/* Call to Action */}
            <div className="pt-4">
              <Link
                href="/catalog"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors group shadow-subtle"
              >
                <span>EXPLORE ALL ATELIER PIECES</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
