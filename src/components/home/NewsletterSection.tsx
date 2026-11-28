"use client";

import React, { useState } from "react";
import { Mail, Check, ArrowRight, ShieldCheck, Loader2 } from "lucide-react";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setStatus("error");
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (!consent) {
      setStatus("error");
      setErrorMessage("Please confirm you agree to receive editorial newsletters.");
      return;
    }

    setStatus("loading");
    setErrorMessage("");

    // Simulate API subscription delay
    setTimeout(() => {
      setStatus("success");
      setEmail("");
    }, 800);
  };

  return (
    <section
      aria-label="Newsletter Subscription"
      className="w-full bg-[#111111] text-white py-16 sm:py-20 border-b border-neutral-800"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <span className="text-[11px] font-bold tracking-widest text-brand-lemon uppercase block mb-2">
          JOIN THE ATELIER
        </span>

        <h2 className="font-serif text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
          Editorial Drops &amp; Private Previews
        </h2>

        <p className="text-xs sm:text-sm text-neutral-400 max-w-lg mx-auto mb-8 font-light leading-relaxed">
          Receive seasonal runway releases, private capsule invitations, and tailoring editorial insights directly to your inbox.
        </p>

        {status === "success" ? (
          <div className="p-6 bg-neutral-900 border border-brand-lemon/40 max-w-md mx-auto animate-in fade-in zoom-in-95 duration-300">
            <div className="w-10 h-10 rounded-full bg-brand-lemon text-brand-black flex items-center justify-center mx-auto mb-3">
              <Check size={20} />
            </div>
            <h4 className="font-serif text-lg font-bold text-white mb-1">
              Welcome to Pink &amp; Lemon
            </h4>
            <p className="text-xs text-neutral-400">
              Your subscription is confirmed. You will receive private collection notifications prior to public drops.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (status === "error") setStatus("idle");
                  }}
                  placeholder="Enter your email address"
                  className="w-full px-4 py-3 min-h-[44px] bg-neutral-900 border border-neutral-700 text-white placeholder-neutral-500 text-xs focus:outline-none focus:border-brand-pink focus-visible:ring-2 focus-visible:ring-brand-pink focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-900 transition-colors rounded-none"
                  aria-label="Email address for newsletter"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={status === "loading"}
                className="px-6 py-3 min-h-[44px] bg-brand-pink hover:bg-white hover:text-brand-black text-white text-xs font-bold uppercase tracking-widest transition-colors flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand-pink focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-900 outline-none"
              >
                {status === "loading" ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>JOINING...</span>
                  </>
                ) : (
                  <>
                    <span>SUBSCRIBE</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </div>

            {/* Error Message */}
            {status === "error" && (
              <p className="text-xs text-brand-pink text-left font-medium">
                {errorMessage}
              </p>
            )}

            {/* Privacy Consent Checkbox */}
            <label className="flex items-center gap-3 text-left cursor-pointer min-h-[44px] select-none">
              <span className="flex items-center justify-center min-w-[36px] min-h-[36px]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    if (status === "error") setStatus("idle");
                  }}
                  className="w-4 h-4 accent-brand-pink focus-visible:ring-2 focus-visible:ring-brand-pink"
                  aria-label="Consent to marketing communications"
                />
              </span>
              <span className="text-[11px] text-neutral-400 leading-tight">
                I agree to receive electronic commercial communications and accept the{" "}
                <span className="underline hover:text-white">Privacy Policy</span>. Unsubscribe anytime.
              </span>
            </label>
          </form>
        )}

        <div className="mt-8 flex items-center justify-center gap-2 text-[10px] text-neutral-500 uppercase tracking-widest">
          <ShieldCheck size={12} className="text-brand-lemon" />
          <span>ZERO SPAM • STRICT DATA CONFIDENTIALITY • ONE-CLICK UNSUBSCRIBE</span>
        </div>
      </div>
    </section>
  );
}
