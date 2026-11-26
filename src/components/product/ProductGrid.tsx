"use client";

import React, { useState, useMemo } from "react";
import { Product, Department } from "@/lib/commerce/types";
import { ProductCard } from "./ProductCard";

interface ProductGridProps {
  products: Product[];
  department?: Department;
  title?: string;
  subtitle?: string;
}

export function ProductGrid({ products, department, title, subtitle }: ProductGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("featured");

  // Extract unique categories available in this products set
  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ["all", ...Array.from(set)];
  }, [products]);

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedCategory !== "all") {
      list = list.filter((p) => p.category.toLowerCase() === selectedCategory.toLowerCase());
    }

    switch (sortBy) {
      case "price-asc":
        list.sort((a, b) => a.basePriceUSD - b.basePriceUSD);
        break;
      case "price-desc":
        list.sort((a, b) => b.basePriceUSD - a.basePriceUSD);
        break;
      case "newest":
        list.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
        break;
      case "featured":
      default:
        list.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
        break;
    }

    return list;
  }, [products, selectedCategory, sortBy]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      {/* Editorial Section Header */}
      {title && (
        <div className="mb-8 border-b border-brand-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
              {department ? `${department.toUpperCase()} COLLECTION` : "THE ARCHIVE"}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black tracking-tight text-balance">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-brand-muted mt-1 max-w-xl">{subtitle}</p>}
          </div>

          <div className="text-xs text-brand-muted font-medium">
            Showing <span className="font-bold text-brand-black">{filteredProducts.length}</span> luxury pieces
          </div>
        </div>
      )}

      {/* Filter and Sort Bar */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-brand-border">
        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`text-xs px-3.5 py-1.5 uppercase tracking-wider font-semibold whitespace-nowrap transition-colors rounded-none ${
                selectedCategory === cat
                  ? "bg-brand-black text-white"
                  : "bg-brand-neutral text-brand-muted hover:text-brand-black"
              }`}
            >
              {cat === "all" ? "All Categories" : cat}
            </button>
          ))}
        </div>

        {/* Sort Dropdown */}
        <div className="flex items-center gap-2 self-end sm:self-auto text-xs">
          <label htmlFor="sort-select" className="text-brand-muted font-medium">Sort by:</label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-brand-neutral border border-brand-border px-3 py-1.5 text-xs font-semibold text-brand-black focus:outline-none focus:border-brand-pink cursor-pointer"
          >
            <option value="featured">Featured Curations</option>
            <option value="newest">New Arrivals First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Products Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center text-xs text-brand-muted">
          <p className="text-base font-serif font-bold text-brand-black mb-2">No matching pieces</p>
          <p>Try selecting a different category or clearing filters.</p>
          <button
            onClick={() => setSelectedCategory("all")}
            className="mt-4 px-4 py-2 bg-brand-black text-white text-xs font-bold uppercase tracking-wider hover:bg-brand-pink"
          >
            Reset Filters
          </button>
        </div>
      )}
    </section>
  );
}
