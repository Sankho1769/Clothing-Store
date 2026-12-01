"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Play, Pause, Volume2, VolumeX, ChevronLeft, ChevronRight, ShoppingBag, Eye, Sparkles } from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface VideoLook {
  id: string;
  title: string;
  subtitle: string;
  videoUrl: string | null;
  posterUrl: string;
  productSlug: string;
  productTitle: string;
  productPriceCents: number;
  productImage: string;
  durationLabel: string;
}

// External Mixkit preview URLs return HTTP 403 (application/xml -> ERR_BLOCKED_BY_ORB).
// Keep videoUrl null until first-party/approved CDN MP4 assets are configured, rendering
// high-resolution editorial poster lookbooks with graceful motion fallback and zero ORB errors.
const VIDEO_LOOKS: VideoLook[] = [
  {
    id: "look-1",
    title: "Atelier Trench in Motion",
    subtitle: "Spring / Summer 2026",
    videoUrl: process.env.NEXT_PUBLIC_WATCH_LOOK_1_VIDEO || null,
    posterUrl: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80",
    productSlug: "sculptural-silk-trench-coat",
    productTitle: "Belted Trench Coat",
    productPriceCents: 68000,
    productImage: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=300&q=80",
    durationLabel: "0:12",
  },
  {
    id: "look-2",
    title: "Relaxed Sartorial Architecture",
    subtitle: "Tailoring Capsule",
    videoUrl: process.env.NEXT_PUBLIC_WATCH_LOOK_2_VIDEO || null,
    posterUrl: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80",
    productSlug: "architectural-wool-blazer",
    productTitle: "Relaxed Wool-Style Blazer",
    productPriceCents: 52000,
    productImage: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=300&q=80",
    durationLabel: "0:15",
  },
  {
    id: "look-3",
    title: "Fluid Drapery & Motion",
    subtitle: "Evening Atelier",
    videoUrl: process.env.NEXT_PUBLIC_WATCH_LOOK_3_VIDEO || null,
    posterUrl: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80",
    productSlug: "column-crepe-maxi-dress",
    productTitle: "Column Crepe Maxi Dress",
    productPriceCents: 44000,
    productImage: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=300&q=80",
    durationLabel: "0:10",
  },
  {
    id: "look-4",
    title: "Junior Gabardine Lightweight Jacket",
    subtitle: "Kids' Atelier",
    videoUrl: process.env.NEXT_PUBLIC_WATCH_LOOK_4_VIDEO || null,
    posterUrl: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=80",
    productSlug: "junior-organic-trench-mini",
    productTitle: "Kids' Lightweight Jacket",
    productPriceCents: 21000,
    productImage: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=300&q=80",
    durationLabel: "0:09",
  },
  {
    id: "look-5",
    title: "Double-Breasted Heritage Outerwear",
    subtitle: "Outerwear Capsule",
    videoUrl: process.env.NEXT_PUBLIC_WATCH_LOOK_5_VIDEO || null,
    posterUrl: "https://images.unsplash.com/photo-1578932750294-f5075e85f44a?auto=format&fit=crop&w=800&q=80",
    productSlug: "women-outerwear-01",
    productTitle: "Double-Breasted Wool-Style Coat",
    productPriceCents: 62000,
    productImage: "https://images.unsplash.com/photo-1578932750294-f5075e85f44a?auto=format&fit=crop&w=300&q=80",
    durationLabel: "0:14",
  },
];

interface WatchAndShopProps {
  onQuickView?: (product: Product) => void;
}

export function WatchAndShop({ onQuickView }: WatchAndShopProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});
  const { currentRegion } = useMarketStore();
  const videoRefs = useRef<{ [key: string]: HTMLVideoElement | null }>({});

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === "left" ? -340 : 340;
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  const togglePlay = (id: string) => {
    if (playingId === id) {
      videoRefs.current[id]?.pause();
      setPlayingId(null);
      return;
    }

    if (playingId && videoRefs.current[playingId]) {
      videoRefs.current[playingId]?.pause();
    }

    const video = videoRefs.current[id];
    if (video && !failedVideos[id]) {
      video.play().catch(() => {
        // Fallback gracefully to animated poster preview if playback is blocked or unavailable
      });
    }
    setPlayingId(id);
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted((prev) => !prev);
    Object.values(videoRefs.current).forEach((video) => {
      if (video) video.muted = !isMuted;
    });
  };

  // Pause videos when scrolled off screen
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting && playingId) {
            const video = videoRefs.current[playingId];
            if (video) {
              video.pause();
              setPlayingId(null);
            }
          }
        });
      },
      { threshold: 0.2 }
    );

    if (scrollContainerRef.current) {
      observer.observe(scrollContainerRef.current);
    }

    return () => observer.disconnect();
  }, [playingId]);

  return (
    <section
      id="watch-and-shop"
      aria-label="Watch & Shop Video Collection"
      className="w-full py-16 sm:py-24 bg-white border-b border-brand-border"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-12 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase">
                COMMERCIAL VIDEO SHOWCASE
              </span>
              <span className="text-[10px] bg-brand-softLemon text-brand-black px-2 py-0.5 border border-brand-lemon font-medium uppercase tracking-wider">
                Watch &amp; Shop
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-extrabold text-brand-black tracking-tight">
              Curated Runway &amp; Motion Lookbook
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-1 max-w-xl">
              Experience silhouettes and movement in real time. Tap any look to play video highlights and shop featured garments directly.
            </p>
          </div>

          {/* Navigation Controls with 44px Hit Targets */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => scroll("left")}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 bg-white hover:bg-neutral-100 border border-brand-border text-brand-black transition-colors shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label="Previous video look"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => scroll("right")}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 bg-white hover:bg-neutral-100 border border-brand-border text-brand-black transition-colors shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label="Next video look"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Horizontal Video Carousel */}
        <div
          ref={scrollContainerRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar scroll-smooth pb-4"
          tabIndex={0}
          aria-label="Shoppable video carousel"
        >
          {VIDEO_LOOKS.map((look) => {
            const isCurrentPlaying = playingId === look.id;

            return (
              <div
                key={look.id}
                className="group relative flex-none w-[260px] sm:w-[300px] aspect-[9/16] bg-neutral-900 overflow-hidden shadow-subtle border border-brand-border transition-transform hover:-translate-y-1 duration-300"
              >
                {/* Graceful Poster-Image Backdrop + Conditional Video Layer */}
                {!failedPosters[look.id] ? (
                  <img
                    src={look.posterUrl}
                    alt={look.title}
                    loading="lazy"
                    decoding="async"
                    onError={() =>
                      setFailedPosters((prev) => ({ ...prev, [look.id]: true }))
                    }
                    className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out ${
                      isCurrentPlaying ? "scale-105" : "scale-100"
                    }`}
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 via-neutral-900 to-black" />
                )}

                {look.videoUrl && !failedVideos[look.id] && (
                  <video
                    ref={(el) => {
                      videoRefs.current[look.id] = el;
                    }}
                    src={look.videoUrl}
                    poster={look.posterUrl}
                    preload="metadata"
                    loop
                    playsInline
                    muted={isMuted}
                    onError={() =>
                      setFailedVideos((prev) => ({ ...prev, [look.id]: true }))
                    }
                    className="relative z-[1] w-full h-full object-cover"
                  />
                )}

                {/* Dark Gradient Overlay for Readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30 pointer-events-none" />

                {/* Top Controls: Duration & Mute */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between z-10">
                  <span className="text-[10px] font-mono font-bold bg-black/60 backdrop-blur-sm text-white px-2 py-0.5 rounded-none border border-white/20">
                    {look.durationLabel}
                  </span>

                  <button
                    onClick={toggleMute}
                    className="p-1.5 bg-black/60 hover:bg-black/90 backdrop-blur-sm text-white transition-colors border border-white/20"
                    aria-label={isMuted ? "Unmute video sound" : "Mute video sound"}
                  >
                    {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                </div>

                {/* Center Play / Pause Click Target */}
                <button
                  onClick={() => togglePlay(look.id)}
                  className="absolute inset-0 flex items-center justify-center z-10 text-white focus:outline-none"
                  aria-label={isCurrentPlaying ? `Pause ${look.title}` : `Play ${look.title}`}
                >
                  <div
                    className={`w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/40 transition-all ${
                      isCurrentPlaying ? "opacity-0 group-hover:opacity-100 scale-90" : "opacity-90 group-hover:scale-110"
                    }`}
                  >
                    {isCurrentPlaying ? (
                      <Pause size={20} className="fill-white" />
                    ) : (
                      <Play size={20} className="fill-white ml-0.5" />
                    )}
                  </div>
                </button>

                {/* Mid-Card Look Title Overlay */}
                <div className="absolute bottom-24 inset-x-3 z-10 pointer-events-none">
                  <span className="text-[10px] font-bold text-white bg-black/60 px-2 py-0.5 uppercase tracking-wider inline-block backdrop-blur-sm border border-white/20">
                    {look.title}
                  </span>
                </div>

                {/* Bottom Anchored Shoppable Garment Card */}
                <div className="absolute bottom-3 inset-x-3 z-20 bg-white/95 backdrop-blur-md border border-brand-border p-2.5 shadow-elevated">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={look.productImage}
                      alt={look.productTitle}
                      className="w-11 h-14 object-cover shrink-0 border border-brand-border bg-neutral-100"
                    />

                    <div className="flex-1 min-w-0">
                      <span className="text-[9px] font-bold tracking-widest text-brand-pink uppercase block truncate">
                        {look.subtitle}
                      </span>
                      <h4 className="text-xs font-bold text-brand-black truncate">
                        {look.productTitle}
                      </h4>
                      <span className="text-xs font-extrabold text-brand-black tabular-nums block mt-0.5">
                        {CommerceService.formatPrice(look.productPriceCents, currentRegion)}
                      </span>
                    </div>

                    <Link
                      href={`/products/${look.productSlug}`}
                      className="min-h-[44px] px-3.5 py-2 bg-brand-black hover:bg-brand-pink text-white text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 flex items-center justify-center gap-1 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                      aria-label={`Shop ${look.productTitle}`}
                    >
                      <ShoppingBag size={11} />
                      <span>SHOP</span>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Development Disclosure Notice */}
        <div className="mt-6 flex items-center justify-between text-[11px] text-brand-muted border-t border-brand-border pt-4">
          <span className="flex items-center gap-1.5 font-medium">
            <Sparkles size={12} className="text-brand-pink" />
            <span>Interactive Fashion Video Showcase • Commercial Development Preview</span>
          </span>
          <Link
            href="/shop"
            className="font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest transition-colors"
          >
            Explore Complete Catalogue →
          </Link>
        </div>
      </div>
    </section>
  );
}
