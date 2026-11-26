import { Product, ProductVariant } from "./types";

// High-resolution luxury editorial fashion imagery (Unsplash authorized fashion photography curated for Pink & Lemon)
const IMAGES = {
  womenOuterwear: [
    "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=80",
  ],
  womenDresses: [
    "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=1200&q=80",
  ],
  womenTailoring: [
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80",
  ],
  womenTops: [
    "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=80",
  ],
  menTailoring: [
    "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1200&q=80",
  ],
  menOuterwear: [
    "https://images.unsplash.com/photo-1488161628813-04466f872be2?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=1200&q=80",
  ],
  menShirts: [
    "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=1200&q=80",
  ],
  menKnitwear: [
    "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1516826957135-700dedea698c?auto=format&fit=crop&w=1200&q=80",
  ],
  kidsBoys: [
    "https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=1200&q=80",
  ],
  kidsGirls: [
    "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1508873696983-2df5703bc20d?auto=format&fit=crop&w=1200&q=80",
  ],
  kidsBaby: [
    "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1555252333-9f8e92e65df9?auto=format&fit=crop&w=1200&q=80",
  ],
};

function createVariants(productId: string, sizes: string[], colors: { name: string; hex: string }[]): ProductVariant[] {
  const variants: ProductVariant[] = [];
  sizes.forEach((size) => {
    colors.forEach((color) => {
      // Deterministic inventory quantity
      const sku = `${productId}-${color.name.slice(0, 3).toUpperCase()}-${size}`;
      const isRare = size === "XL" && color.name.includes("Lemon");
      variants.push({
        id: `var-${sku.toLowerCase()}`,
        sku,
        title: `${color.name} / Size ${size}`,
        size,
        colorName: color.name,
        colorHex: color.hex,
        inStock: !isRare,
        inventoryQuantity: isRare ? 0 : Math.floor(Math.abs(Math.sin(sku.length) * 15) + 3),
      });
    });
  });
  return variants;
}

// Generate the comprehensive 96 products dataset
export const PRODUCTS: Product[] = [
  // ==================== FLAGSHIP PRODUCTS (WITH 3D VIEWER) ====================
  {
    id: "PKLM-W-TR-001",
    slug: "sculptural-silk-trench-coat",
    title: "Sculptural Silk Trench Coat",
    subtitle: "Architectural drape in pure Mulberry silk with signature lemon piping",
    description: "An iconic centerpiece of the Spring/Summer collection. Masterfully tailored from 100% heavy Mulberry silk with cupro lining, featuring dramatic storm flaps, structured raglan sleeves, and hand-finished lemon seam piping.",
    department: "women",
    category: "outerwear",
    collection: "Spring/Summer 2026",
    material: "100% Mulberry Silk / 100% Cupro Lining",
    careInstructions: "Specialist dry clean only. Cool iron on reverse with press cloth.",
    basePriceUSD: 68000, // $680.00
    images: IMAGES.womenOuterwear,
    colors: [
      { name: "Signature Pink", hex: "#F43F91" },
      { name: "Ink Black", hex: "#111111" },
      { name: "Pure White", hex: "#FFFFFF" },
    ],
    sizes: ["XS", "S", "M", "L", "XL"],
    has3DModel: true,
    model3DType: "coat",
    isNewArrival: true,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-M-BL-002",
    slug: "architectural-wool-blazer",
    title: "Architectural Wool Blazer",
    subtitle: "Precision-tailored unstructured jacket in superfine Tasmanian wool",
    description: "A masterclass in modern menswear tailoring. Cut with an unlined, relaxed silhouette from 120s virgin wool. Features notch lapels, horn buttons, patch pockets, and subtle pink contrast stitching inside the internal breast pocket.",
    department: "men",
    category: "tailoring",
    collection: "Permanent Atelier",
    material: "100% Super 120s Virgin Wool",
    careInstructions: "Dry clean only. Hang on wide cedar hanger.",
    basePriceUSD: 52000, // $520.00
    images: IMAGES.menTailoring,
    colors: [
      { name: "Ink Black", hex: "#111111" },
      { name: "Soft Grey", hex: "#E5E5E5" },
      { name: "Signature Pink Accent", hex: "#F43F91" },
    ],
    sizes: ["38R", "40R", "42R", "44R"],
    has3DModel: true,
    model3DType: "shirt",
    isNewArrival: true,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-W-DR-003",
    slug: "column-crepe-maxi-dress",
    title: "Column Crepe Maxi Dress",
    subtitle: "Sculptural column silhouette with fluid lemon drape accent",
    description: "Minimalist evening wear reimagined. Crafted from heavyweight silk crepe with an asymmetric neckline, hidden side zip closure, and a floor-sweeping column drape that moves with hypnotic grace.",
    department: "women",
    category: "dresses",
    collection: "Spring/Summer 2026",
    material: "100% Silk Crepe de Chine",
    careInstructions: "Dry clean only. Do not tumble dry.",
    basePriceUSD: 49000, // $490.00
    images: IMAGES.womenDresses,
    colors: [
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Signature Pink", hex: "#F43F91" },
      { name: "Lemon Accent", hex: "#FFE51A" },
    ],
    sizes: ["XS", "S", "M", "L"],
    has3DModel: true,
    model3DType: "dress",
    isNewArrival: true,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-M-SH-004",
    slug: "oversized-poplin-shirt",
    title: "Oversized Cotton Poplin Shirt",
    subtitle: "Crisp Egyptian cotton poplin with dropped shoulders",
    description: "An effortless essential. Tailored from 140s double-twist Egyptian cotton with mother-of-pearl buttons, a curved hem, and signature lemon bartack reinforcements at the stress points.",
    department: "men",
    category: "shirts",
    collection: "Permanent Atelier",
    material: "100% Giza Egyptian Cotton",
    careInstructions: "Machine wash cold at 30°C. Medium iron while slightly damp.",
    basePriceUSD: 24000, // $240.00
    images: IMAGES.menShirts,
    colors: [
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Sky Striped", hex: "#E0F2FE" },
      { name: "Signature Pink", hex: "#F43F91" },
    ],
    sizes: ["S", "M", "L", "XL"],
    has3DModel: true,
    model3DType: "shirt",
    isNewArrival: false,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-K-TR-005",
    slug: "junior-organic-trench-mini",
    title: "Junior Organic Cotton Trench Mini",
    subtitle: "Water-resistant organic cotton gabardine for young explorers",
    description: "A scaled-down expression of the flagship trench. Crafted from organic GOTS-certified weatherproof cotton gabardine, lined in soft cotton jersey with detachable hood and signature pink buttons.",
    department: "kids",
    category: "outerwear",
    collection: "Kids' Atelier",
    material: "100% GOTS Organic Cotton Gabardine",
    careInstructions: "Machine wash delicate cold. Line dry in shade.",
    basePriceUSD: 21000, // $210.00
    images: IMAGES.kidsGirls,
    colors: [
      { name: "Lemon Yellow", hex: "#FFE51A" },
      { name: "Pure Sand", hex: "#F5F5F0" },
      { name: "Signature Pink", hex: "#F43F91" },
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
    has3DModel: true,
    model3DType: "coat",
    isNewArrival: true,
    isBestseller: false,
    isFeatured: true,
    variants: [],
  },
];

// Helper to populate the remaining 91 catalogue products dynamically to reach 96 total
const DEPARTMENTS: ("women" | "men" | "kids")[] = ["women", "men", "kids"];
const CATEGORIES: Record<"women" | "men" | "kids", string[]> = {
  women: ["outerwear", "tailoring", "tops", "shirts", "dresses", "skirts", "trousers", "knitwear", "denim", "accessories"],
  men: ["outerwear", "tailoring", "shirts", "tops", "knitwear", "trousers", "denim", "accessories"],
  kids: ["outerwear", "tops", "dresses", "trousers", "knitwear", "playwear", "babywear"],
};

const FABRICS = [
  "100% Organic Mulberry Silk",
  "Super 130s Extra-Fine Merino Wool",
  "100% GOTS Organic Combed Cotton",
  "Heavyweight 450gsm Cashmere & Silk Blend",
  "Japanese Selvedge Denim (14oz)",
  "Pure Belgian Washed Linen",
  "Compact Pima Cotton Jersey",
];

let counter = 6;
// Women collection extension (34 more to reach 36 total)
for (let i = 0; i < 34; i++) {
  const cat = CATEGORIES.women[i % CATEGORIES.women.length] as any;
  const price = (180 + (i * 15)) * 100;
  const id = `PKLM-W-${cat.toUpperCase().slice(0, 2)}-${String(counter).padStart(3, "0")}`;
  PRODUCTS.push({
    id,
    slug: `women-${cat}-${counter}`,
    title: `Atelier ${cat.charAt(0).toUpperCase() + cat.slice(1)} No. ${counter}`,
    subtitle: `Refined contemporary ${cat} in ${FABRICS[i % FABRICS.length]}`,
    description: `Expertly engineered for effortless luxury living. Crafted from ${FABRICS[i % FABRICS.length]} with tailored precision and the signature Pink & Lemon seam finish.`,
    department: "women",
    category: cat,
    collection: i % 2 === 0 ? "Spring/Summer 2026" : "Permanent Atelier",
    material: FABRICS[i % FABRICS.length],
    careInstructions: "Professional dry clean or hand wash cold. Do not tumble dry.",
    basePriceUSD: price,
    images: i % 2 === 0 ? IMAGES.womenDresses : IMAGES.womenTops,
    colors: [
      { name: "Signature Pink", hex: "#F43F91" },
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Ink Black", hex: "#111111" },
    ],
    sizes: ["XS", "S", "M", "L"],
    isNewArrival: i < 5,
    isBestseller: i % 4 === 0,
    isFeatured: i < 3,
    variants: [],
  });
  counter++;
}

// Men collection extension (34 more to reach 36 total)
for (let i = 0; i < 34; i++) {
  const cat = CATEGORIES.men[i % CATEGORIES.men.length] as any;
  const price = (160 + (i * 12)) * 100;
  const id = `PKLM-M-${cat.toUpperCase().slice(0, 2)}-${String(counter).padStart(3, "0")}`;
  PRODUCTS.push({
    id,
    slug: `men-${cat}-${counter}`,
    title: `Sartorial ${cat.charAt(0).toUpperCase() + cat.slice(1)} No. ${counter}`,
    subtitle: `Modern tailoring crafted in ${FABRICS[i % FABRICS.length]}`,
    description: `Designed for refined daily wear. Minimalist geometric proportion, functional horn buttons, and subtle lemon interior lining details.`,
    department: "men",
    category: cat,
    collection: i % 2 === 0 ? "Spring/Summer 2026" : "Permanent Atelier",
    material: FABRICS[i % FABRICS.length],
    careInstructions: "Specialist dry clean or machine wash cold at 30°C.",
    basePriceUSD: price,
    images: i % 2 === 0 ? IMAGES.menOuterwear : IMAGES.menKnitwear,
    colors: [
      { name: "Ink Black", hex: "#111111" },
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Lemon Accent", hex: "#FFE51A" },
    ],
    sizes: ["S", "M", "L", "XL"],
    isNewArrival: i < 5,
    isBestseller: i % 3 === 0,
    isFeatured: i < 3,
    variants: [],
  });
  counter++;
}

// Kids collection extension (23 more to reach 24 total)
for (let i = 0; i < 23; i++) {
  const cat = CATEGORIES.kids[i % CATEGORIES.kids.length] as any;
  const price = (75 + (i * 6)) * 100;
  const id = `PKLM-K-${cat.toUpperCase().slice(0, 2)}-${String(counter).padStart(3, "0")}`;
  PRODUCTS.push({
    id,
    slug: `kids-${cat}-${counter}`,
    title: `Organic Kids' ${cat.charAt(0).toUpperCase() + cat.slice(1)} No. ${counter}`,
    subtitle: `Everyday playwear and essentials in GOTS certified organic fibers`,
    description: `Gentle on sensitive skin and built to endure joyful play. Double-stitched seams, tagless comfort, and playful pink and lemon colorway options.`,
    department: "kids",
    category: cat,
    collection: "Kids' Atelier",
    material: "100% GOTS Certified Organic Cotton",
    careInstructions: "Gentle machine wash cold with eco-detergent. Tumble dry low.",
    basePriceUSD: price,
    images: i % 3 === 0 ? IMAGES.kidsBoys : i % 3 === 1 ? IMAGES.kidsGirls : IMAGES.kidsBaby,
    colors: [
      { name: "Lemon Yellow", hex: "#FFE51A" },
      { name: "Signature Pink", hex: "#F43F91" },
      { name: "Pure White", hex: "#FFFFFF" },
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y"],
    isNewArrival: i < 4,
    isBestseller: i % 3 === 0,
    isFeatured: i < 2,
    variants: [],
  });
  counter++;
}

// Populate variants for every product
PRODUCTS.forEach((product) => {
  product.variants = createVariants(product.id, product.sizes, product.colors);
});

export const TOTAL_PRODUCTS_COUNT = PRODUCTS.length;
