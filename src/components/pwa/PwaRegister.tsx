"use client";

import { useEffect, useState } from "react";
import { WifiOff, X } from "lucide-react";

export function PwaRegister() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    // 1. Service Worker Registration (bypass HTTP cache for sw.js so cache-version upgrades roll out cleanly)
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          reg.update().catch(() => {});
          console.log("PWA Service Worker registered successfully:", reg.scope);
        })
        .catch((err) => {
          console.warn("PWA Service Worker registration skipped:", err);
        });
    }

    // 2. Connectivity Listeners
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (!navigator.onLine) {
      setIsOffline(true);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <aside aria-label="Notification" className="fixed top-0 left-0 right-0 z-50 bg-neutral-900 text-white text-xs py-2 px-4 flex items-center justify-between border-b border-brand-pink animate-in slide-in-from-top duration-200">
      <div className="flex items-center gap-2 max-w-7xl mx-auto flex-1 justify-center">
        <WifiOff size={14} className="text-brand-pink" />
        <span>Browsing in Offline Mode — Cached collections remain accessible.</span>
      </div>
      <button onClick={() => setIsOffline(false)} className="text-neutral-400 hover:text-white p-1">
        <X size={14} />
      </button>
    </aside>
  );
}
