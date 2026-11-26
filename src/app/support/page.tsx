import React from "react";
import Link from "next/link";
import { Mail, Phone, Globe, Shield, RefreshCw } from "lucide-react";

export default function SupportPage() {
  const faqs = [
    {
      q: "What are the shipping charges for international orders?",
      a: "Pink & Lemon provides complimentary DHL Express Worldwide shipping on all orders over $250. Orders under $250 carry a flat delivery fee of $25.",
    },
    {
      q: "Are import duties and taxes included?",
      a: "Yes. All international orders are dispatched Delivered Duty Paid (DDP). All local import duties, VAT, and customs taxes are calculated and absorbed upfront.",
    },
    {
      q: "What is the return and exchange policy?",
      a: "We offer complimentary 30-day doorstep return collection for unworn garments with original security tags and packaging intact.",
    },
    {
      q: "How can I inspect garments in 3D?",
      a: "Flagship pieces feature an interactive 3D WebGL viewer on their product page. Simply click and drag to rotate 360 degrees or pinch to zoom into fabric weaves.",
    },
  ];

  return (
    <div className="w-full">
      <section className="bg-brand-neutral py-16 text-center border-b border-brand-border px-4">
        <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
          CLIENT CONCIERGE
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold text-brand-black tracking-tight">
          Help Centre &amp; Client Support
        </h1>
        <p className="text-xs text-brand-muted max-w-md mx-auto mt-2">
          Global express shipping, returns, garment care, and international ordering inquiries.
        </p>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
        {/* Contact Channels */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div className="p-6 border border-brand-border bg-white shadow-subtle">
            <Mail size={22} className="mx-auto text-brand-pink mb-3" />
            <h3 className="font-serif text-sm font-bold text-brand-black mb-1">Email Concierge</h3>
            <p className="text-xs text-brand-muted mb-3">Response within 4 hours</p>
            <span className="text-xs font-bold text-brand-black">concierge@pinklemon.fashion</span>
          </div>

          <div className="p-6 border border-brand-border bg-white shadow-subtle">
            <Phone size={22} className="mx-auto text-brand-lemon mb-3" />
            <h3 className="font-serif text-sm font-bold text-brand-black mb-1">Private Client Desk</h3>
            <p className="text-xs text-brand-muted mb-3">Mon–Sat, 8am–8pm GMT</p>
            <span className="text-xs font-bold text-brand-black">+44 20 7946 0912</span>
          </div>

          <div className="p-6 border border-brand-border bg-white shadow-subtle">
            <Globe size={22} className="mx-auto text-brand-black mb-3" />
            <h3 className="font-serif text-sm font-bold text-brand-black mb-1">Flagship Atelier</h3>
            <p className="text-xs text-brand-muted mb-3">By appointment</p>
            <span className="text-xs font-bold text-brand-black">Mayfair, London W1</span>
          </div>
        </div>

        {/* FAQs Section */}
        <div className="space-y-6">
          <h2 className="font-serif text-2xl font-bold text-brand-black border-b border-brand-border pb-3">
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <div key={i} className="p-5 border border-brand-border bg-white shadow-subtle">
                <h4 className="text-xs font-bold text-brand-black mb-2">{faq.q}</h4>
                <p className="text-xs text-neutral-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
