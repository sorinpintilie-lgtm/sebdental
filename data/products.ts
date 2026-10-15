import type { Product } from "@/lib/types";
import generatedProducts from "@/data/store-products.generated.json";

// The generated JSON is validated by scripts/normalize_products against the Product contract.
export const products: Product[] = generatedProducts as unknown as Product[];

const bySlug = new Map(products.map((p) => [p.slug, p]));

export const getProductBySlug = (slug: string) => bySlug.get(slug);
