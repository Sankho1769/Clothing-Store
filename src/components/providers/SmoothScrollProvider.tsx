"use client";

import React, { useEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  // Pure native browser scrolling provides 60+ FPS compositor-accelerated scrolling
  // without software thread contention or virtual scroll latency.
  return <>{children}</>;
}
