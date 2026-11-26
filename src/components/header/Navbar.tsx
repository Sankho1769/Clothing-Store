"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Heart, ShoppingBag, Menu, X } from "lucide-react";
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
  const [mounted, setMounted] = useState(false);
  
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
  }, [pathname]);

  const navLinks = [
    { label: "WOMEN", href: "/women" },
    { label: "MEN", href: "/men" },
    { label: "KIDS", href: "/kids" },
    { label: "COLLECTIONS", href: "/collections" },
    { label: "LOOKBOOK", href: "/lookbook" },
  ];

  return (
    <header className={`sticky top-0 z-40 bg-white transition-shadow duration-300 ${isScrolled ? "shadow-subtle border-b border-brand-border" : "border-b border-brand-border"}`}>
      <nav aria-label="Main Navigation" className="max-w-7xl mx-auto px-1.5 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-1 overflow-hidden">
        
        {/* Mobile Menu Trigger */}
        <div className="flex items-center lg:hidden flex-shrink-0">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1 sm:p-2 text-brand-black hit-slop hover:text-brand-pink transition-colors"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Brand Logo */}
        <div className="flex-shrink-0 min-w-0">
          <Link href="/" className="inline-block group focus:outline-none">
            <span className="font-serif text-[16px] sm:text-2xl md:text-3xl font-extrabold tracking-tight text-brand-black group-hover:text-brand-pink transition-colors whitespace-nowrap">
              PINK &amp; LEMON
            </span>
          </Link>
        </div>

        {/* Desktop Editorial Navigation Links */}
        <div className="hidden lg:flex items-center space-x-8">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-[12px] font-semibold tracking-widest transition-colors py-2 relative ${
                  isActive ? "text-brand-pink" : "text-brand-black hover:text-brand-pink"
                }`}
              >
                {link.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 w-full h-[2px] bg-brand-pink animate-in fade-in" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Right Utility Icons & Actions */}
        <div className="flex items-center space-x-1 sm:space-x-4 flex-shrink-0">
          {/* Quick Search Button (Cmd+K trigger) */}
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-1 sm:gap-2 text-[12px] font-medium text-brand-muted hover:text-brand-black p-1 sm:px-2 sm:py-1 rounded bg-brand-neutral hover:bg-neutral-200 transition-colors hit-slop"
            aria-label="Search catalogue (Ctrl+K or Cmd+K)"
          >
            <Search size={15} className="text-brand-black" />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden md:inline text-[10px] text-brand-muted border border-neutral-300 rounded px-1 bg-white">⌘K</kbd>
          </button>

          {/* Currency / Market Switcher */}
          <button
            onClick={openModal}
            className="hidden sm:flex items-center text-[11px] font-semibold text-brand-black hover:text-brand-pink transition-colors hit-slop"
            aria-label="Select country and currency"
          >
            <span>{currentRegion.code} ({currentRegion.symbol})</span>
          </button>

          {/* Wishlist Link */}
          <Link
            href="/wishlist"
            className="relative p-1 sm:p-2 text-brand-black hover:text-brand-pink transition-colors hit-slop"
            aria-label={`Wishlist with ${mounted ? wishlistCount : 0} items`}
          >
            <Heart size={17} />
            {mounted && wishlistCount > 0 && (
              <span className="absolute top-0 right-0 bg-brand-pink text-white text-[9px] font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>

          {/* Bag Drawer Trigger */}
          <button
            onClick={toggleBag}
            className="flex items-center gap-1 sm:gap-1.5 bg-brand-black text-white px-1.5 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-[11px] font-bold tracking-wider rounded-none hover:bg-brand-pink active:scale-95 transition-all hit-slop whitespace-nowrap"
            aria-label={`Shopping bag with ${mounted ? totalItems : 0} items`}
          >
            <ShoppingBag size={13} />
            <span>BAG ({mounted ? totalItems : 0})</span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-down Full Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-brand-border px-6 py-8 animate-in slide-in-from-top-4 duration-200">
          <div className="flex flex-col space-y-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-lg font-serif font-bold text-brand-black hover:text-brand-pink tracking-wider transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-6 border-t border-brand-border flex items-center justify-between text-xs text-brand-muted">
              <span>Current Region:</span>
              <button onClick={openModal} className="font-bold text-brand-black underline">
                {currentRegion.name} ({currentRegion.currency})
              </button>
            </div>
            <Link href="/account" className="text-xs font-semibold text-brand-black hover:text-brand-pink">
              Customer Account &amp; Orders →
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
