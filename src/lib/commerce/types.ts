export type Department = "men" | "women" | "kids";

export type Category = 
  | "outerwear"
  | "tailoring"
  | "tops"
  | "shirts"
  | "dresses"
  | "skirts"
  | "trousers"
  | "knitwear"
  | "denim"
  | "playwear"
  | "babywear"
  | "accessories";

export interface ProductVariant {
  id: string;
  sku: string;
  title: string;
  size: string; // "XS" | "S" | "M" | "L" | "XL" | "XXL" | "2Y" | "4Y" | "6Y" etc.
  colorName: string;
  colorHex: string;
  inStock: boolean;
  inventoryQuantity: number;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  department: Department;
  category: Category;
  collection: string;
  material: string;
  careInstructions: string;
  basePriceUSD: number; // in minor units: cents (e.g. 68000 = $680.00)
  images: string[];
  colors: { name: string; hex: string }[];
  sizes: string[];
  variants: ProductVariant[];
  has3DModel?: boolean;
  model3DType?: "coat" | "dress" | "shirt" | "knit";
  isNewArrival?: boolean;
  isBestseller?: boolean;
  isFeatured?: boolean;
}

export interface Region {
  id: string;
  name: string;
  code: "US" | "GB" | "EU" | "IN" | "JP" | "AE" | "AU" | "CA";
  currency: "USD" | "GBP" | "EUR" | "INR" | "JPY" | "AED" | "AUD" | "CAD";
  symbol: string;
  exchangeRateFromUSD: number;
  taxIncluded: boolean;
  taxRate: number;
  taxLabel: string;
  locale: string;
}

export interface CartItem {
  id: string; // item cart line id
  productId: string;
  productSlug: string;
  productTitle: string;
  productImage: string;
  variantId: string;
  size: string;
  colorName: string;
  colorHex: string;
  unitPriceUSD: number;
  quantity: number;
}

export interface OrderConfirmationData {
  orderId: string;
  idempotencyKey: string;
  customerEmail: string;
  customerName: string;
  shippingAddress: {
    line1: string;
    city: string;
    postalCode: string;
    country: string;
  };
  items: CartItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
  currency: string;
  carrier: string;
  estimatedDelivery: string;
  createdAt: string;
}
