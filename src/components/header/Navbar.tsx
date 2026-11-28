"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Heart, ShoppingBag, Menu, X, User, ChevronDown, Sparkles, ArrowRight } from "lucide-react";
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
  const [activeMegaMenu, setActiveMegaMenu] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const megaMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const totalItems = useCartStore((s) => s.getTotalItemsCount());
  const toggleBag = useCartStore((s) => s.toggleBag);
  const wishlistCount = useWishlistStore((s) => s.getCount());
  const { currentRegion, openModal } = useMarketStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setActiveMegaMenu(null);
  }, [pathname]);

  const handleMouseEnter = (menu: string) => {
    if (megaMenuTimeoutRef.current) clearTimeout(megaMenuTimeoutRef.current);
    setActiveMegaMenu(menu);
  };

  const handleMouseLeave = () => {
    megaMenuTimeoutRef.current = setTimeout(() => {
      setActiveMegaMenu(null);
    }, 200);
  };

  const navLinks = [
    { label: "SHOP", href: "/shop", hasMega: true, isHighlight: true },
    { label: "WOMEN", href: "/women" },
    { label: "MEN", href: "/men" },
    { label: "KIDS", href: "/kids" },
    { label: "NEW IN", href: "/shop?sort=newest" },
    { label: "COLLECTIONS", href: "/collections" },
    { label: "WATCH & SHOP", href: "/#watch-and-shop", hideOnLg: true },
    { label: "LOOKBOOK", href: "/lookbook", hideOnLg: true },
  ];

  return (
    <header className={`sticky top-0 z-40 bg-white transition-shadow duration-300 overflow-hidden ${isScrolled ? "shadow-subtle border-b border-brand-border" : "border-b border-brand-border"}`}>
      <nav aria-label="Main Navigation" className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-1 sm:gap-2">
        
        {/* Mobile Menu Button with 44px Hit Area */}
        <div className="flex items-center lg:hidden flex-shrink-0">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="min-h-[44px] min-w-[44px] p-2 text-brand-black hover:text-brand-pink transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Brand Logo - Links to Homepage */}
        <div className="flex-shrink-0">
          <Link href="/" className="inline-block group focus:outline-none">
            <span className="font-serif text-base sm:text-2xl md:text-3xl font-extrabold tracking-tight text-brand-black group-hover:text-brand-pink transition-colors whitespace-nowrap">
              PINK &amp; LEMON
            </span>
          </Link>
        </div>

        {/* Desktop Editorial Navigation Links */}
        <div className="hidden lg:flex items-center space-x-3 xl:space-x-5 2xl:space-x-7 h-full">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            
            return (
              <div
                key={link.href}
                className={`relative h-full items-center ${link.hideOnLg ? "hidden xl:flex" : "flex"}`}
                onMouseEnter={() => link.hasMega && handleMouseEnter(link.label)}
                onMouseLeave={handleMouseLeave}
              >
                <Link
                  href={link.href}
                  className={`text-[12px] font-bold tracking-widest whitespace-nowrap transition-colors py-2 flex items-center gap-1 ${
                    link.isHighlight
                      ? "text-brand-black px-2.5 py-1 bg-brand-lemon border border-brand-lemon hover:bg-brand-pink hover:text-white hover:border-brand-pink transition-all shadow-subtle"
                      : isActive
                      ? "text-brand-pink"
                      : "text-brand-black hover:text-brand-pink"
                  }`}
                >
                  <span className="whitespace-nowrap">{link.label}</span>
                  {link.hasMega && <ChevronDown size={12} className="opacity-70" />}
                </Link>

                {isActive && !link.isHighlight && (
                  <span className="absolute bottom-0 left-0 w-full h-[2px] bg-brand-pink animate-in fade-in" />
                )}
              </div>
            );
          })}
        </div>

        {/* Right Utility Icons & Actions with 44px+ Hit Areas */}
        <div className="flex items-center space-x-1 sm:space-x-2 xl:space-x-3 flex-shrink-0">
          {/* Quick Search Button (Cmd+K trigger) */}
          <button
            onClick={onOpenSearch}
            className="min-h-[44px] flex items-center gap-1 sm:gap-2 text-xs font-semibold text-brand-black px-2 sm:px-3 bg-neutral-100 hover:bg-brand-softLemon transition-colors border border-transparent hover:border-brand-lemon focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Search catalogue (Ctrl+K or Cmd+K)"
          >
            <Search size={15} className="text-brand-black" />
            <span className="hidden md:inline text-[11px] uppercase tracking-wider whitespace-nowrap">Search</span>
            <kbd className="hidden md:inline text-[9px] text-brand-muted border border-neutral-300 rounded px-1 bg-white font-mono">⌘K</kbd>
          </button>

          {/* Customer Account */}
          <Link
            href="/account"
            className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-brand-black hover:text-brand-pink transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Customer Account"
          >
            <User size={18} />
          </Link>

          {/* Currency / Market Switcher */}
          <button
            onClick={openModal}
            className="hidden md:flex min-h-[44px] items-center gap-1 text-[11px] font-bold text-brand-black hover:text-brand-pink transition-colors px-2.5 border border-brand-border focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Select country and currency"
          >
            <span>{currentRegion.code} ({currentRegion.symbol})</span>
            <span className="text-[9px]">▾</span>
          </button>

          {/* Wishlist Link */}
          <Link
            href="/wishlist"
            className="hidden sm:inline-flex relative min-h-[44px] min-w-[44px] items-center justify-center text-brand-black hover:text-brand-pink transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label={`Wishlist with ${mounted ? wishlistCount : 0} items`}
          >
            <Heart size={18} />
            {mounted && wishlistCount > 0 && (
              <span className="absolute top-1 right-1 bg-brand-pink text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Dedicated SHOP Direct Button (Mobile Viewport) */}
          <Link
            href="/shop"
            className="hidden min-[380px]:inline-flex min-h-[44px] items-center lg:hidden text-[11px] font-bold bg-brand-lemon text-brand-black px-3 uppercase tracking-wider border border-brand-lemon focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
          >
            SHOP
          </Link>

          {/* Bag Drawer Trigger with 44px Hit Area */}
          <button
            onClick={toggleBag}
            className="min-h-[44px] flex items-center gap-1 sm:gap-1.5 bg-brand-black text-white px-2.5 sm:px-4 text-[10px] sm:text-[11px] font-bold tracking-wider rounded-none hover:bg-brand-pink active:scale-95 transition-all whitespace-nowrap shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label={`Shopping bag with ${mounted ? totalItems : 0} items`}
          >
            <ShoppingBag size={15} />
            <span>BAG ({mounted ? totalItems : 0})</span>
          </button>
        </div>

      </nav>

      {/* DESKTOP MEGA MENU FOR SHOP */}
      {activeMegaMenu === "SHOP" && (
        <div
          className="absolute top-full inset-x-0 bg-white border-b border-brand-border shadow-elevated z-50 animate-in fade-in duration-150"
          onMouseEnter={() => handleMouseEnter("SHOP")}
          onMouseLeave={handleMouseLeave}
        >
          <div className="max-w-7xl mx-auto px-8 py-8 grid grid-cols-5 gap-8">
            
            {/* Col 1: Shop All Direct */}
            <div className="space-y-3">
              <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block border-b border-brand-border pb-2">
                DISCOVER ALL
              </span>
              <ul className="space-y-2 text-xs font-semibold text-brand-black">
                <li>
                  <Link href="/shop" className="hover:text-brand-pink flex items-center gap-1 text-sm font-bold">
                    <span>Shop All Pieces (96)</span>
                    <ArrowRight size={13} className="text-brand-pink" />
                  </Link>
                </li>
                <li><Link href="/shop?sort=newest" className="hover:text-brand-pink">New Season Arrivals</Link></li>
                <li><Link href="/shop?pill=bestseller" className="hover:text-brand-pink">Curated Bestsellers</Link></li>
                <li><Link href="/collections" className="hover:text-brand-pink">Capsule Collections</Link></li>
                <li><Link href="/lookbook" className="hover:text-brand-pink">Digital Lookbook</Link></li>
              </ul>
            </div>

            {/* Col 2: Women */}
            <div className="space-y-3">
              <span className="text-xs font-bold tracking-widest text-brand-black uppercase block border-b border-brand-border pb-2">
                WOMEN&apos;S ATELIER (36)
              </span>
              <ul className="space-y-2 text-xs text-neutral-600 font-medium">
                <li><Link href="/shop?department=women&category=outerwear" className="hover:text-brand-pink">Outerwear &amp; Trench Coats</Link></li>
                <li><Link href="/shop?department=women&category=tailoring" className="hover:text-brand-pink">Architectural Tailoring</Link></li>
                <li><Link href="/shop?department=women&category=dresses" className="hover:text-brand-pink">Column Maxi Dresses</Link></li>
                <li><Link href="/shop?department=women&category=tops" className="hover:text-brand-pink">Silk &amp; Cotton Tops</Link></li>
                <li><Link href="/women" className="text-xs font-bold text-brand-black hover:text-brand-pink">View Women&apos;s Full Archive →</Link></li>
              </ul>
            </div>

            {/* Col 3: Men */}
            <div className="space-y-3">
              <span className="text-xs font-bold tracking-widest text-brand-black uppercase block border-b border-brand-border pb-2">
                MEN&apos;S SARTORIAL (36)
              </span>
              <ul className="space-y-2 text-xs text-neutral-600 font-medium">
                <li><Link href="/shop?department=men&category=tailoring" className="hover:text-brand-pink">Relaxed Wool Blazers</Link></li>
                <li><Link href="/shop?department=men&category=shirts" className="hover:text-brand-pink">Woven Poplin Shirts</Link></li>
                <li><Link href="/shop?department=men&category=knitwear" className="hover:text-brand-pink">Fine Knitwear &amp; Cardigans</Link></li>
                <li><Link href="/shop?department=men&category=outerwear" className="hover:text-brand-pink">Technical Outerwear</Link></li>
                <li><Link href="/men" className="text-xs font-bold text-brand-black hover:text-brand-pink">View Men&apos;s Full Archive →</Link></li>
              </ul>
            </div>

            {/* Col 4: Kids */}
            <div className="space-y-3">
              <span className="text-xs font-bold tracking-widest text-brand-black uppercase block border-b border-brand-border pb-2">
                KIDS&apos; ATELIER (24)
              </span>
              <ul className="space-y-2 text-xs text-neutral-600 font-medium">
                <li><Link href="/shop?department=kids&category=outerwear" className="hover:text-brand-pink">Junior Lightweight Jackets</Link></li>
                <li><Link href="/shop?department=kids&category=playwear" className="hover:text-brand-pink">Everyday Playwear</Link></li>
                <li><Link href="/shop?department=kids&category=dresses" className="hover:text-brand-pink">Linen &amp; Cotton Dresses</Link></li>
                <li><Link href="/shop?department=kids&category=babywear" className="hover:text-brand-pink">Infant Essentials</Link></li>
                <li><Link href="/kids" className="text-xs font-bold text-brand-black hover:text-brand-pink">View Kids&apos; Full Archive →</Link></li>
              </ul>
            </div>

            {/* Col 5: Featured Editorial Banner */}
            <div className="bg-[#FAFAFA] p-4 border border-brand-border flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-brand-lemon bg-brand-black px-2 py-0.5 uppercase tracking-wider inline-block mb-2">
                  SS2026 CAPSULE
                </span>
                <h4 className="font-serif text-sm font-bold text-brand-black">
                  Belted Trench Coat
                </h4>
                <p className="text-[11px] text-brand-muted mt-1 leading-snug">
                  Architectural raglan sleeves with signature lemon seam piping.
                </p>
              </div>
              <Link
                href="/products/sculptural-silk-trench-coat"
                className="mt-3 text-[11px] font-bold text-brand-pink hover:text-black uppercase tracking-wider flex items-center gap-1 group"
              >
                <span>Inspect Piece</span>
                <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

          </div>
        </div>
      )}

      {/* MOBILE NAVIGATION DRAWER */}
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
                SHOP ALL PIECES (36) →
              </Link>

              {/* Navigation Links */}
              <div className="space-y-3 pt-2">
                {[
                  { label: "HOME", href: "/" },
                  { label: "DEDICATED SHOP", href: "/shop" },
                  { label: "WOMEN'S COLLECTION", href: "/women" },
                  { label: "MEN'S COLLECTION", href: "/men" },
                  { label: "KIDS' COLLECTION", href: "/kids" },
                  { label: "NEW SEASON ARRIVALS", href: "/shop?sort=newest" },
                  { label: "SEASONAL CAPSULES", href: "/collections" },
                  { label: "WATCH & SHOP (VIDEO)", href: "/#watch-and-shop" },
                  { label: "SHOPPABLE LOOKBOOK", href: "/lookbook" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-sm font-bold text-brand-black hover:text-brand-pink tracking-wider py-1 border-b border-neutral-100"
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
                  className="flex items-center gap-2 hover:text-brand-pink"
                >
                  <User size={16} />
                  <span>Client Account &amp; Orders</span>
                </Link>
                <Link
                  href="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 hover:text-brand-pink"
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
                <span>Market: {currentRegion.name} ({currentRegion.currency})</span>
                <span className="text-[10px]">CHANGE ▾</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
