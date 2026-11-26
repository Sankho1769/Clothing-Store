import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function CollectionsPage() {
  const collections = [
    {
      title: "Spring / Summer 2026 Atelier",
      subtitle: "Architectural Drapery & Structured Silhouettes",
      description: "Our flagship seasonal capsule featuring belted trench coats, column maxi dresses, and fluid poplin tailoring. Demonstration model.",
      image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=1200&q=80",
      link: "/shop?department=women",
      count: "36 Pieces",
    },
    {
      title: "Permanent Atelier Menswear",
      subtitle: "Precision Tailoring & Relaxed Essentials",
      description: "Timeless unstructured blazers in sample wool-blend twill, selvedge denim, and crisp woven cotton shirts. Demonstration model.",
      image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80",
      link: "/shop?department=men",
      count: "36 Pieces",
    },
    {
      title: "Junior Atelier",
      subtitle: "Everyday Children's Playwear & Outerwear",
      description: "Weather-resistant lightweight jackets, soft cotton rompers, and knitwear designed for everyday play. Demonstration model.",
      image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1200&q=80",
      link: "/shop?department=kids",
      count: "24 Pieces",
    },
  ];

  return (
    <div className="w-full">
      <section className="bg-brand-neutral py-16 text-center border-b border-brand-border px-4">
        <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
          CURATED EDITIONS
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
          Seasonal &amp; Permanent Collections
        </h1>
        <p className="text-xs text-brand-muted max-w-md mx-auto mt-2">
          Discover the cohesive narratives behind every sartorial creation.
        </p>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        {collections.map((col, idx) => (
          <div
            key={col.title}
            className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-center ${
              idx % 2 === 1 ? "lg:flex-row-reverse" : ""
            }`}
          >
            <div className={`lg:col-span-7 aspect-[16/10] bg-neutral-100 overflow-hidden shadow-subtle ${idx % 2 === 1 ? "lg:order-2" : ""}`}>
              <img src={col.image} alt={col.title} className="w-full h-full object-cover" />
            </div>

            <div className={`lg:col-span-5 space-y-4 ${idx % 2 === 1 ? "lg:order-1" : ""}`}>
              <span className="text-[11px] font-bold text-brand-pink tracking-widest uppercase">
                {col.count} • CURATED CAPSULE
              </span>
              <h2 className="font-serif text-3xl font-bold text-brand-black">{col.title}</h2>
              <p className="text-xs font-semibold text-brand-muted">{col.subtitle}</p>
              <p className="text-xs text-neutral-600 leading-relaxed">{col.description}</p>
              
              <div className="pt-2">
                <Link
                  href={col.link}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors"
                >
                  <span>Explore Capsule</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
