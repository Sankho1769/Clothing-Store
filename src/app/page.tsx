import React from "react";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { HomeClient } from "@/components/home/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { products } = await ProductRepository.listProducts({ limit: 100 });
  return <HomeClient allProducts={products} />;
}
