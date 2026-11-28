"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Pause, Play } from "lucide-react";

interface TextMarqueeProps {
  items: string[];
  separator?: string;
  speed?: "slow" | "normal" | "fast";
  direction?: "left" | "right";
  theme?: "pink" | "lemon" | "black" | "white";
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  interactiveLinks?: { text: string; href: string }[];
  showPauseButton?: boolean;
}

export function TextMarquee({
  items,
  separator = "✳",
  speed = "normal",
  direction = "left",
  theme = "lemon",
  size = "md",
  className = "",
  interactiveLinks,
  showPauseButton = false,
}: TextMarqueeProps) {
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  // Animation is active only when not user-paused and not hovered/focused
  const isRunning = !isUserPaused && !isHovered;

  // Speed mapping in seconds for infinite translation
  const durationMap = {
    slow: "45s",
    normal: "28s",
    fast: "16s",
  };

  const themeClasses = {
    pink: "bg-brand-pink text-white",
    lemon: "bg-brand-lemon text-brand-black",
    black: "bg-brand-black text-white",
    white: "bg-white text-brand-black border-y border-brand-border",
  };

  const sizeClasses = {
    sm: "py-2 text-[10px] sm:text-xs font-bold tracking-widest uppercase",
    md: "py-3 text-xs sm:text-sm font-bold tracking-widest uppercase",
    lg: "py-4 sm:py-6 text-xl sm:text-3xl font-serif font-extrabold tracking-tight",
    xl: "py-6 sm:py-10 text-3xl sm:text-6xl font-serif font-black tracking-tighter",
  };

  const animationDirection = direction === "left" ? "animate-marquee-left" : "animate-marquee-right";

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${themeClasses[theme]} ${sizeClasses[size]} ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
      role="region"
      aria-label="Promotional ticker"
    >
      <div className="flex w-fit items-center whitespace-nowrap">
        {/* Track 1: Accessible to Screen Readers */}
        <div
          className={`flex items-center shrink-0 ${animationDirection}`}
          style={{
            animationDuration: durationMap[speed],
            animationPlayState: isRunning ? "running" : "paused",
          }}
        >
          {interactiveLinks ? (
            interactiveLinks.map((link, idx) => (
              <React.Fragment key={idx}>
                <Link
                  href={link.href}
                  className="hover:underline transition-opacity px-6 hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-brand-pink"
                >
                  {link.text}
                </Link>
                <span className="opacity-50 select-none">{separator}</span>
              </React.Fragment>
            ))
          ) : (
            items.map((item, idx) => (
              <React.Fragment key={idx}>
                <span className="px-6">{item}</span>
                <span className="opacity-50 select-none">{separator}</span>
              </React.Fragment>
            ))
          )}
        </div>

        {/* Track 2: Cloned for Infinite Loop (Hidden from Screen Readers to avoid duplicate announcements) */}
        <div
          className={`flex items-center shrink-0 ${animationDirection}`}
          style={{
            animationDuration: durationMap[speed],
            animationPlayState: isRunning ? "running" : "paused",
          }}
          aria-hidden="true"
        >
          {interactiveLinks ? (
            interactiveLinks.map((link, idx) => (
              <React.Fragment key={`clone-${idx}`}>
                <Link
                  href={link.href}
                  tabIndex={-1}
                  className="hover:underline transition-opacity px-6 hover:opacity-80"
                >
                  {link.text}
                </Link>
                <span className="opacity-50 select-none">{separator}</span>
              </React.Fragment>
            ))
          ) : (
            items.map((item, idx) => (
              <React.Fragment key={`clone-${idx}`}>
                <span className="px-6">{item}</span>
                <span className="opacity-50 select-none">{separator}</span>
              </React.Fragment>
            ))
          )}
        </div>
      </div>

      {showPauseButton && (
        <button
          onClick={() => setIsUserPaused(!isUserPaused)}
          aria-label={isUserPaused ? "Resume marquee animation" : "Pause marquee animation"}
          className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-full bg-black/20 hover:bg-black/40 text-current transition-colors focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
        >
          {isUserPaused ? <Play size={14} /> : <Pause size={14} />}
        </button>
      )}
    </div>
  );
}
