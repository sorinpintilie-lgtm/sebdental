import type { Product, ProductLine } from "@/lib/types";
import generatedProducts from "@/data/store-products.generated.json";

// The generated JSON is validated by scripts/normalize_products against the Product contract.
// It holds every catalog that was ever imported; the store sells only two of them:
// ACURATA Cabinet and ACURATA Laborator. Everything else (other brands, the surgery and
// CAD/CAM catalogs) is left out here, so every page, search and checkout sees the same list.
type RawProduct = Omit<Product, "line">;

const LINE_BY_SOURCE: Record<string, ProductLine> = {
  "CABINET (3).pdf": "Cabinet",
  "LABORATOR (2).pdf": "Laborator",
};

function lineOf(p: RawProduct): ProductLine | null {
  if (p.brand !== "ACURATA") return null;
  const source = p.catalogSource ?? "";
  if (LINE_BY_SOURCE[source]) return LINE_BY_SOURCE[source];
  // The ACURATA 2026 price list mixes both lines; its rows are tagged by use.
  if (source === "ACURATA 2026.xlsx") {
    const cab = p.application?.includes("Cabinet");
    const lab = p.application?.includes("Laborator");
    if (cab && lab) return p.shank === "HP" ? "Laborator" : "Cabinet";
    if (cab) return "Cabinet";
    if (lab) return "Laborator";
  }
  return null;
}

export const products: Product[] = (generatedProducts as unknown as RawProduct[]).flatMap((p) => {
  const line = lineOf(p);
  return line ? [{ ...p, line }] : [];
});

const bySlug = new Map(products.map((p) => [p.slug, p]));

export const getProductBySlug = (slug: string) => bySlug.get(slug);
