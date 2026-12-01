import { notFound } from "next/navigation";
import { PRODUCTS } from "@/lib/commerce/products-data";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { ProductDetailClient } from "./ProductDetailClient";
import { ProductJsonLd } from "@/components/seo/JsonLd";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return PRODUCTS.map((product) => ({
    slug: product.slug,
  }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const product = await ProductRepository.getProductBySlug(params.slug);
  if (!product) return { title: "Product Not Found | Zequee" };

  return {
    title: `${product.title} | Zequee`,
    description: product.subtitle,
    openGraph: {
      title: `${product.title} | Zequee`,
      description: product.description,
      images: [product.images[0]],
    },
  };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await ProductRepository.getProductBySlug(params.slug);
  if (!product) notFound();

  return (
    <>
      <ProductJsonLd product={product} />
      <ProductDetailClient product={product} />
    </>
  );
}
