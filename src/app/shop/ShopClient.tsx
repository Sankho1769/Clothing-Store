"use client";

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Filter,
  X,
  SlidersHorizontal,
  ChevronDown,
  Search,
  LayoutGrid,
  Grid3X3,
  RotateCcw,
  Sparkles,
  ShoppingBag,
} from "lucide-react";
import { Product } from "@/lib/commerce/types";
import { ProductCard } from "@/components/product/ProductCard";
import { QuickViewModal } from "@/components/product/QuickViewModal";

interface ShopClientProps {
  initialProducts: Product[];
}

export function ShopClient({ initialProducts }: ShopClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Active Filter States initialized from URL params
  const [selectedDepartment, setSelectedDepartment] = useState<string>(
    searchParams.get("department") || "all"
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get("category") || "all"
  );
  const [selectedSort, setSelectedSort] = useState<string>(
    searchParams.get("sort") || "featured"
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    searchParams.get("size") || "all"
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    searchParams.get("color") || "all"
  );
  const [selectedPriceRange, setSelectedPriceRange] = useState<string>(
    searchParams.get("price") || "all"
  );
  const [searchQuery, setSearchQuery] = useState<string>(
    searchParams.get("q") || ""
  );
  const [quickPill, setQuickPill] = useState<"all" | "new" | "bestseller" | "featured">("all");
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);

  // UI States
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [gridDensity, setGridDensity] = useState<"standard" | "compact">("standard");
  const [visibleCount, setVisibleCount] = useState(16);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);

  // Sync state back to URL query parameters
  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedDepartment !== "all") params.set("department", selectedDepartment);
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    if (selectedSort !== "featured") params.set("sort", selectedSort);
    if (selectedSize !== "all") params.set("size", selectedSize);
    if (selectedColor !== "all") params.set("color", selectedColor);
    if (selectedPriceRange !== "all") params.set("price", selectedPriceRange);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());

    const queryString = params.toString();
    const newPath = queryString ? `${pathname}?${queryString}` : pathname;
    window.history.replaceState(null, "", newPath);
  }, [selectedDepartment, selectedCategory, selectedSort, selectedSize, selectedColor, selectedPriceRange, searchQuery, pathname]);

  // Load recently viewed products from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("zequee_recently_viewed");
      if (stored) {
        const ids: string[] = JSON.parse(stored);
        const matches = ids
          .map((id) => initialProducts.find((p) => p.id === id))
          .filter(Boolean) as Product[];
        setRecentlyViewed(matches.slice(0, 4));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [initialProducts]);

  // Filter Extraction from dataset
  const categories = useMemo(() => {
    const filtered = selectedDepartment === "all"
      ? initialProducts
      : initialProducts.filter((p) => p.department === selectedDepartment);
    return Array.from(new Set(filtered.map((p) => p.category))).sort();
  }, [initialProducts, selectedDepartment]);

  const sizes = useMemo(() => {
    const set = new Set<string>();
    initialProducts.forEach((p) => p.sizes.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [initialProducts]);

  const colors = useMemo(() => {
    const map = new Map<string, string>();
    initialProducts.forEach((p) => {
      p.colors.forEach((c) => map.set(c.name, c.hex));
    });
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [initialProducts]);

  // Filtered & Sorted Product Set
  const filteredProducts = useMemo(() => {
    let result = [...initialProducts];

    // 1. Department
    if (selectedDepartment !== "all") {
      result = result.filter((p) => p.department === selectedDepartment);
    }

    // 2. Category
    if (selectedCategory !== "all") {
      result = result.filter((p) => p.category === selectedCategory);
    }

    // 3. Quick Pills
    if (quickPill === "new") result = result.filter((p) => p.isNewArrival);
    if (quickPill === "bestseller") result = result.filter((p) => p.isBestseller);
    if (quickPill === "featured") result = result.filter((p) => p.isFeatured);

    // 4. Size
    if (selectedSize !== "all") {
      result = result.filter((p) => p.sizes.includes(selectedSize));
    }

    // 5. Colour
    if (selectedColor !== "all") {
      result = result.filter((p) => p.colors.some((c) => c.name.toLowerCase() === selectedColor.toLowerCase()));
    }

    // 6. Price Range
    if (selectedPriceRange === "under-200") {
      result = result.filter((p) => p.basePriceUSD < 20000);
    } else if (selectedPriceRange === "200-400") {
      result = result.filter((p) => p.basePriceUSD >= 20000 && p.basePriceUSD <= 40000);
    } else if (selectedPriceRange === "400-600") {
      result = result.filter((p) => p.basePriceUSD > 40000 && p.basePriceUSD <= 60000);
    } else if (selectedPriceRange === "over-600") {
      result = result.filter((p) => p.basePriceUSD > 60000);
    }

    // 7. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q)
      );
    }

    // 8. Sorting
    if (selectedSort === "price-asc") {
      result.sort((a, b) => a.basePriceUSD - b.basePriceUSD);
    } else if (selectedSort === "price-desc") {
      result.sort((a, b) => b.basePriceUSD - a.basePriceUSD);
    } else if (selectedSort === "newest") {
      result.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
    } else if (selectedSort === "name") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    }

    return result;
  }, [
    initialProducts,
    selectedDepartment,
    selectedCategory,
    quickPill,
    selectedSize,
    selectedColor,
    selectedPriceRange,
    searchQuery,
    selectedSort,
  ]);

  const activeFiltersCount =
    (selectedDepartment !== "all" ? 1 : 0) +
    (selectedCategory !== "all" ? 1 : 0) +
    (selectedSize !== "all" ? 1 : 0) +
    (selectedColor !== "all" ? 1 : 0) +
    (selectedPriceRange !== "all" ? 1 : 0) +
    (quickPill !== "all" ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const resetAllFilters = () => {
    setSelectedDepartment("all");
    setSelectedCategory("all");
    setSelectedSize("all");
    setSelectedColor("all");
    setSelectedPriceRange("all");
    setSearchQuery("");
    setQuickPill("all");
    setSelectedSort("featured");
    setVisibleCount(16);
  };

  const paginatedProducts = filteredProducts.slice(0, visibleCount);

  return (
    <div className="w-full bg-white min-h-screen">
      {/* 1. SHOP HEADER & ANNOUNCEMENT */}
      <section className="bg-[#FAFAFA] border-b border-brand-border py-10 sm:py-14 text-center px-4">
        <div className="max-w-4xl mx-auto">
          <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
            THE COMPLETE COLLECTION
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
            The Clothing Store
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted max-w-xl mx-auto mt-2 leading-relaxed">
            Explore Women, Men, and Kids clothing with real-time filtering, instant size selection, and direct shopping bag additions.
          </p>

          {/* Department Quick Tabs with 44px Interaction Targets */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
            {[
              { id: "all", label: `Shop All (${initialProducts.length})` },
              { id: "women", label: `Women (${initialProducts.filter((p) => p.department === "women").length})` },
              { id: "men", label: `Men (${initialProducts.filter((p) => p.department === "men").length})` },
              { id: "kids", label: `Kids (${initialProducts.filter((p) => p.department === "kids").length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setSelectedDepartment(tab.id);
                  setSelectedCategory("all");
                  setVisibleCount(16);
                }}
                className={`min-h-[44px] px-4 py-2.5 text-xs font-bold tracking-wider uppercase transition-all border flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                  selectedDepartment === tab.id
                    ? "bg-brand-black text-white border-brand-black shadow-subtle"
                    : "bg-white text-brand-black border-brand-border hover:border-brand-pink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. SHOPPING TOOLBAR & FILTER BAR */}
      <div className="sticky top-16 sm:top-20 z-30 bg-white/95 backdrop-blur-md border-b border-brand-border py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          
          {/* Left: Filter Toggle & Active Count */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsFilterDrawerOpen(true)}
              className="min-h-[44px] flex items-center gap-2 px-4 py-2 bg-white hover:bg-neutral-50 text-brand-black border border-brand-border text-xs font-bold tracking-wider uppercase transition-colors shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label="Filters"
            >
              <SlidersHorizontal size={14} />
              <span>FILTERS</span>
              {activeFiltersCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-brand-pink text-white text-[10px] flex items-center justify-center font-bold">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {/* Quick Pills */}
            <div className="hidden md:flex items-center gap-1.5 text-xs">
              {[
                { id: "all", label: "All Pieces" },
                { id: "new", label: "New Arrivals" },
                { id: "bestseller", label: "Bestsellers" },
                { id: "featured", label: "Featured" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setQuickPill(pill.id as any)}
                  className={`min-h-[44px] px-3.5 py-2 text-[11px] font-bold tracking-wider uppercase rounded-none border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                    quickPill === pill.id
                      ? "bg-brand-lemon text-brand-black border-brand-lemon"
                      : "bg-white text-brand-muted border-transparent hover:border-brand-border"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Search, Sort Dropdown & Grid Density */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Search Input */}
            <div className="relative flex-1 sm:w-60">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
              <input
                type="text"
                placeholder="Search pieces..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-h-[44px] text-xs pl-9 pr-8 py-2 bg-neutral-50 border border-brand-border rounded-none focus:outline-none focus:border-brand-pink transition-colors placeholder:text-neutral-400"
                aria-label="Filter catalogue by title, category, or fabric"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black min-h-[32px] min-w-[32px] flex items-center justify-center"
                  aria-label="Clear search query"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Sorting Dropdown with 44px Hit Target */}
            <div className="relative">
              <select
                value={selectedSort}
                onChange={(e) => setSelectedSort(e.target.value)}
                className="min-h-[44px] appearance-none bg-white text-xs font-bold text-brand-black py-2 pl-3 pr-8 border border-brand-border rounded-none focus:outline-none focus:ring-2 focus:ring-brand-pink tracking-wider uppercase cursor-pointer"
                aria-label="Sort products"
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
              <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-brand-muted" />
            </div>

            {/* Grid Density Toggle (Desktop) */}
            <div className="hidden lg:flex items-center border border-brand-border">
              <button
                onClick={() => setGridDensity("standard")}
                aria-label="Standard 4-column product grid"
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                  gridDensity === "standard" ? "bg-brand-black text-white" : "bg-white text-brand-muted hover:text-black"
                }`}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                onClick={() => setGridDensity("compact")}
                aria-label="Compact 2-column editorial grid"
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                  gridDensity === "compact" ? "bg-brand-black text-white" : "bg-white text-brand-muted hover:text-black"
                }`}
              >
                <Grid3X3 size={15} />
              </button>
            </div>
          </div>

        </div>

        {/* Active Filter Chips */}
        {activeFiltersCount > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider">
              Active Filters:
            </span>

            {selectedDepartment !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 text-[11px] font-bold text-brand-black border border-brand-border">
                <span>Dept: {selectedDepartment}</span>
                <button onClick={() => setSelectedDepartment("all")}>
                  <X size={12} className="hover:text-brand-pink" />
                </button>
              </span>
            )}

            {selectedCategory !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 text-[11px] font-bold text-brand-black border border-brand-border">
                <span>Category: {selectedCategory}</span>
                <button onClick={() => setSelectedCategory("all")}>
                  <X size={12} className="hover:text-brand-pink" />
                </button>
              </span>
            )}

            {selectedSize !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 text-[11px] font-bold text-brand-black border border-brand-border">
                <span>Size: {selectedSize}</span>
                <button onClick={() => setSelectedSize("all")}>
                  <X size={12} className="hover:text-brand-pink" />
                </button>
              </span>
            )}

            {selectedColor !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 text-[11px] font-bold text-brand-black border border-brand-border">
                <span>Colour: {selectedColor}</span>
                <button onClick={() => setSelectedColor("all")}>
                  <X size={12} className="hover:text-brand-pink" />
                </button>
              </span>
            )}

            {selectedPriceRange !== "all" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 text-[11px] font-bold text-brand-black border border-brand-border">
                <span>Price: {selectedPriceRange}</span>
                <button onClick={() => setSelectedPriceRange("all")}>
                  <X size={12} className="hover:text-brand-pink" />
                </button>
              </span>
            )}

            {searchQuery && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 text-[11px] font-bold text-brand-black border border-brand-border">
                <span>Query: &quot;{searchQuery}&quot;</span>
                <button onClick={() => setSearchQuery("")}>
                  <X size={12} className="hover:text-brand-pink" />
                </button>
              </span>
            )}

            <button
              onClick={resetAllFilters}
              className="text-[11px] font-bold text-brand-pink hover:underline uppercase tracking-wider ml-2"
            >
              Clear All ({activeFiltersCount})
            </button>
          </div>
        )}
      </div>

      {/* 3. MAIN PRODUCT GRID AREA & SIDEBAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="flex items-baseline justify-between mb-6 pb-2 border-b border-brand-border text-xs">
          <span className="font-semibold text-brand-black">
            Showing <strong className="tabular-nums">{Math.min(visibleCount, filteredProducts.length)}</strong> of{" "}
            <strong className="tabular-nums">{filteredProducts.length}</strong> pieces
          </span>
          {visibleCount < filteredProducts.length && (
            <span className="text-brand-muted">
              {filteredProducts.length - visibleCount} more available to load
            </span>
          )}
        </div>

        {/* Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center max-w-md mx-auto space-y-4">
            <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center mx-auto text-brand-muted">
              <ShoppingBag size={22} />
            </div>
            <h3 className="font-serif text-2xl font-bold text-brand-black">
              No Pieces Match Your Selection
            </h3>
            <p className="text-xs text-brand-muted">
              Try adjusting your filters, clearing search terms, or exploring all collections.
            </p>
            <button
              onClick={resetAllFilters}
              className="px-6 py-3 bg-brand-black text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-pink transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <>
            {/* Dynamic Grid */}
            <div
              className={`grid gap-x-6 gap-y-10 ${
                gridDensity === "compact"
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2"
                  : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
              }`}
            >
              {paginatedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={(p) => setQuickViewProduct(p)}
                />
              ))}
            </div>

            {/* Load More Action */}
            {visibleCount < filteredProducts.length && (
              <div className="text-center pt-14 pb-6">
                <button
                  onClick={() => setVisibleCount((prev) => prev + 16)}
                  className="px-8 py-4 bg-brand-black hover:bg-brand-pink text-white text-xs font-bold uppercase tracking-widest transition-colors shadow-subtle inline-flex items-center gap-2"
                >
                  <span>LOAD MORE PIECES</span>
                  <span className="text-[10px] opacity-80 tabular-nums">
                    ({filteredProducts.length - visibleCount} REMAINING)
                  </span>
                </button>
              </div>
            )}
          </>
        )}

        {/* 4. RECENTLY VIEWED PRODUCTS STRIP */}
        {recentlyViewed.length > 0 && (
          <section className="mt-20 pt-12 border-t border-brand-border">
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
              CONTINUE SHOPPING
            </span>
            <h2 className="font-serif text-2xl font-bold text-brand-black mb-6">
              Recently Viewed Pieces
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {recentlyViewed.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={(p) => setQuickViewProduct(p)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* 5. SLIDE-OVER FILTER DRAWER */}
      {isFilterDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter catalogue pieces"
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsFilterDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white h-full flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header with 44px Close Target */}
            <div className="p-6 border-b border-brand-border flex items-center justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-brand-black">Filter Catalogue</h3>
                <span className="text-xs text-brand-muted">
                  {filteredProducts.length} pieces match criteria
                </span>
              </div>
              <button
                onClick={() => setIsFilterDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-brand-muted hover:text-black focus-visible:ring-2 focus-visible:ring-brand-pink outline-none relative z-30 pointer-events-auto"
                aria-label="Close filters"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Filter Options */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Department */}
              <div>
                <span className="font-bold text-brand-black uppercase tracking-wider block mb-3">
                  Department
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "all", label: "All Departments" },
                    { id: "women", label: "Women" },
                    { id: "men", label: "Men" },
                    { id: "kids", label: "Kids" },
                  ].map((dept) => (
                    <button
                      key={dept.id}
                      onClick={() => setSelectedDepartment(dept.id)}
                      className={`min-h-[44px] p-2.5 text-center font-bold border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                        selectedDepartment === dept.id
                          ? "bg-brand-black text-white border-brand-black"
                          : "bg-white text-brand-black border-brand-border hover:border-black"
                      }`}
                    >
                      {dept.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category */}
              <div>
                <span className="font-bold text-brand-black uppercase tracking-wider block mb-3">
                  Garment Category
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setSelectedCategory("all")}
                    className={`min-h-[44px] px-3.5 py-2 font-semibold uppercase border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                      selectedCategory === "all"
                        ? "bg-brand-black text-white border-brand-black"
                        : "bg-white text-brand-black border-brand-border hover:border-black"
                    }`}
                  >
                    All Categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[44px] px-3.5 py-2 font-semibold uppercase border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                        selectedCategory === cat
                          ? "bg-brand-black text-white border-brand-black"
                          : "bg-white text-brand-black border-brand-border hover:border-black"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Size */}
              <div>
                <span className="font-bold text-brand-black uppercase tracking-wider block mb-3">
                  Size
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setSelectedSize("all")}
                    className={`min-h-[44px] min-w-[44px] px-3 py-2 font-semibold border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                      selectedSize === "all"
                        ? "bg-brand-black text-white border-brand-black"
                        : "bg-white text-brand-black border-brand-border"
                    }`}
                  >
                    Any
                  </button>
                  {sizes.map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setSelectedSize(sz)}
                      className={`min-h-[44px] min-w-[44px] px-3 py-2 font-semibold border transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                        selectedSize === sz
                          ? "bg-brand-black text-white border-brand-black"
                          : "bg-white text-brand-black border-brand-border hover:border-black"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colour */}
              <div>
                <span className="font-bold text-brand-black uppercase tracking-wider block mb-3">
                  Colour
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedColor("all")}
                    className={`min-h-[44px] px-3.5 py-2 font-semibold border flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                      selectedColor === "all"
                        ? "bg-brand-black text-white border-brand-black"
                        : "bg-white text-brand-black border-brand-border"
                    }`}
                  >
                    All
                  </button>
                  {colors.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => setSelectedColor(c.name)}
                      className={`min-h-[44px] flex items-center gap-2 px-3 py-2 border transition-all focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                        selectedColor === c.name
                          ? "border-brand-pink ring-1 ring-brand-pink bg-brand-softPink/20"
                          : "border-brand-border hover:border-black"
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full border border-black/20" style={{ backgroundColor: c.hex }} />
                      <span className="text-[11px] font-medium">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div>
                <span className="font-bold text-brand-black uppercase tracking-wider block mb-3">
                  Price Range
                </span>
                <div className="space-y-1">
                  {[
                    { id: "all", label: "All Prices" },
                    { id: "under-200", label: "Under $200" },
                    { id: "200-400", label: "$200 — $400" },
                    { id: "400-600", label: "$400 — $600" },
                    { id: "over-600", label: "Over $600" },
                  ].map((pr) => (
                    <label key={pr.id} className="min-h-[44px] flex items-center gap-2.5 px-2 cursor-pointer hover:bg-neutral-50">
                      <input
                        type="radio"
                        name="price-range"
                        checked={selectedPriceRange === pr.id}
                        onChange={() => setSelectedPriceRange(pr.id)}
                        className="accent-brand-pink w-4 h-4"
                      />
                      <span className="font-medium text-brand-black text-xs">{pr.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-6 border-t border-brand-border bg-neutral-50 flex gap-3">
              <button
                onClick={resetAllFilters}
                className="flex-1 min-h-[48px] py-3.5 bg-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-wider hover:bg-neutral-100 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              >
                Reset All
              </button>
              <button
                onClick={() => setIsFilterDrawerOpen(false)}
                className="flex-1 min-h-[48px] py-3.5 bg-brand-black text-white text-xs font-bold uppercase tracking-wider hover:bg-brand-pink transition-colors shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              >
                Apply ({filteredProducts.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. QUICK VIEW MODAL */}
      <QuickViewModal
        product={quickViewProduct}
        isOpen={Boolean(quickViewProduct)}
        onClose={() => setQuickViewProduct(null)}
      />
    </div>
  );
}
