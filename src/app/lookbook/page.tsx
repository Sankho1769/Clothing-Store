import React from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";

export default function LookbookPage() {
  const lookbookItems = [
    {
      look: "LOOK 01",
      title: "The Architectural Silk Trench",
      model: "Elena V.",
      location: "Milan, Via Montenapoleone",
      image: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1200&q=80",
      featuredProductSlug: "sculptural-silk-trench-coat",
      quote: "Sculptural raglan sleeves paired with unexpected lemon piping at the collar seams.",
    },
    {
      look: "LOOK 02",
      title: "Minimalist Column Crepe",
      model: "Sora C.",
      location: "Tokyo, Ginza",
      image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=80",
      featuredProductSlug: "column-crepe-maxi-dress",
      quote: "Heavyweight silk crepe de chine draped into a flawless floor-length column.",
    },
    {
      look: "LOOK 03",
      title: "The Unstructured Wool Blazer",
      model: "Marcus K.",
      location: "London, Mayfair",
      image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80",
      featuredProductSlug: "architectural-wool-blazer",
      quote: "Cut from 120s virgin wool with unpadded shoulders and patch pockets.",
    },
  ];

  return (
    <div className="w-full">
      <section className="bg-brand-black text-white py-16 sm:py-24 text-center px-4 border-b border-neutral-800">
        <span className="text-xs font-bold tracking-widest text-brand-lemon uppercase block mb-2">
          EDITORIAL ARCHIVE • SPRING 2026
        </span>
        <h1 className="font-serif text-4xl sm:text-6xl font-extrabold tracking-tight">
          Shoppable Digital Lookbook
        </h1>
        <p className="text-xs text-neutral-400 max-w-lg mx-auto mt-3">
          Explore complete editorial stylings captured on location across Milan, Tokyo, and London.
        </p>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-24">
        {lookbookItems.map((item, idx) => (
          <article key={item.look} className="border-b border-brand-border pb-16">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold tracking-widest text-brand-pink uppercase">
                {item.look}
              </span>
              <span className="text-xs text-brand-muted">
                {item.location} • {item.model}
              </span>
            </div>

            <div className="aspect-[16/10] bg-neutral-100 overflow-hidden shadow-elevated mb-6 relative group">
              <img src={item.image} alt={item.title} className="w-full h-full object-cover" />

              {/* Shoppable Hotspot Overlay */}
              <div className="absolute bottom-6 left-6 bg-white/95 backdrop-blur-sm p-4 shadow-subtle flex items-center gap-4 max-w-sm">
                <div>
                  <h4 className="font-serif text-xs font-bold text-brand-black">{item.title}</h4>
                  <p className="text-[10px] text-brand-muted italic mt-0.5">"{item.quote}"</p>
                </div>
                <Link
                  href={`/products/${item.featuredProductSlug}`}
                  className="p-2.5 bg-brand-black text-white hover:bg-brand-pink transition-colors hit-slop flex-shrink-0"
                  aria-label={`Shop ${item.title}`}
                >
                  <ShoppingBag size={15} />
                </Link>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
