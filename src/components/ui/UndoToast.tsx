"use client";

import React, { useEffect } from "react";
import { useCartStore } from "@/lib/store/useCartStore";
import { RotateCcw, X } from "lucide-react";

export function UndoToast() {
  const { showUndoToast, lastRemovedItem, undoRemove, dismissUndo } = useCartStore();

  useEffect(() => {
    if (!showUndoToast) return;
    const timer = setTimeout(() => {
      dismissUndo();
    }, 6000); // 6-second active toast window

    return () => clearTimeout(timer);
  }, [showUndoToast, dismissUndo]);

  if (!showUndoToast || !lastRemovedItem) return null;

  return (
    <aside aria-label="Notification" className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-5 duration-200">
      <div className="bg-brand-black text-white px-5 py-3.5 shadow-elevated border border-neutral-700 flex items-center space-x-4 max-w-sm">
        <div className="text-xs flex-1">
          <p className="font-semibold text-white">Item removed</p>
          <p className="text-neutral-400 truncate max-w-[200px]">{lastRemovedItem.productTitle} ({lastRemovedItem.size})</p>
        </div>

        <button
          onClick={undoRemove}
          className="text-xs font-bold text-brand-lemon hover:text-white uppercase tracking-wider flex items-center gap-1.5 px-2 py-1 bg-neutral-900 border border-neutral-700 hover:border-brand-lemon transition-colors hit-slop active:scale-95"
        >
          <RotateCcw size={13} />
          <span>UNDO</span>
        </button>

        <button
          onClick={dismissUndo}
          className="text-neutral-400 hover:text-white hit-slop p-1"
          aria-label="Dismiss toast"
        >
          <X size={15} />
        </button>
      </div>
    </aside>
  );
}
