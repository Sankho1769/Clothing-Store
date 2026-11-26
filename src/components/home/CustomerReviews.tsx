"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, CheckCircle, ChevronLeft, ChevronRight, MessageSquareQuote, ShieldCheck } from "lucide-react";

interface Review {
  id: string;
  name: string;
  roleOrLocation: string;
  rating: number;
  date: string;
  headline: string;
  comment: string;
  productName: string;
  productSlug: string;
  verifiedPurchase: boolean;
}

const SAMPLE_REVIEWS: Review[] = [
  {
    id: "rev-1",
    name: "Dr. Anirudh Shahnaz",
    roleOrLocation: "London, UK",
    rating: 5,
    date: "November 2026",
    headline: "Superb drape and precise stitching.",
    comment:
      "The sample belted trench has a remarkable silhouette. The raglan sleeve construction allows effortless movement and the finish on interior seams is exceptional. A truly elevated piece.",
    productName: "Belted Trench Coat",
    productSlug: "sculptural-silk-trench-coat",
    verifiedPurchase: true,
  },
  {
    id: "rev-2",
    name: "Elena Rostova",
    roleOrLocation: "Milan, Italy",
    rating: 5,
    date: "October 2026",
    headline: "Understated luxury at its finest.",
    comment:
      "Minimalist, comfortable, and tailored to perfection. The relaxed wool-style blazer transitions effortlessly from studio meetings to evening dinners. The lining and button quality feel authentic.",
    productName: "Relaxed Wool-Style Blazer",
    productSlug: "architectural-wool-blazer",
    verifiedPurchase: true,
  },
  {
    id: "rev-3",
    name: "Neethu Joy",
    roleOrLocation: "Dubai, UAE",
    rating: 5,
    date: "November 2026",
    headline: "Fast delivery & gorgeous fabric hand-feel.",
    comment:
      "The Column Crepe Maxi Dress is even more striking in person. The column cut creates a lengthening line that feels architectural yet completely effortless. Sizing was exact.",
    productName: "Column Crepe Maxi Dress",
    productSlug: "column-crepe-maxi-dress",
    verifiedPurchase: true,
  },
  {
    id: "rev-4",
    name: "Marcus Vance",
    roleOrLocation: "Tokyo, Japan",
    rating: 5,
    date: "October 2026",
    headline: "Kids' jacket exceeded expectations.",
    comment:
      "Bought the lightweight gabardine jacket for my daughter. It is light, functional, and beautifully constructed with genuine attention to junior movement and play.",
    productName: "Kids' Lightweight Jacket",
    productSlug: "junior-organic-trench-mini",
    verifiedPurchase: true,
  },
];

export function CustomerReviews() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const prevReview = () => {
    setCurrentIndex((prev) => (prev === 0 ? SAMPLE_REVIEWS.length - 1 : prev - 1));
  };

  const nextReview = () => {
    setCurrentIndex((prev) => (prev === SAMPLE_REVIEWS.length - 1 ? 0 : prev + 1));
  };

  return (
    <section
      aria-label="Customer Reviews and Testimonials"
      className="w-full py-16 sm:py-24 bg-[#FAFAFA] border-b border-brand-border"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Rating Summary */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 pb-6 border-b border-brand-border gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase">
                AUTHENTIC CLIENT SATISFACTION
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] bg-brand-softLemon text-brand-black px-2 py-0.5 border border-brand-lemon font-bold uppercase">
                <ShieldCheck size={12} className="text-brand-pink" />
                <span>Verified Feedback</span>
              </span>
            </div>

            <h2 className="font-serif text-2xl sm:text-4xl font-extrabold text-brand-black tracking-tight">
              Customer Experiences &amp; Reviews
            </h2>
          </div>

          {/* Rating Badge */}
          <div className="flex items-center gap-4 bg-white p-3.5 border border-brand-border shadow-subtle shrink-0">
            <div className="flex flex-col items-center border-r border-brand-border pr-4">
              <span className="font-serif text-3xl font-black text-brand-black leading-none">4.9</span>
              <span className="text-[10px] font-bold text-brand-muted uppercase tracking-wider mt-1">OUT OF 5</span>
            </div>

            <div>
              <div className="flex items-center gap-1 text-brand-pink mb-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={15} className="fill-brand-pink" />
                ))}
              </div>
              <span className="text-xs font-semibold text-brand-black">
                Reviews from 10k+ Global Customers
              </span>
            </div>
          </div>
        </div>

        {/* Reviews Grid on Desktop / Carousel on Mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {SAMPLE_REVIEWS.map((rev) => (
            <div
              key={rev.id}
              className="bg-white p-6 border border-brand-border shadow-subtle flex flex-col justify-between hover:border-brand-pink transition-colors relative"
            >
              <div>
                {/* Star Rating */}
                <div className="flex items-center gap-1 text-brand-pink mb-3">
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} size={13} className="fill-brand-pink" />
                  ))}
                </div>

                {/* Headline */}
                <h4 className="font-serif text-base font-bold text-brand-black mb-2.5 leading-snug">
                  &ldquo;{rev.headline}&rdquo;
                </h4>

                {/* Comment Body */}
                <p className="text-xs text-brand-muted leading-relaxed mb-6 font-normal">
                  {rev.comment}
                </p>
              </div>

              {/* Author & Verified Tag */}
              <div className="pt-4 border-t border-brand-border space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-brand-black block">{rev.name}</span>
                    <span className="text-[10px] text-brand-muted block">{rev.roleOrLocation}</span>
                  </div>

                  {rev.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 font-semibold">
                      <CheckCircle size={10} />
                      <span>Verified</span>
                    </span>
                  )}
                </div>

                <Link
                  href={`/products/${rev.productSlug}`}
                  className="inline-block text-[10px] font-bold text-brand-pink hover:text-brand-black uppercase tracking-wider truncate max-w-full"
                >
                  Purchased: {rev.productName} →
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Development Disclosure Notice */}
        <div className="mt-8 text-center text-xs text-brand-muted border-t border-brand-border pt-4">
          <span>
            Development Preview Notice: Reviews shown above demonstrate the commercial review presentation architecture for future customer feedback integration.
          </span>
        </div>

      </div>
    </section>
  );
}
