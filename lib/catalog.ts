// Server-side catalog queries (filters, facets, brands, variants).
import { products } from "@/data/products";
import { brandInfo } from "@/data/brands";
import { PRODUCT_CATEGORIES, type Brand, type Product } from "@/lib/types";
import { productMatchesQuery, scoreProductSearch } from "@/lib/search";
import { displayName, formatMm, isKnown, shankLabel, slugify } from "@/lib/catalog-shared";

export { isKnown, shankLabel, slugify, formatMm, displayName, SHANK_LABELS } from "@/lib/catalog-shared";

export const PAGE_SIZE = 24;

export interface CatalogBrand extends Brand {
  count: number;
}

export function getBrands(): CatalogBrand[] {
  const counts = new Map<string, number>();
  for (const p of products) {
    if (!isKnown(p.brand)) continue;
    counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => {
      const info = brandInfo.find((b) => b.name.toLowerCase() === name.toLowerCase());
      return {
        id: info?.id ?? slugify(name),
        slug: info?.slug ?? slugify(name),
        name,
        origin: info?.origin ?? "",
        short: info?.short ?? `Produse ${name} disponibile în catalog.`,
        count,
      };
    })
    .sort((a, b) => b.count - a.count);
}

export function getBrandBySlug(slug: string) {
  return getBrands().find((b) => b.slug === slug);
}

export function getCategories() {
  return PRODUCT_CATEGORIES.map((name) => {
    const list = products.filter((p) => p.category === name);
    const sample = list.find((p) => p.image && p.isBestseller) ?? list.find((p) => p.image);
    return { name, slug: slugify(name), count: list.length, image: sample?.image ?? "" };
  }).filter((c) => c.count > 0);
}

export function categoryBySlug(slug: string) {
  return PRODUCT_CATEGORIES.find((c) => slugify(c) === slug);
}

// ─── Listing filters ─────────────────────────────────────────────────────────
export interface ListingParams {
  q?: string;
  categorie?: string;
  brand?: string;
  compat?: string;
  material?: string;
  granulatie?: string;
  diametru?: string;
  aplicatie?: string;
  pret?: string; // "cu-pret" | "la-cerere"
  sort?: string;
  pagina?: string;
}

export const FILTER_KEYS = [
  "categorie",
  "brand",
  "compat",
  "material",
  "granulatie",
  "diametru",
  "aplicatie",
  "pret",
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export const FILTER_LABELS: Record<FilterKey, string> = {
  categorie: "Categorie",
  brand: "Producător",
  compat: "Tijă",
  material: "Material",
  granulatie: "Granulație",
  diametru: "Diametru",
  aplicatie: "Aplicație",
  pret: "Preț",
};

const diaKey = (d: number | null) => (d == null ? "" : d.toFixed(1));

function facetValue(p: Product, key: FilterKey): string[] {
  switch (key) {
    case "categorie":
      return [slugify(p.category ?? "Altele")];
    case "brand":
      return isKnown(p.brand) ? [p.brand] : [];
    case "compat":
      return p.shank ? [p.shank] : [];
    case "material":
      return isKnown(p.material) ? [p.material] : [];
    case "granulatie":
      return isKnown(p.grit) ? [p.grit] : [];
    case "diametru":
      return p.diameterMm != null ? [diaKey(p.diameterMm)] : [];
    case "aplicatie":
      return p.application ?? [];
    case "pret":
      return [p.priceLei != null ? "cu-pret" : "la-cerere"];
  }
}

function matches(p: Product, params: ListingParams, skip?: FilterKey): boolean {
  for (const key of FILTER_KEYS) {
    if (key === skip) continue;
    const want = params[key];
    if (!want) continue;
    if (!facetValue(p, key).includes(want)) return false;
  }
  if (params.q && !productMatchesQuery(p, params.q)) return false;
  return true;
}

export interface Facet {
  key: FilterKey;
  label: string;
  options: { value: string; label: string; count: number }[];
}

function optionLabel(key: FilterKey, value: string): string {
  if (key === "categorie") return PRODUCT_CATEGORIES.find((c) => slugify(c) === value) ?? value;
  if (key === "compat") return shankLabel(value);
  if (key === "diametru") return `Ø ${value.replace(".", ",")} mm`;
  if (key === "pret") return value === "cu-pret" ? "Cu preț afișat" : "Preț la cerere";
  return value;
}

export function queryCatalog(params: ListingParams) {
  const q = (params.q ?? "").trim();
  let list = products.filter((p) => matches(p, params));

  const sort = params.sort ?? "relevanta";
  if (sort === "pret-mic" || sort === "pret-mare") {
    const dir = sort === "pret-mic" ? 1 : -1;
    list = [...list].sort((a, b) => {
      if (a.priceLei == null) return 1;
      if (b.priceLei == null) return -1;
      return (a.priceLei - b.priceLei) * dir;
    });
  } else if (sort === "cod") {
    list = [...list].sort((a, b) => a.sku.localeCompare(b.sku, "ro", { numeric: true }));
  } else {
    list = [...list].sort((a, b) => {
      const d = scoreProductSearch(b, q) - scoreProductSearch(a, q);
      if (d) return d;
      if (!!b.image !== !!a.image) return b.image ? 1 : -1;
      return a.sku.localeCompare(b.sku, "ro", { numeric: true });
    });
  }

  const facets: Facet[] = FILTER_KEYS.map((key) => {
    // Count families, not individual codes, so the numbers match the cards shown.
    const counts = new Map<string, Set<string>>();
    for (const p of products) {
      if (!matches(p, params, key)) continue;
      const fk = familyKey(p);
      for (const v of facetValue(p, key)) {
        const set = counts.get(v) ?? new Set<string>();
        set.add(fk);
        counts.set(v, set);
      }
    }
    let options = [...counts.entries()].map(([value, set]) => ({ value, label: optionLabel(key, value), count: set.size }));
    if (key === "diametru") options.sort((a, b) => Number(a.value) - Number(b.value));
    else if (key === "categorie")
      options.sort(
        (a, b) =>
          PRODUCT_CATEGORIES.indexOf(a.label as never) - PRODUCT_CATEGORIES.indexOf(b.label as never),
      );
    else if (key === "granulatie") options.sort((a, b) => orderOf(GRIT_ORDER, a.value) - orderOf(GRIT_ORDER, b.value));
    else options.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ro"));
    if (params[key] && !options.some((o) => o.value === params[key])) {
      options = [{ value: params[key]!, label: optionLabel(key, params[key]!), count: 0 }, ...options];
    }
    return { key, label: FILTER_LABELS[key], options };
  }).filter((f) => f.options.length > 1 || params[f.key]);

  // One card per family: the first (best ranked) matching variant represents it.
  const groups = new Map<string, Product[]>();
  for (const p of list) {
    const k = familyKey(p);
    const g = groups.get(k);
    if (g) g.push(p);
    else groups.set(k, [p]);
  }
  const all: ListingItem[] = [...groups.values()].map((matching) => toListingItem(matching[0], matching));

  const total = all.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(params.pagina ?? "1", 10) || 1));
  const items = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return { items, total, productTotal: list.length, page, pages, facets };
}

export function listingHref(params: ListingParams, patch: Partial<ListingParams>): string {
  const merged: ListingParams = { ...params, ...patch };
  if (!("pagina" in patch)) delete merged.pagina;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v && !(k === "sort" && v === "relevanta") && !(k === "pagina" && v === "1")) sp.set(k, v);
  }
  const s = sp.toString();
  return s ? `/produse?${s}` : "/produse";
}

// ─── Product families ────────────────────────────────────────────────────────
const SHANK_ORDER = ["FG", "RA", "HP", "UM", "CAD/CAM", "Accesoriu"];
export const GRIT_ORDER = ["Ultrafină", "Extrafină", "Superfină", "Fină", "Medie", "Grosieră", "Super grosieră"];
function orderOf(list: string[], v: string): number {
  const i = list.indexOf(v);
  return i === -1 ? list.length : i;
}

/** Variants of the same instrument (other shank / grit / size / length) share this key. */
export function familyKey(p: Product): string {
  if (p.familyId) return p.familyId;
  const g = p.sku.trim().split(/\s+/);
  if (g.length !== 5) return p.id;
  // ISO 6360 fallback. For burs (steel 3xx, carbide 5xx, diamond 8xx) group 4 is the grit/cut,
  // a real variant axis, so the family is brand + material + shape. For brushes, polishers
  // and abrasives group 4 describes the product type, so it stays part of the family.
  const bur = /^[358]/.test(g[0]);
  return bur ? `${p.brand}|${g[0]}|${g[2]}` : `${p.brand}|${g[0]}|${g[2]}|${g[3]}`;
}

export function compareVariants(a: Product, b: Product): number {
  return (
    orderOf(SHANK_ORDER, a.shank) - orderOf(SHANK_ORDER, b.shank) ||
    (a.lengthLabel ?? "").localeCompare(b.lengthLabel ?? "", "ro") ||
    orderOf(GRIT_ORDER, a.grit) - orderOf(GRIT_ORDER, b.grit) ||
    (a.diameterMm ?? 0) - (b.diameterMm ?? 0) ||
    a.sku.localeCompare(b.sku, "ro", { numeric: true })
  );
}

let familyIndex: Map<string, Product[]> | null = null;
function families(): Map<string, Product[]> {
  if (familyIndex) return familyIndex;
  const m = new Map<string, Product[]>();
  for (const p of products) {
    const k = familyKey(p);
    const list = m.get(k);
    if (list) list.push(p);
    else m.set(k, [p]);
  }
  for (const list of m.values()) list.sort(compareVariants);
  familyIndex = m;
  return m;
}

export function getFamily(p: Product): Product[] {
  return families().get(familyKey(p)) ?? [p];
}

export const familyCount = () => families().size;

/** Name for a listing card: the family name when it groups several variants. */
export function familyTitle(p: Product): string {
  if (getFamily(p).length > 1 && p.familyName) return p.familyName;
  return displayName(p.name, p.sku);
}

export interface ListingItem {
  product: Product;
  /** variants in the whole family */
  familySize: number;
  /** variants matching the current filters */
  matching: number;
  minPrice: number | null;
  maxPrice: number | null;
  shanks: string[];
}

export function toListingItem(rep: Product, matching?: Product[]): ListingItem {
  const fam = getFamily(rep);
  const pool = matching ?? fam;
  const prices = pool.map((p) => p.priceLei).filter((v): v is number => v != null);
  return {
    product: rep,
    familySize: fam.length,
    matching: pool.length,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    shanks: [...new Set(fam.map((p) => p.shank).filter(Boolean))].sort(
      (a, b) => orderOf(SHANK_ORDER, a) - orderOf(SHANK_ORDER, b),
    ),
  };
}

type AxisKey = "shank" | "lengthLabel" | "grit" | "diameter" | "code";
const AXES: { key: AxisKey; label: string; get: (p: Product) => string; fmt: (v: string) => string }[] = [
  { key: "shank", label: "Tijă", get: (p) => p.shank ?? "", fmt: (v) => v },
  { key: "lengthLabel", label: "Lungime", get: (p) => p.lengthLabel ?? "", fmt: (v) => v },
  { key: "grit", label: "Granulație", get: (p) => (isKnown(p.grit) ? p.grit : ""), fmt: (v) => v },
  {
    key: "diameter",
    label: "Diametru",
    get: (p) => (p.diameterMm != null ? String(p.diameterMm) : ""),
    fmt: (v) => formatMm(Number(v)),
  },
];

export interface VariantOption {
  value: string;
  /** short attribute summary shown next to a code (code picker only) */
  hint?: string;
  label: string;
  slug: string;
  current: boolean;
  /** true when the option keeps every other current choice (otherwise it jumps to the closest variant) */
  exact: boolean;
}

export interface VariantAxis {
  key: AxisKey;
  label: string;
  options: VariantOption[];
}

/**
 * Picker axes for a product page. Each option links to the variant that keeps every other
 * choice the same; when that exact combination doesn't exist, to the closest one.
 */
export function getVariantAxes(p: Product): VariantAxis[] {
  const fam = getFamily(p);
  if (fam.length < 2) return [];

  // If shank/length/grit/diameter can't tell every variant apart (or this variant lacks a
  // value on one of them), a per-attribute picker would hide codes: list the codes instead.
  const used = AXES.filter((ax) => new Set(fam.map(ax.get).filter(Boolean)).size > 1);
  const signature = (x: Product) => used.map((ax) => ax.get(x)).join("|");
  const distinct = new Set(fam.map(signature)).size === fam.length;
  const complete = used.length > 0 && fam.every((x) => used.every((ax) => ax.get(x) !== ""));
  if (!distinct || !complete) {
    return [
      {
        key: "code",
        label: "Cod",
        options: fam.map((x) => ({
          value: x.sku,
          label: x.sku,
          hint: [x.shank, formatMm(x.diameterMm), isKnown(x.grit) ? x.grit : "", x.lengthLabel ?? ""].filter(Boolean).join(", "),
          slug: x.slug,
          current: x.id === p.id,
          exact: true,
        })),
      },
    ];
  }

  const out: VariantAxis[] = [];
  for (const ax of AXES) {
    const values = [...new Set(fam.map(ax.get).filter(Boolean))];
    if (values.length < 2) continue;
    if (ax.key === "diameter") values.sort((a, b) => Number(a) - Number(b));
    else if (ax.key === "grit") values.sort((a, b) => orderOf(GRIT_ORDER, a) - orderOf(GRIT_ORDER, b));
    const others = AXES.filter((o) => o.key !== ax.key);
    const closeness = (x: Product) => others.filter((o) => o.get(x) === o.get(p)).length;
    out.push({
      key: ax.key,
      label: ax.label,
      options: values.map((v) => {
        const withValue = fam.filter((x) => ax.get(x) === v);
        const exact = withValue.find((x) => others.every((o) => o.get(x) === o.get(p)));
        const target = exact ?? [...withValue].sort((a, b) => closeness(b) - closeness(a))[0];
        return { value: v, label: ax.fmt(v), slug: target.slug, current: ax.get(p) === v, exact: Boolean(exact) };
      }),
    });
  }
  return out;
}

// ─── Product page helpers ────────────────────────────────────────────────────
export function getRelated(p: Product, limit = 4): Product[] {
  const own = familyKey(p);
  const seen = new Set<string>([own]);
  return products
    .filter((x) => x.category === p.category && familyKey(x) !== own)
    .map((x) => ({
      x,
      score:
        (x.brand === p.brand ? 3 : 0) +
        (x.shank === p.shank ? 2 : 0) +
        (x.shape === p.shape ? 2 : 0) +
        (x.image ? 1 : 0) +
        (x.priceLei != null ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .filter(({ x }) => {
      const k = familyKey(x);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit)
    .map(({ x }) => x);
}

export function getFeatured(limit = 8): Product[] {
  const usable = (p: Product) => Boolean(p.image && p.priceLei != null);
  const seenFamily = new Set<string>();
  const seenCat = new Set<string>();
  const out: Product[] = [];
  const take = (p: Product, varyCategory: boolean) => {
    const k = familyKey(p);
    if (!usable(p) || seenFamily.has(k) || out.length >= limit) return;
    if (varyCategory && seenCat.has(p.category + p.brand)) return;
    seenFamily.add(k);
    seenCat.add(p.category + p.brand);
    out.push(p);
  };
  const best = products.filter((p) => p.isBestseller);
  best.forEach((p) => take(p, true));
  best.forEach((p) => take(p, false));
  products.forEach((p) => take(p, true));
  products.forEach((p) => take(p, false));
  return out;
}

export const catalogStats = () => ({
  products: products.length,
  families: familyCount(),
  priced: products.filter((p) => p.priceLei != null).length,
  brands: getBrands().length,
  categories: getCategories().length,
});
