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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await ProductRepository.getProductBySlug(slug);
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

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await ProductRepository.getProductBySlug(slug);
  if (!product) notFound();

  return (
    <>
      <ProductJsonLd product={product} />
      <ProductDetailClient product={product} />
    </>
  );
}
