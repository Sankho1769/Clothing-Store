"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface ImageMarqueeProps {
  products: Product[];
  direction?: "left" | "right";
  speed?: "slow" | "normal" | "fast";
  title?: string;
  subtitle?: string;
  className?: string;
}

export function ImageMarquee({
  products,
  direction = "left",
  speed = "normal",
  title,
  subtitle,
  className = "",
}: ImageMarqueeProps) {
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { currentRegion } = useMarketStore();

  const isRunning = !isUserPaused && !isHovered;

  const durationMap = {
    slow: "60s",
    normal: "38s",
    fast: "24s",
  };

  const animationDirection = direction === "left" ? "animate-marquee-left" : "animate-marquee-right";

  return (
    <section className={`w-full py-6 sm:py-10 bg-white overflow-hidden ${className}`}>
      {(title || subtitle) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            {subtitle && (
              <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
                {subtitle}
              </span>
            )}
            {title && (
              <h2 className="font-serif text-2xl sm:text-4xl font-bold text-brand-black">
                {title}
              </h2>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsUserPaused(!isUserPaused)}
              aria-label={isUserPaused ? "Resume image strip animation" : "Pause image strip animation"}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-full border border-neutral-300 hover:border-black text-brand-black transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            >
              {isUserPaused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <Link
              href="/shop"
              className="text-xs font-bold text-brand-black hover:text-brand-pink tracking-widest uppercase flex items-center gap-1 group"
            >
              <span>Explore Shop ({products.length} Pieces)</span>
              <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      )}

      {/* Marquee Scroller Track Container - Strict explicit height & non-wrapping horizontal layout */}
      <div
        className="relative w-full h-[320px] sm:h-[390px] overflow-hidden select-none"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        role="region"
        aria-label="Continuous product image carousel"
      >
        <div className="flex w-max items-center h-full flex-nowrap">
          {/* Primary Track */}
          <div
            className={`flex items-center gap-4 sm:gap-6 pr-4 sm:pr-6 shrink-0 flex-nowrap h-full ${animationDirection}`}
            style={{
              animationDuration: durationMap[speed],
              animationPlayState: isRunning ? "running" : "paused",
            }}
          >
            {products.map((product) => {
              const formattedPrice = CommerceService.formatPrice(
                product.basePriceUSD,
                currentRegion
              );

              return (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  className="group relative w-52 sm:w-64 h-[300px] sm:h-[370px] bg-neutral-100 overflow-hidden shrink-0 border border-brand-border block transition-transform duration-300 hover:-translate-y-1 shadow-subtle"
                >
                  <img
                    src={product.images[0]}
                    alt={product.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  
                  {/* Subtle Gradient Overlay & Product Caption */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-4 text-white">
                    <span className="text-[9px] font-bold text-brand-lemon tracking-widest uppercase mb-0.5">
                      {product.department} • {product.category}
                    </span>
                    <h3 className="font-serif text-sm sm:text-base font-bold text-white group-hover:text-brand-pink transition-colors line-clamp-1">
                      {product.title}
                    </h3>
                    <div className="mt-1 flex items-baseline justify-between text-xs">
                      <span className="font-semibold text-neutral-200 tabular-nums">
                        {formattedPrice}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-brand-lemon tracking-wider group-hover:translate-x-0.5 transition-transform">
                        Explore →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Cloned Track for Seamless Infinite Loop */}
          <div
            className={`flex items-center gap-4 sm:gap-6 pr-4 sm:pr-6 shrink-0 flex-nowrap h-full ${animationDirection}`}
            style={{
              animationDuration: durationMap[speed],
              animationPlayState: isRunning ? "running" : "paused",
            }}
            aria-hidden="true"
          >
            {products.map((product) => {
              const formattedPrice = CommerceService.formatPrice(
                product.basePriceUSD,
                currentRegion
              );

              return (
                <Link
                  key={`clone-${product.id}`}
                  href={`/products/${product.slug}`}
                  tabIndex={-1}
                  className="group relative w-52 sm:w-64 h-[300px] sm:h-[370px] bg-neutral-100 overflow-hidden shrink-0 border border-brand-border block transition-transform duration-300 hover:-translate-y-1 shadow-subtle"
                >
                  <img
                    src={product.images[0]}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-4 text-white">
                    <span className="text-[9px] font-bold text-brand-lemon tracking-widest uppercase mb-0.5">
                      {product.department} • {product.category}
                    </span>
                    <h3 className="font-serif text-sm sm:text-base font-bold text-white group-hover:text-brand-pink transition-colors line-clamp-1">
                      {product.title}
                    </h3>
                    <div className="mt-1 flex items-baseline justify-between text-xs">
                      <span className="font-semibold text-neutral-200 tabular-nums">
                        {formattedPrice}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-brand-lemon tracking-wider">
                        Explore →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
