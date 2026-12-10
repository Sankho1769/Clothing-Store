import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/checkout/", "/account/", "/bag/", "/wishlist/", "/dev-garments/", "/api/"],
    },
    sitemap: "https://zequee.fashion/sitemap.xml",
  };
}
