import React from "react";
import { Product } from "@/lib/commerce/types";

interface ProductJsonLdProps {
  product: Product;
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
      name: "Pink & Lemon",
    },
    offers: {
      "@type": "Offer",
      url: `https://pinklemon.fashion/products/${product.slug}`,
      priceCurrency: "USD",
      price: (product.basePriceUSD / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: "Pink & Lemon Flagship Atelier",
      },
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function OrganizationJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Pink & Lemon",
    url: "https://pinklemon.fashion",
    logo: "https://pinklemon.fashion/icons/icon-512.svg",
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
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
