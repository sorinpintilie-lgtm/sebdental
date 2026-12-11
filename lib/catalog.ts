// Server-side catalog queries (lines, categories, variants).
import { products } from "@/data/products";
import { PRODUCT_CATEGORIES, PRODUCT_LINES, type Product, type ProductLine } from "@/lib/types";
import { productMatchesQuery, scoreProductSearch } from "@/lib/search";
import { displayName, formatMm, isKnown, shankLabel, slugify } from "@/lib/catalog-shared";

export { isKnown, shankLabel, slugify, formatMm, displayName, SHANK_LABELS } from "@/lib/catalog-shared";

export const PAGE_SIZE = 24;

// ─── Lines: ACURATA Cabinet and ACURATA Laborator ────────────────────────────
export const LINE_INFO: Record<ProductLine, { title: string; blurb: string; picks: { sku: string; h: number }[] }> = {
  Cabinet: {
    title: "ACURATA Cabinet",
    blurb: "Pentru cabinetul stomatologic: freze diamantate și carbid pentru turbină și contraunghi, freze chirurgicale, polipanți și perii de profilaxie.",
    picks: [
      { sku: "800 314 278 514 020", h: 1100 },
      { sku: "500 204 001 071 023", h: 1100 },
      { sku: "800 314 167 514 011", h: 1100 },
      { sku: "806 313 249 524 012", h: 1100 },
    ],
  },
  Laborator: {
    title: "ACURATA Laborator",
    blurb: "Pentru laboratorul de tehnică dentară: freze carbid și diamantate pentru piesa dreaptă, discuri, polipanți și mandrine.",
    picks: [
      { sku: "500 104 257 140 060", h: 2250 },
      { sku: "806 104 173 524 025", h: 1900 },
      { sku: "530 104 278 140 040", h: 2250 },
      { sku: "500 104 277 140 040", h: 1900 },
    ],
  },
};

export const lineSlug = (line: ProductLine) => slugify(line);
export const lineHref = (line: ProductLine) => `/produse/${lineSlug(line)}`;
export const lineBySlug = (slug: string) => PRODUCT_LINES.find((l) => lineSlug(l) === slug);

export function getCategories(line?: ProductLine) {
  const pool = line ? products.filter((p) => p.line === line) : products;
  return PRODUCT_CATEGORIES.map((name) => {
    const list = pool.filter((p) => p.category === name);
    const sample = list.find((p) => p.image && p.isBestseller) ?? list.find((p) => p.image);
    return {
      name,
      slug: slugify(name),
      count: new Set(list.map(familyKey)).size,
      codes: list.length,
      image: sample?.image ?? "",
    };
  }).filter((c) => c.count > 0);
}

export function getLines() {
  return PRODUCT_LINES.map((name) => {
    const list = products.filter((p) => p.line === name);
    const info = LINE_INFO[name];
    const picks = info.picks
      .map(({ sku, h }) => {
        const p = list.find((x) => x.sku === sku && x.image);
        return p ? { image: p.image, h } : null;
      })
      .filter((x): x is { image: string; h: number } => x !== null);
    return {
      name,
      slug: lineSlug(name),
      href: lineHref(name),
      title: info.title,
      blurb: info.blurb,
      codes: list.length,
      families: new Set(list.map(familyKey)).size,
      categories: getCategories(name),
      picks,
    };
  });
}

export type LineSummary = ReturnType<typeof getLines>[number];

export function categoryBySlug(slug: string) {
  return PRODUCT_CATEGORIES.find((c) => slugify(c) === slug);
}

// ─── Listing ─────────────────────────────────────────────────────────────────
export interface ListingParams {
  q?: string;
  /** "cabinet" | "laborator"; comes from the /produse/[linie] path, not the query string */
  linie?: string;
  categorie?: string;
  // Older links (home page decoder, search engines) can still narrow the list with these.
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

function matches(p: Product, params: ListingParams, skip?: FilterKey | "linie"): boolean {
  if (skip !== "linie" && params.linie && lineSlug(p.line) !== params.linie) return false;
  for (const key of FILTER_KEYS) {
    if (key === skip) continue;
    const want = params[key];
    if (!want) continue;
    if (!facetValue(p, key).includes(want)) return false;
  }
  if (params.q && !productMatchesQuery(p, params.q)) return false;
  return true;
}

export function filterLabel(key: FilterKey, value: string): string {
  if (key === "categorie") return PRODUCT_CATEGORIES.find((c) => slugify(c) === value) ?? value;
  if (key === "compat") return shankLabel(value);
  if (key === "diametru") return `Ø ${value.replace(".", ",")} mm`;
  if (key === "pret") return value === "cu-pret" ? "Cu preț afișat" : "Preț la cerere";
  return value;
}

const familiesIn = (list: Product[]) => new Set(list.map(familyKey)).size;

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
      // Priced products with a photo first: those are the ones people can order right away.
      const rank = (p: Product) => (p.priceLei != null ? 2 : 0) + (p.image ? 1 : 0);
      const r = rank(b) - rank(a);
      if (r) return r;
      return a.sku.localeCompare(b.sku, "ro", { numeric: true });
    });
  }

  // Category chips: counted with every other choice applied, so the numbers match the cards.
  const categories = PRODUCT_CATEGORIES.map((name) => {
    const slug = slugify(name);
    const count = familiesIn(products.filter((p) => matches(p, params, "categorie") && slugify(p.category) === slug));
    return { value: slug, label: name, count };
  }).filter((c) => c.count > 0 || c.value === params.categorie);
  const categoriesTotal = familiesIn(products.filter((p) => matches(p, params, "categorie")));

  // Line switch: how many products each line has for the current search.
  const lines = PRODUCT_LINES.map((name) => ({
    name,
    slug: lineSlug(name),
    count: familiesIn(products.filter((p) => p.line === name && matches(p, { ...params, categorie: undefined }, "linie"))),
  }));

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

  return { items, total, productTotal: list.length, page, pages, categories, categoriesTotal, lines };
}

/**
 * URL for a listing. Inside a line the category is part of the path
 * (/produse/cabinet/freze-diamantate), so every category page is a clean, indexable URL;
 * search, sort and page stay in the query string.
 */
export function listingHref(params: ListingParams, patch: Partial<ListingParams>): string {
  const merged: ListingParams = { ...params, ...patch };
  if (!("pagina" in patch)) delete merged.pagina;
  const { linie, categorie, ...rest } = merged;
  const sp = new URLSearchParams();
  if (categorie && !linie) sp.set("categorie", categorie);
  for (const [k, v] of Object.entries(rest)) {
    if (v && !(k === "sort" && v === "relevanta") && !(k === "pagina" && v === "1")) sp.set(k, v);
  }
  const base = linie ? (categorie ? `/produse/${linie}/${categorie}` : `/produse/${linie}`) : "/produse";
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

export const categoryHref = (line: ProductLine, categorySlug: string) => `${lineHref(line)}/${categorySlug}`;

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
        (x.line === p.line ? 3 : 0) +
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
    if (varyCategory && seenCat.has(p.category + p.line)) return;
    seenFamily.add(k);
    seenCat.add(p.category + p.line);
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
  lines: PRODUCT_LINES.length,
  categories: getCategories().length,
});
