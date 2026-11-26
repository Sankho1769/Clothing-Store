"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, ArrowRight } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { Product } from "@/lib/commerce/types";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface CommandMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandMenu({ isOpen, onClose }: CommandMenuProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { currentRegion } = useMarketStore();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setResults([]);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (query.trim().length > 1) {
      const searchResults = CommerceService.search(query);
      setResults(searchResults);
      setSelectedIndex(0);
    } else {
      setResults([]);
    }
  }, [query]);

  // Keyboard shortcut listener (Cmd+K / Ctrl+K and Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleArrowNav = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      router.push(`/products/${results[selectedIndex].slug}`);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4 animate-in fade-in duration-150">
      <div
        className="bg-white w-full max-w-2xl shadow-elevated border border-neutral-300 overflow-hidden rounded-none"
        onKeyDown={handleArrowNav}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-brand-border">
          <Search size={18} className="text-brand-muted mr-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ready-to-wear, silk trench, poplin shirts, wool trousers..."
            className="w-full text-sm text-brand-black placeholder:text-neutral-400 focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery("")} className="text-neutral-400 hover:text-neutral-600 hit-slop p-1">
              <X size={16} />
            </button>
          )}
          <button onClick={onClose} className="ml-3 text-xs font-semibold text-neutral-500 hover:text-black">
            ESC
          </button>
        </div>

        {/* Quick Department Shortcuts */}
        {!query && (
          <div className="p-6">
            <p className="text-[11px] font-bold tracking-widest text-brand-muted uppercase mb-3">
              Explore Departments
            </p>
            <div className="grid grid-cols-3 gap-3 mb-6">
              <Link
                href="/women"
                onClick={onClose}
                className="p-3 bg-brand-neutral hover:bg-brand-softPink transition-colors flex items-center justify-between text-xs font-semibold text-brand-black"
              >
                <span>Women's Collection</span>
                <ArrowRight size={14} className="text-brand-pink" />
              </Link>
              <Link
                href="/men"
                onClick={onClose}
                className="p-3 bg-brand-neutral hover:bg-brand-softLemon transition-colors flex items-center justify-between text-xs font-semibold text-brand-black"
              >
                <span>Men's Tailoring</span>
                <ArrowRight size={14} className="text-brand-lemon" />
              </Link>
              <Link
                href="/kids"
                onClick={onClose}
                className="p-3 bg-brand-neutral hover:bg-neutral-200 transition-colors flex items-center justify-between text-xs font-semibold text-brand-black"
              >
                <span>Kids' Atelier</span>
                <ArrowRight size={14} className="text-brand-black" />
              </Link>
            </div>

            <p className="text-[11px] font-bold tracking-widest text-brand-muted uppercase mb-2">
              Curated Capsules
            </p>
            <div className="flex flex-wrap gap-2 text-xs">
              {["Mulberry Silk", "Tailored Blazers", "Spring 2026", "Organic Cotton", "Trench Coats"].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setQuery(tag)}
                  className="px-2.5 py-1 bg-brand-neutral hover:bg-neutral-200 text-brand-black transition-colors"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search Results List */}
        {results.length > 0 && (
          <div className="max-h-96 overflow-y-auto divide-y divide-brand-border">
            {results.map((product, idx) => (
              <Link
                key={product.id}
                href={`/products/${product.slug}`}
                onClick={onClose}
                className={`flex items-center justify-between p-4 transition-colors ${
                  idx === selectedIndex ? "bg-brand-softPink/40" : "hover:bg-brand-neutral"
                }`}
              >
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-14 bg-neutral-100 flex-shrink-0 overflow-hidden">
                    <img src={product.images[0]} alt={product.title} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-brand-black">{product.title}</h4>
                    <p className="text-[11px] text-brand-muted">{product.subtitle}</p>
                    <span className="text-[10px] uppercase tracking-wider text-brand-pink font-semibold">
                      {product.department} / {product.category}
                    </span>
                  </div>
                </div>

                <div className="text-right tabular-nums text-xs font-bold text-brand-black">
                  {CommerceService.formatPrice(product.basePriceUSD, currentRegion)}
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* No Results Fallback */}
        {query && results.length === 0 && (
          <div className="p-8 text-center text-xs text-brand-muted">
            <p>No products found matching "{query}".</p>
            <p className="mt-1 text-neutral-400">Try searching by fabric (e.g., silk, wool) or department.</p>
          </div>
        )}
      </div>
    </div>
  );
}
