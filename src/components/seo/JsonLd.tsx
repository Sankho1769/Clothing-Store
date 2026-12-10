import React from "react";
import { Product } from "@/lib/commerce/types";

interface ProductJsonLdProps {
  product: Product;
}

function safeJsonLdSerialize(schema: unknown): string {
  return JSON.stringify(schema)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function ProductJsonLd({ product }: ProductJsonLdProps) {
  const schema = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: product.title,
    image: product.images,
    description: product.description,
    sku: product.id,
    brand: {
      "@type": "Brand",
      name: "Zequee",
    },
    offers: {
      "@type": "Offer",
      url: `https://zequee.fashion/products/${product.slug}`,
      priceCurrency: "USD",
      price: (product.basePriceUSD / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: "Zequee Flagship Atelier",
      },
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdSerialize(schema) }}
    />
  );
}

export function OrganizationJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Zequee",
    url: "https://zequee.fashion",
    logo: "https://zequee.fashion/icons/icon-512.svg",
    description: "International direct-to-consumer luxury fashion atelier.",
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+44-20-7946-0912",
      contactType: "customer service",
      availableLanguage: ["English", "French", "Japanese"],
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdSerialize(schema) }}
    />
  );
}
