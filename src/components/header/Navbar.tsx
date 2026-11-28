"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Heart,
  ShoppingBag,
  Menu,
  X,
  User,
  ChevronDown,
  Sparkles,
  ArrowRight,
  Compass,
  Film,
  BookOpen,
  Layers,
  Globe,
} from "lucide-react";
import { useCartStore } from "@/lib/store/useCartStore";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface NavbarProps {
  onOpenSearch: () => void;
}

export function Navbar({ onOpenSearch }: NavbarProps) {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const exploreTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const exploreDropdownRef = useRef<HTMLDivElement>(null);

  const totalItems = useCartStore((s) => s.getTotalItemsCount());
  const toggleBag = useCartStore((s) => s.toggleBag);
  const wishlistCount = useWishlistStore((s) => s.getCount());
  const { currentRegion, openModal } = useMarketStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 15;
      setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev));
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setExploreOpen(false);
  }, [pathname]);

  // Handle outside click & Escape key for Explore dropdown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExploreOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        exploreDropdownRef.current &&
        !exploreDropdownRef.current.contains(e.target as Node)
      ) {
        setExploreOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleExploreEnter = () => {
    if (exploreTimeoutRef.current) clearTimeout(exploreTimeoutRef.current);
    setExploreOpen(true);
  };

  const handleExploreLeave = () => {
    exploreTimeoutRef.current = setTimeout(() => {
      setExploreOpen(false);
    }, 200);
  };

  // Primary Shopping Departments (Immediate Desktop Accessibility)
  const primaryNav = [
    { label: "SHOP", href: "/shop", isHighlight: true },
    { label: "WOMEN", href: "/women" },
    { label: "MEN", href: "/men" },
    { label: "KIDS", href: "/kids" },
    { label: "NEW IN", href: "/shop?sort=newest" },
  ];

  // Secondary Editorial Destinations (Grouped into Explore Dropdown)
  const exploreDestinations = [
    {
      title: "Collections",
      description: "Seasonal capsules, limited ateliers & curated edits",
      href: "/collections",
      icon: Layers,
    },
    {
      title: "Watch & Shop",
      description: "Shoppable runway and portrait video showcase",
      href: "/#watch-and-shop",
      icon: Film,
    },
    {
      title: "Lookbook",
      description: "Interactive visual editorial & styling inspirations",
      href: "/lookbook",
      icon: BookOpen,
    },
  ];

  return (
    <header
      className={`sticky top-0 z-40 bg-white transition-shadow duration-200 border-b border-brand-border ${
        isScrolled ? "shadow-subtle" : ""
      }`}
    >
      <nav
        aria-label="Main Navigation"
        className="w-full max-w-[1920px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4"
      >
        {/* ================================================================= */}
        {/* LEFT ZONE: Mobile Menu Button & Brand Wordmark                   */}
        {/* ================================================================= */}
        <div className="flex items-center gap-1 sm:gap-3 flex-shrink-0">
          {/* Mobile Menu Hamburger Button (44px Touch Target) */}
          <div className="flex items-center lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="min-h-[44px] min-w-[40px] sm:min-w-[44px] p-1.5 sm:p-2 text-brand-black hover:text-brand-pink transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          {/* Brand Logo Wordmark */}
          <Link
            href="/"
            className="group focus-visible:ring-2 focus-visible:ring-brand-pink outline-none py-1"
            aria-label="Pink & Lemon Home"
          >
            <span className="font-serif text-base sm:text-xl lg:text-2xl font-black tracking-tight text-brand-black group-hover:text-brand-pink transition-colors whitespace-nowrap block">
              PINK &amp; LEMON
            </span>
          </Link>
        </div>

        {/* ================================================================= */}
        {/* CENTER ZONE: Reorganized Primary Navigation & Explore Dropdown    */}
        {/* ================================================================= */}
        <div className="hidden lg:flex items-center space-x-1 xl:space-x-3 2xl:space-x-5 h-full">
          {primaryNav.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/" &&
                item.href !== "/shop" &&
                pathname.startsWith(item.href));

            return (
              <div key={item.href} className="relative h-full flex items-center">
                <Link
                  href={item.href}
                  className={`text-[11px] xl:text-[13px] font-bold tracking-wider transition-all whitespace-nowrap px-2 xl:px-2.5 py-1.5 flex items-center ${
                    item.isHighlight
                      ? "bg-brand-lemon text-brand-black hover:bg-brand-pink hover:text-white border border-brand-lemon hover:border-brand-pink shadow-subtle"
                      : isActive
                      ? "text-brand-pink font-extrabold"
                      : "text-brand-black hover:text-brand-pink"
                  }`}
                >
                  <span>{item.label}</span>
                </Link>

                {isActive && !item.isHighlight && (
                  <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-brand-pink animate-in fade-in" />
                )}
              </div>
            );
          })}

          {/* EXPLORE DROPDOWN (Consolidating Collections, Watch & Shop, Lookbook) */}
          <div
            ref={exploreDropdownRef}
            className="relative h-full flex items-center"
            onMouseEnter={handleExploreEnter}
            onMouseLeave={handleExploreLeave}
          >
            <button
              onClick={() => setExploreOpen(!exploreOpen)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setExploreOpen(!exploreOpen);
                }
              }}
              aria-haspopup="true"
              aria-expanded={exploreOpen}
              className={`text-[11px] xl:text-[13px] font-bold tracking-wider transition-colors px-2 xl:px-2.5 py-1.5 flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                exploreOpen
                  ? "text-brand-pink"
                  : "text-brand-black hover:text-brand-pink"
              }`}
            >
              <span>EXPLORE</span>
              <ChevronDown
                size={13}
                className={`transition-transform duration-200 ${
                  exploreOpen ? "rotate-180 text-brand-pink" : "opacity-70"
                }`}
              />
            </button>

            {/* Accessible Explore Dropdown Menu */}
            {exploreOpen && (
              <div
                role="menu"
                aria-label="Explore Destinations"
                className="absolute top-full left-0 w-72 bg-white border border-brand-border shadow-elevated p-3 space-y-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
              >
                <div className="px-3 py-1.5 border-b border-brand-border/60 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-brand-muted">
                    Curated Destinations
                  </span>
                </div>

                {exploreDestinations.map((dest) => {
                  const Icon = dest.icon;
                  return (
                    <Link
                      key={dest.href}
                      href={dest.href}
                      role="menuitem"
                      onClick={() => setExploreOpen(false)}
                      className="group flex items-start gap-3 p-2.5 hover:bg-neutral-50 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none rounded-none"
                    >
                      <div className="p-1.5 bg-neutral-100 group-hover:bg-brand-softLemon group-hover:text-brand-black text-neutral-600 transition-colors mt-0.5">
                        <Icon size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-brand-black group-hover:text-brand-pink transition-colors">
                            {dest.title}
                          </span>
                          <ArrowRight
                            size={12}
                            className="text-neutral-400 group-hover:text-brand-pink group-hover:translate-x-1 transition-all"
                          />
                        </div>
                        <p className="text-[11px] text-neutral-500 line-clamp-1 mt-0.5">
                          {dest.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* RIGHT ZONE: Compact, Recognizable Utilities (Bag NEVER Clipped)   */}
        {/* ================================================================= */}
        <div className="flex items-center space-x-1 sm:space-x-1.5 xl:space-x-2.5 flex-shrink-0">
          {/* Quick Search Button (Triggers Command Menu / Search) */}
          <button
            onClick={onOpenSearch}
            className="min-h-[44px] min-w-[38px] sm:min-w-[44px] px-1.5 sm:px-2.5 flex items-center justify-center gap-1.5 text-brand-black hover:text-brand-pink hover:bg-neutral-50 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Search catalogue (Ctrl+K or Cmd+K)"
          >
            <Search size={18} />
            <span className="hidden 2xl:inline text-xs font-semibold uppercase tracking-wider">
              Search
            </span>
            <kbd className="hidden 2xl:inline text-[9px] text-brand-muted border border-neutral-300 rounded px-1 bg-white font-mono">
              ⌘K
            </kbd>
          </button>

          {/* Customer Account Button (Visible from xl) */}
          <Link
            href="/account"
            className="hidden xl:inline-flex min-h-[44px] min-w-[40px] items-center justify-center text-brand-black hover:text-brand-pink hover:bg-neutral-50 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Customer Account"
          >
            <User size={18} />
          </Link>

          {/* Compact Currency & Market Selector (Visible from xl) */}
          <button
            onClick={openModal}
            className="hidden xl:inline-flex min-h-[44px] items-center gap-1 text-[11px] font-bold text-brand-black hover:text-brand-pink hover:bg-neutral-50 transition-colors px-2 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Select country and currency"
          >
            <Globe size={13} className="opacity-75" />
            <span>
              {currentRegion.code} ({currentRegion.symbol})
            </span>
            <span className="text-[9px] opacity-60">▾</span>
          </button>

          {/* Wishlist Icon Button with Counter */}
          <Link
            href="/wishlist"
            className="hidden sm:inline-flex relative min-h-[44px] min-w-[40px] items-center justify-center text-brand-black hover:text-brand-pink hover:bg-neutral-50 transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label={`Wishlist with ${mounted ? wishlistCount : 0} items`}
          >
            <Heart size={18} />
            {mounted && wishlistCount > 0 && (
              <span className="absolute top-1.5 right-1.5 bg-brand-pink text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* SHOPPING BAG TRIGGER (Guaranteed Unclipped Across All Screen Widths) */}
          <button
            onClick={toggleBag}
            className="min-h-[44px] px-2.5 sm:px-3.5 bg-brand-black hover:bg-brand-pink text-white flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider transition-all shadow-subtle active:scale-95 flex-shrink-0 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label={`Shopping bag with ${mounted ? totalItems : 0} items`}
          >
            <ShoppingBag size={16} />
            <span className="hidden min-[360px]:inline whitespace-nowrap">
              BAG ({mounted ? totalItems : 0})
            </span>
            <span className="min-[360px]:hidden whitespace-nowrap">
              ({mounted ? totalItems : 0})
            </span>
          </button>
        </div>
      </nav>

      {/* =================================================================== */}
      {/* MOBILE NAVIGATION DRAWER (Comprehensive Access on Small Screens)    */}
      {/* =================================================================== */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          className="fixed inset-0 top-16 z-50 bg-black/60 backdrop-blur-sm lg:hidden animate-in fade-in"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-4/5 max-w-sm bg-white h-full p-6 flex flex-col justify-between shadow-2xl overflow-y-auto animate-in slide-in-from-left duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              {/* Primary Direct SHOP Button */}
              <Link
                href="/shop"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 bg-brand-lemon text-brand-black text-center font-bold text-xs uppercase tracking-widest block border border-brand-lemon shadow-subtle"
              >
                SHOP ALL PIECES →
              </Link>

              {/* Primary Departments */}
              <div className="space-y-2 pt-2">
                <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block mb-1">
                  Departments
                </span>
                {[
                  { label: "WOMEN", href: "/women" },
                  { label: "MEN", href: "/men" },
                  { label: "KIDS", href: "/kids" },
                  { label: "NEW IN", href: "/shop?sort=newest" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-sm font-bold text-brand-black hover:text-brand-pink tracking-wider py-1.5 border-b border-neutral-100"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              {/* Explore Destinations in Drawer */}
              <div className="space-y-2 pt-2">
                <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider block mb-1">
                  Explore Editorial
                </span>
                {[
                  { label: "CAPSULE COLLECTIONS", href: "/collections" },
                  { label: "WATCH & SHOP (VIDEO)", href: "/#watch-and-shop" },
                  { label: "DIGITAL LOOKBOOK", href: "/lookbook" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-xs font-semibold text-neutral-700 hover:text-brand-pink tracking-wider py-1"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              {/* Account & Wishlist Links */}
              <div className="pt-4 border-t border-brand-border space-y-2.5 text-xs font-semibold text-brand-black">
                <Link
                  href="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 hover:text-brand-pink py-1"
                >
                  <User size={16} />
                  <span>Client Account &amp; Orders</span>
                </Link>
                <Link
                  href="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 hover:text-brand-pink py-1"
                >
                  <Heart size={16} />
                  <span>Saved Wishlist ({mounted ? wishlistCount : 0})</span>
                </Link>
              </div>
            </div>

            {/* Region / Currency Switcher */}
            <div className="pt-6 border-t border-brand-border">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openModal();
                }}
                className="w-full py-2.5 bg-neutral-100 text-xs font-bold text-brand-black flex items-center justify-between px-3 border border-brand-border"
              >
                <span>
                  Market: {currentRegion.name} ({currentRegion.currency})
                </span>
                <span className="text-[10px]">CHANGE ▾</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
