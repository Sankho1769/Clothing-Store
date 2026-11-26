import { notFound } from "next/navigation";
import { PRODUCTS } from "@/lib/commerce/products-data";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductDetailClient } from "./ProductDetailClient";
import { ProductJsonLd } from "@/components/seo/JsonLd";
import type { Metadata } from "next";

export function generateStaticParams() {
  return PRODUCTS.map((product) => ({
    slug: product.slug,
  }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const product = CommerceService.getProductBySlug(params.slug);
  if (!product) return { title: "Product Not Found | PINK & LEMON" };

  return {
    title: `${product.title} | PINK & LEMON`,
    description: product.subtitle,
    openGraph: {
      title: `${product.title} | PINK & LEMON`,
      description: product.description,
      images: [product.images[0]],
    },
  };
}

export default function ProductPage({ params }: { params: { slug: string } }) {
  const product = CommerceService.getProductBySlug(params.slug);
  if (!product) notFound();

  return (
    <>
      <ProductJsonLd product={product} />
      <ProductDetailClient product={product} />
    </>
  );
}
