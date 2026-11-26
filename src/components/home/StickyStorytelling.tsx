"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, CheckCircle2 } from "lucide-react";

interface StoryChapter {
  id: string;
  step: string;
  tagline: string;
  title: string;
  subtitle: string;
  description: string;
  specs: string[];
  image: string;
  accent: string;
  ctaText: string;
  ctaHref: string;
}

const CHAPTERS: StoryChapter[] = [
  {
    id: "silk",
    step: "01 / FABRIC ARCHITECTURE",
    tagline: "GRADE 6A MULBERRY SILK",
    title: "Weightless Fluidity Meets Parisian Structure",
    subtitle: "22 Momme Heavyweight Sandwashed Drape",
    description:
      "Unlike lightweight synthetic alternatives, our 22 Momme Mulberry silk is custom-loomed to provide structural integrity that holds crisp architectural lapels while cascading with liquid elegance.",
    specs: [
      "100% Certified Mulberry Silk",
      "Sandwashed matte peachskin finish",
      "Natural thermo-regulating breathability",
      "Double-turned French seams throughout",
    ],
    image: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1200&q=80",
    accent: "text-brand-pink",
    ctaText: "DISCOVER WOMEN'S SILK",
    ctaHref: "/women",
  },
  {
    id: "wool",
    step: "02 / SARTORIAL CRAFT",
    tagline: "SUPER 150S TASMANIAN VIRGIN WOOL",
    title: "Double-Faced Tailoring From Biella, Italy",
    subtitle: "Unstructured Silhouette, Flawless Internal Architecture",
    description:
      "Woven in the historic foothills of Piedmont, our 280g virgin wool undergoes hand-splitting along the edges and invisible hand-stitching, producing an unlined garment with clean interior contours.",
    specs: [
      "Super 150s micro-micron fibers",
      "Hand-finished double-face construction",
      "Signature interior lemon cupro piping",
      "Natural horn button closures",
    ],
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80",
    accent: "text-brand-lemon",
    ctaText: "EXPLORE MEN'S TAILORING",
    ctaHref: "/men",
  },
  {
    id: "junior",
    step: "03 / GENERATIONAL CLOTHING",
    tagline: "GOTS CERTIFIED ORGANIC COTTON",
    title: "Heritage Craftsmanship Scaled for Children",
    subtitle: "Weatherproof Organic Cotton & Pure Linen",
    description:
      "Children deserve the same uncompromised textile integrity as adults. Our Junior Atelier pairs water-repellent organic cotton gabardine with soft organic cotton voiles that endure everyday play.",
    specs: [
      "100% GOTS Certified Organic Cotton",
      "PFC-free weather-resistant finish",
      "Reinforced stress points and bar tacks",
      "Hypoallergenic, unbleached interior seams",
    ],
    image: "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=1200&q=80",
    accent: "text-brand-pink",
    ctaText: "EXPLORE KIDS' ATELIER",
    ctaHref: "/kids",
  },
];

export function StickyStorytelling() {
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);

  return (
    <section className="w-full bg-neutral-900 text-white py-16 sm:py-24 border-y border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="mb-12 text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold tracking-widest text-brand-pink uppercase flex items-center justify-center gap-1.5 mb-2">
            <Sparkles size={13} />
            <span>THE ATELIER MANIFESTO</span>
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl font-bold text-white">
            Anatomy of Uncompromised Tailoring
          </h2>
          <p className="text-xs sm:text-sm text-neutral-400 mt-3 leading-relaxed">
            Every Pink &amp; Lemon garment is born from a rigorous textile dialogue between structural weight and fluid drape.
          </p>
        </div>

        {/* Storytelling Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          
          {/* Pinned / Active Editorial Imagery (Left 6 cols) */}
          <div className="lg:col-span-6 lg:sticky lg:top-28">
            <div className="relative aspect-[3/4] bg-neutral-950 overflow-hidden shadow-elevated border border-neutral-800">
              <img
                src={CHAPTERS[activeChapterIndex].image}
                alt={CHAPTERS[activeChapterIndex].title}
                className="w-full h-full object-cover transition-opacity duration-500 animate-in fade-in"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-6">
                <span className="text-[10px] font-mono tracking-widest text-brand-lemon uppercase mb-1">
                  ATELIER ARCHIVE • {CHAPTERS[activeChapterIndex].step}
                </span>
                <span className="font-serif text-xl font-bold text-white">
                  {CHAPTERS[activeChapterIndex].tagline}
                </span>
              </div>
            </div>

            {/* Quick Chapter Navigation Pills */}
            <div className="flex gap-2 mt-4">
              {CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.id}
                  onClick={() => setActiveChapterIndex(idx)}
                  className={`flex-1 py-2 text-[10px] font-bold tracking-widest uppercase transition-all border ${
                    activeChapterIndex === idx
                      ? "bg-white text-black border-white"
                      : "bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-white"
                  }`}
                >
                  {ch.id}
                </button>
              ))}
            </div>
          </div>

          {/* Sequential Narrative Chapters (Right 6 cols) */}
          <div className="lg:col-span-6 space-y-12">
            {CHAPTERS.map((ch, idx) => {
              const isSelected = activeChapterIndex === idx;

              return (
                <div
                  key={ch.id}
                  onMouseEnter={() => setActiveChapterIndex(idx)}
                  onClick={() => setActiveChapterIndex(idx)}
                  className={`p-6 sm:p-8 border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-neutral-950 border-brand-pink/60 shadow-elevated"
                      : "bg-neutral-950/40 border-neutral-800 opacity-60 hover:opacity-90"
                  }`}
                >
                  <span className="text-xs font-mono font-bold text-brand-lemon tracking-widest block mb-1">
                    {ch.step}
                  </span>
                  <span className={`text-[11px] font-bold tracking-widest uppercase block mb-2 ${ch.accent}`}>
                    {ch.tagline}
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white mb-2">
                    {ch.title}
                  </h3>
                  <p className="text-xs text-neutral-400 font-medium mb-4">
                    {ch.subtitle}
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed font-light mb-6">
                    {ch.description}
                  </p>

                  {/* Bulleted Specifications */}
                  <ul className="space-y-2 mb-6">
                    {ch.specs.map((spec, sIdx) => (
                      <li key={sIdx} className="flex items-center gap-2 text-xs text-neutral-300">
                        <CheckCircle2 size={14} className="text-brand-pink shrink-0" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={ch.ctaHref}
                    className="inline-flex items-center gap-2 text-xs font-bold text-white hover:text-brand-lemon tracking-widest uppercase group"
                  >
                    <span>{ch.ctaText}</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              );
            })}
          </div>

        </div>

      </div>
    </section>
  );
}
