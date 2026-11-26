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
    id: "outerwear",
    step: "01 / SILHOUETTE & DRAPE",
    tagline: "STRUCTURED TAILORING",
    title: "Sculptural Draping Meets Everyday Ease",
    subtitle: "High-Density Woven Twill with Signature Seam Detailing",
    description:
      "Engineered with structured raglan sleeves, storm flap detail, and signature lemon seam piping. Designed to hold geometric form while moving naturally.",
    specs: [
      "Structured raglan sleeve architecture",
      "Signature Lemon Yellow contrast interior seam bindings",
      "High-density weave resistant to creasing",
      "Demonstration model and sample finishing",
    ],
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=1200&q=80",
    accent: "text-brand-pink",
    ctaText: "SHOP WOMEN'S TAILORING",
    ctaHref: "/shop?department=women",
  },
  {
    id: "menswear",
    step: "02 / SARTORIAL BALANCE",
    tagline: "UNSTRUCTURED MENSWEAR",
    title: "Relaxed Proportions and Clean Contours",
    subtitle: "Modern Suiting Essentials Built for Daily Wear",
    description:
      "Cut with an unlined relaxed silhouette from sample suiting twill. Features clean notch lapels, patch pockets, and subtle contrast interior breast pocket stitching.",
    specs: [
      "Unlined relaxed body construction",
      "Functional patch pocket architecture",
      "Durable button closures and reinforced stress points",
      "Demonstration model and sample finishing",
    ],
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80",
    accent: "text-brand-black",
    ctaText: "SHOP MEN'S TAILORING",
    ctaHref: "/shop?department=men",
  },
  {
    id: "junior",
    step: "03 / JUNIOR ATELIER",
    tagline: "EVERYDAY PLAYWEAR & OUTERWEAR",
    title: "Thoughtful Proportions Scaled for Children",
    subtitle: "Durable Sample Gabardine & Soft Woven Layers",
    description:
      "A scaled-down expression of our flagship outerwear. Crafted from lightweight sample cotton gabardine with soft jersey lining and detachable hood.",
    specs: [
      "Comfortable lightweight gabardine shell",
      "Tagless interior comfort for sensitive skin",
      "Double-stitched seams and bar-tack reinforcements",
      "Demonstration model and sample finishing",
    ],
    image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1200&q=80",
    accent: "text-brand-pink",
    ctaText: "SHOP KIDS' ATELIER",
    ctaHref: "/shop?department=kids",
  },
];

export function StickyStorytelling() {
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);

  return (
    <section className="w-full bg-[#FAFAFA] text-brand-black py-16 sm:py-24 border-y border-brand-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="mb-12 text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold tracking-widest text-brand-pink uppercase flex items-center justify-center gap-1.5 mb-2">
            <Sparkles size={13} />
            <span>THE ATELIER PERSPECTIVE</span>
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl font-bold text-brand-black">
            Anatomy of Contemporary Tailoring
          </h2>
          <p className="text-xs sm:text-sm text-brand-muted mt-3 leading-relaxed">
            Every Pink &amp; Lemon garment balances structural silhouette, intentional proportions, and honest material design.
          </p>
        </div>

        {/* Storytelling Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          
          {/* Pinned / Active Editorial Imagery (Left 6 cols) */}
          <div className="lg:col-span-6 lg:sticky lg:top-28">
            <div className="relative aspect-[3/4] bg-white overflow-hidden shadow-subtle border border-brand-border">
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
                      ? "bg-brand-black text-white border-brand-black shadow-subtle"
                      : "bg-white text-brand-muted border-brand-border hover:border-brand-pink hover:text-brand-black"
                  }`}
                >
                  {ch.id}
                </button>
              ))}
            </div>
          </div>

          {/* Sequential Narrative Chapters (Right 6 cols) */}
          <div className="lg:col-span-6 space-y-8">
            {CHAPTERS.map((ch, idx) => {
              const isSelected = activeChapterIndex === idx;

              return (
                <div
                  key={ch.id}
                  onMouseEnter={() => setActiveChapterIndex(idx)}
                  onClick={() => setActiveChapterIndex(idx)}
                  className={`p-6 sm:p-8 border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-white border-brand-pink shadow-subtle"
                      : "bg-white/60 border-brand-border opacity-70 hover:opacity-100"
                  }`}
                >
                  <span className="text-xs font-mono font-bold text-brand-black tracking-widest block mb-1">
                    {ch.step}
                  </span>
                  <span className={`text-[11px] font-bold tracking-widest uppercase block mb-2 ${ch.accent}`}>
                    {ch.tagline}
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-black mb-2">
                    {ch.title}
                  </h3>
                  <p className="text-xs text-brand-muted font-medium mb-3">
                    {ch.subtitle}
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed font-normal mb-6">
                    {ch.description}
                  </p>

                  {/* Bulleted Specifications */}
                  <ul className="space-y-2 mb-6">
                    {ch.specs.map((spec, sIdx) => (
                      <li key={sIdx} className="flex items-center gap-2 text-xs text-brand-black font-medium">
                        <CheckCircle2 size={14} className="text-brand-pink shrink-0" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={ch.ctaHref}
                    className="inline-flex items-center gap-2 text-xs font-bold text-brand-black hover:text-brand-pink tracking-widest uppercase group"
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
