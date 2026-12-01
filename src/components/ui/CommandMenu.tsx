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
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { currentRegion } = useMarketStore();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      setSelectedIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length <= 1) {
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) {
          throw new Error(`Search returned HTTP ${res.status}`);
        }
        const data = await res.json();
        setResults(Array.isArray(data.results) ? data.results : []);
        setSelectedIndex(0);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setSearchError("Unable to reach search service. Please try again.");
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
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
          <Search size={18} className="text-brand-muted mr-3 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ready-to-wear, silk trench, poplin shirts, wool trousers..."
            className="w-full text-sm text-brand-black placeholder:text-neutral-400 focus:outline-none"
            aria-label="Search clothing catalogue"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="text-neutral-400 hover:text-neutral-600 min-h-[44px] min-w-[44px] flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label="Clear search input"
            >
              <X size={18} />
            </button>
          )}
          <button
            onClick={onClose}
            className="ml-2 text-xs font-semibold text-neutral-500 hover:text-black min-h-[44px] px-3 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Close search dialog"
          >
            ESC
          </button>
        </div>

        {/* Postel's Law: Typo Correction Suggestion */}
        {query && CommerceService.getSearchSuggestion(query) && CommerceService.getSearchSuggestion(query) !== query.trim().toLowerCase() && (
          <div className="px-6 py-2 bg-brand-softPink/50 border-b border-brand-border text-xs flex items-center gap-2">
            <span className="text-brand-muted">Did you mean:</span>
            <button
              onClick={() => setQuery(CommerceService.getSearchSuggestion(query)!)}
              className="font-bold text-brand-pink hover:underline focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            >
              "{CommerceService.getSearchSuggestion(query)}"
            </button>
          </div>
        )}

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
          <div className="max-h-96 overflow-y-auto divide-y divide-brand-border" data-lenis-prevent>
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

        {/* Search Loading / Error / Empty States */}
        {isSearching && (
          <div className="p-6 text-center text-xs text-brand-muted">
            Searching catalogue...
          </div>
        )}

        {searchError && !isSearching && (
          <div className="p-6 text-center text-xs text-red-600" role="alert">
            {searchError}
          </div>
        )}

        {/* No Results Fallback */}
        {query && !isSearching && !searchError && results.length === 0 && (
          <div className="p-8 text-center text-xs text-brand-muted">
            <p>No products found matching "{query}".</p>
            <p className="mt-1 text-neutral-400">Try searching by fabric (e.g., silk, wool) or department.</p>
          </div>
        )}
      </div>
    </div>
  );
}
