/** FG = turbină, RA = contraunghi, HP = piesă de mână, UM = fără tijă (montare pe mandrin). */
export type ShankType = "FG" | "RA" | "HP" | "UM" | "CAD/CAM" | "Accesoriu" | (string & {});

export type MaterialType =
  | "Diamant"
  | "Carbid"
  | "Ceramică"
  | "Silicon / polisher"
  | "Mandrin / accesoriu"
  | "Oțel"
  | "Nespecificat"
  | (string & {});

export type StockStatus = "in_stock" | "low_stock" | "backorder";

/** Fixed navigation categories. Every product carries exactly one. */
export const PRODUCT_CATEGORIES = [
  "Freze diamantate",
  "Freze carbid",
  "Freze chirurgie",
  "Freze CAD/CAM",
  "Discuri",
  "Lustruire și polipanți",
  "Perii și profilaxie",
  "Mandrine și accesorii",
  "Altele",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** The store sells two ACURATA lines only. Every product belongs to exactly one. */
export const PRODUCT_LINES = ["Cabinet", "Laborator"] as const;
export type ProductLine = (typeof PRODUCT_LINES)[number];

export interface Brand {
  id: string;
  slug: string;
  name: string;
  origin: string;
  short: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  /** Local path under /public, or "" when no image exists. */
  image: string;
  colorCode: string;
  /** Price in lei. null = no price in any source list, shown as "Preț la cerere". */
  priceLei: number | null;
  brand: string;
  sku: string;
  isoCode: string;
  shank: ShankType;
  material: MaterialType;
  category: ProductCategory;
  /** ACURATA Cabinet or ACURATA Laborator. */
  line: ProductLine;
  application: string[];
  grit: string;
  shape: string;
  diameterMm: number | null;
  recommendedRpm: string | null;
  coating?: string | null;
  stockStatus: StockStatus;
  isNew: boolean;
  isBestseller: boolean;
  rating: number | null;
  reviewCount: number;
  bulletsShort: string[];
  specs: Record<string, string>;
  warnings: string[];
  variantFamilyCode?: string;
  variantCodes?: string[];
  catalogSource?: string;
  /** Products that are the same instrument in another shank / grit / size share a familyId. */
  familyId?: string;
  /** Family name without variant attributes, used on listing cards. */
  familyName?: string;
  /** Working/overall length variant, e.g. "L", "XL", "scurt". */
  lengthLabel?: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  sections: {
    heading: string;
    bullets: string[];
  }[];
}
