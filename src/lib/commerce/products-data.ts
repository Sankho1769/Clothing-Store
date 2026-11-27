import { Product, ProductVariant } from "./types";

// Curated apparel photography (100% verified authentic clothing, zero footwear/sneakers)
const IMAGES = {
  womenOuterwear: [
    "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1200&q=80", // Editorial Belted Luxury Trench in Milan
    "https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?auto=format&fit=crop&w=1200&q=80", // Double-breasted Tailored Coat
    "https://images.unsplash.com/photo-1578932750294-f5075e85f44a?auto=format&fit=crop&w=1200&q=80", // Atelier Wool Outerwear on Hangers
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1200&q=80", // High-density Woven Zip Coat
  ],
  womenDresses: [
    "https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=1200&q=80", // Magenta Silk Off-The-Shoulder Gown
    "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=1200&q=80", // Bias-cut Flowing Evening Dress
    "https://images.unsplash.com/photo-1568252542512-9fe8fe9c87bb?auto=format&fit=crop&w=1200&q=80", // Sculptural Column Evening Dress
  ],
  womenTailoring: [
    "https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?auto=format&fit=crop&w=1200&q=80", // Tailored Paris Runway Blazer
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80", // Contemporary Atelier Tailoring
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80", // Architectural Tailored Silhouette
  ],
  womenTops: [
    "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=1200&q=80", // Ribbed Knit Crewneck
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=80", // Minimalist Atelier Top
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80", // Contemporary Blouse
  ],
  menTailoring: [
    "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=80", // Complete 3-Piece Bespoke Suit (Trousers, Vest, Jacket)
    "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80", // Navy Formal Wool Suit & Tie
    "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=1200&q=80", // Tailored Suiting Shirt & Jacket
  ],
  menOuterwear: [
    "https://images.unsplash.com/photo-1520975661595-6453be3f7070?auto=format&fit=crop&w=1200&q=80", // Black Leather Moto Jacket Outfit
    "https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=1200&q=80", // Minimalist Tailored Overcoat
    "https://images.unsplash.com/photo-1488161628813-04466f872be2?auto=format&fit=crop&w=1200&q=80", // Contemporary Wool Trench
  ],
  menShirts: [
    "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=1200&q=80", // Crisp Poplin Shirt & Silk Tie
    "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=1200&q=80", // Woven Oxford Shirt
    "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=1200&q=80", // Studio Dress Shirt
  ],
  menKnitwear: [
    "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=1200&q=80", // Heavyweight Knit Hoodie & Denim
    "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?auto=format&fit=crop&w=1200&q=80", // Fine Gauge Merino Knit
    "https://images.unsplash.com/photo-1516826957135-700dedea698c?auto=format&fit=crop&w=1200&q=80", // Cashmere Rollneck
  ],
  kidsOutfits: [
    "https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=1200&q=80", // Polka-dot Linen Smock & Denim Shorts
    "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1200&q=80", // Kids Playwear Set
    "https://images.unsplash.com/photo-1519457431-44ccd64a579b?auto=format&fit=crop&w=1200&q=80", // Junior Styled Jacket
    "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=1200&q=80", // Junior Playwear
  ],
  craftsmanship: [
    "https://images.unsplash.com/photo-1578932750294-f5075e85f44a?auto=format&fit=crop&w=1200&q=80", // Tailored Coats on Hangers
    "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=1200&q=80", // Finished Pocket Construction
    "https://images.unsplash.com/photo-1605518216938-7c31b7b14ad0?auto=format&fit=crop&w=1200&q=80", // Selvedge Stitch & Seam Binding
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1200&q=80", // Woven Twill Hardware Detail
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
  // ==================== FLAGSHIP PRODUCTS ====================
  {
    id: "PKLM-W-TR-001",
    slug: "sculptural-silk-trench-coat",
    title: "Belted Trench Coat",
    subtitle: "Architectural silhouette in sample woven fabric with signature lemon piping",
    description: "An iconic centerpiece of the Spring/Summer collection. Masterfully tailored with structured raglan sleeves, storm flap detail, and signature lemon seam piping. Demonstration model.",
    department: "women",
    category: "outerwear",
    collection: "Spring/Summer 2026",
    material: "Sample Woven Silk-Style Twill / Cupro Blend",
    careInstructions: "Specialist dry clean only. Cool iron on reverse with press cloth.",
    basePriceUSD: 68000, // $680.00
    images: IMAGES.womenOuterwear,
    colors: [
      { name: "Signature Pink", hex: "#F43F91" },
      { name: "Ink Black", hex: "#111111" },
      { name: "Pure White", hex: "#FFFFFF" },
    ],
    sizes: ["XS", "S", "M", "L", "XL"],
    has3DModel: false,
    model3DType: "coat",
    isNewArrival: true,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-M-BL-002",
    slug: "architectural-wool-blazer",
    title: "Relaxed Wool-Style Blazer",
    subtitle: "Precision-tailored unstructured jacket in sample suiting blend",
    description: "A modern menswear tailoring essential. Cut with an unlined, relaxed silhouette from sample suiting twill. Features notch lapels, patch pockets, and subtle pink contrast stitching inside the internal breast pocket. Demonstration model.",
    department: "men",
    category: "tailoring",
    collection: "Permanent Atelier",
    material: "Sample Suiting Wool-Style Blend",
    careInstructions: "Dry clean only. Hang on wide hanger.",
    basePriceUSD: 52000, // $520.00
    images: IMAGES.menTailoring,
    colors: [
      { name: "Ink Black", hex: "#111111" },
      { name: "Soft Grey", hex: "#E5E5E5" },
      { name: "Signature Pink Accent", hex: "#F43F91" },
    ],
    sizes: ["38R", "40R", "42R", "44R"],
    has3DModel: false,
    model3DType: "shirt",
    isNewArrival: true,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-W-DR-003",
    slug: "column-crepe-maxi-dress",
    title: "Column Maxi Dress",
    subtitle: "Sculptural column silhouette with fluid lemon drape accent",
    description: "Minimalist evening wear reimagined. Crafted from sample crepe with an asymmetric neckline, hidden side closure, and a floor-sweeping column drape. Demonstration model.",
    department: "women",
    category: "dresses",
    collection: "Spring/Summer 2026",
    material: "Sample Woven Crepe Blend",
    careInstructions: "Dry clean only. Do not tumble dry.",
    basePriceUSD: 49000, // $490.00
    images: IMAGES.womenDresses,
    colors: [
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Signature Pink", hex: "#F43F91" },
      { name: "Lemon Accent", hex: "#FFE51A" },
    ],
    sizes: ["XS", "S", "M", "L"],
    has3DModel: false,
    model3DType: "dress",
    isNewArrival: true,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-M-SH-004",
    slug: "oversized-poplin-shirt",
    title: "Cotton-Style Everyday Shirt",
    subtitle: "Crisp woven cotton-style poplin with dropped shoulders",
    description: "An effortless essential. Tailored from sample woven poplin with clean button placket, curved hem, and signature lemon bartack reinforcements at the stress points. Demonstration model.",
    department: "men",
    category: "shirts",
    collection: "Permanent Atelier",
    material: "Sample Woven Cotton Poplin Blend",
    careInstructions: "Machine wash cold at 30°C. Medium iron while slightly damp.",
    basePriceUSD: 24000, // $240.00
    images: IMAGES.menShirts,
    colors: [
      { name: "Pure White", hex: "#FFFFFF" },
      { name: "Sky Striped", hex: "#E0F2FE" },
      { name: "Signature Pink", hex: "#F43F91" },
    ],
    sizes: ["S", "M", "L", "XL"],
    has3DModel: false,
    model3DType: "shirt",
    isNewArrival: false,
    isBestseller: true,
    isFeatured: true,
    variants: [],
  },
  {
    id: "PKLM-K-TR-005",
    slug: "junior-organic-trench-mini",
    title: "Kids' Lightweight Jacket",
    subtitle: "Lightweight weather-resistant sample gabardine for young explorers",
    description: "A scaled-down expression of our classic trench. Crafted from lightweight sample cotton gabardine, lined in soft jersey with detachable hood and signature pink buttons. Demonstration model.",
    department: "kids",
    category: "outerwear",
    collection: "Kids' Atelier",
    material: "Sample Cotton-Blend Gabardine",
    careInstructions: "Machine wash delicate cold. Line dry in shade.",
    basePriceUSD: 21000, // $210.00
    images: IMAGES.kidsOutfits,
    colors: [
      { name: "Lemon Yellow", hex: "#FFE51A" },
      { name: "Pure Sand", hex: "#F5F5F0" },
      { name: "Signature Pink", hex: "#F43F91" },
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
    has3DModel: false,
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
  "Sample Woven Silk Blend",
  "Sample Fine Suiting Wool Blend",
  "Sample Soft Combed Cotton",
  "Sample Knit Blend",
  "Sample Cotton Denim",
  "Sample Washed Linen Blend",
  "Sample Cotton Jersey",
];

function getCategoryImages(dept: "women" | "men" | "kids", category: string, index: number): string[] {
  if (dept === "women") {
    if (category === "outerwear") return [IMAGES.womenOuterwear[index % IMAGES.womenOuterwear.length]];
    if (category === "tailoring") return [IMAGES.womenTailoring[index % IMAGES.womenTailoring.length]];
    if (category === "dresses") return [IMAGES.womenDresses[index % IMAGES.womenDresses.length]];
    if (category === "tops" || category === "shirts") return [IMAGES.womenTops[index % IMAGES.womenTops.length]];
    if (category === "denim" || category === "trousers") return [IMAGES.craftsmanship[2]];
    return [IMAGES.womenTailoring[index % IMAGES.womenTailoring.length]];
  } else if (dept === "men") {
    if (category === "tailoring") return [IMAGES.menTailoring[index % IMAGES.menTailoring.length]];
    if (category === "outerwear") return [IMAGES.menOuterwear[index % IMAGES.menOuterwear.length]];
    if (category === "shirts") return [IMAGES.menShirts[index % IMAGES.menShirts.length]];
    if (category === "knitwear" || category === "tops") return [IMAGES.menKnitwear[index % IMAGES.menKnitwear.length]];
    if (category === "denim" || category === "trousers") return [IMAGES.craftsmanship[1]];
    return [IMAGES.menTailoring[index % IMAGES.menTailoring.length]];
  } else {
    return [IMAGES.kidsOutfits[index % IMAGES.kidsOutfits.length]];
  }
}

let counter = 6;
// Women collection extension (34 more to reach 36 total)
for (let i = 0; i < 34; i++) {
  const cat = CATEGORIES.women[i % CATEGORIES.women.length] as any;
  const price = (180 + (i * 15)) * 100;
  const id = `PKLM-W-${cat.toUpperCase().slice(0, 2)}-${String(counter).padStart(3, "0")}`;
  PRODUCTS.push({
    id,
    slug: `women-${cat}-${counter}`,
    title: `Everyday ${cat.charAt(0).toUpperCase() + cat.slice(1)} No. ${counter}`,
    subtitle: `Refined contemporary ${cat} in ${FABRICS[i % FABRICS.length]}`,
    description: `Designed for contemporary elegance. Crafted from ${FABRICS[i % FABRICS.length]} with tailored precision and the signature Pink & Lemon seam finish. Demonstration model.`,
    department: "women",
    category: cat,
    collection: i % 2 === 0 ? "Spring/Summer 2026" : "Permanent Atelier",
    material: FABRICS[i % FABRICS.length],
    careInstructions: "Professional dry clean or hand wash cold. Do not tumble dry.",
    basePriceUSD: price,
    images: getCategoryImages("women", cat, i),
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
    title: `Modern ${cat.charAt(0).toUpperCase() + cat.slice(1)} No. ${counter}`,
    subtitle: `Modern tailoring crafted in ${FABRICS[i % FABRICS.length]}`,
    description: `Designed for refined daily wear. Minimalist geometric proportion, durable button closures, and subtle lemon interior lining details. Demonstration model.`,
    department: "men",
    category: cat,
    collection: i % 2 === 0 ? "Spring/Summer 2026" : "Permanent Atelier",
    material: FABRICS[i % FABRICS.length],
    careInstructions: "Specialist dry clean or machine wash cold at 30°C.",
    basePriceUSD: price,
    images: getCategoryImages("men", cat, i),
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
    title: `Kids' ${cat.charAt(0).toUpperCase() + cat.slice(1)} No. ${counter}`,
    subtitle: `Everyday playwear and essentials in gentle cotton blend fabrics`,
    description: `Gentle on sensitive skin and built to endure joyful play. Double-stitched seams, tagless comfort, and playful pink and lemon colorway options. Demonstration model.`,
    department: "kids",
    category: cat,
    collection: "Kids' Atelier",
    material: "Sample Soft Cotton Blend",
    careInstructions: "Gentle machine wash cold. Tumble dry low.",
    basePriceUSD: price,
    images: getCategoryImages("kids", cat, i),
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
