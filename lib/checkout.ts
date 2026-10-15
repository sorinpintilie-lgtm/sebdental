// Client-safe checkout contract: shared by the checkout form and the payment API.
import type { Product } from "@/lib/types";
import { roundLei, shippingFor } from "@/lib/shop";
import { displayName } from "@/lib/catalog-shared";

/** Small, serializable copy of a product kept in cart / favorites / compare. */
export interface ProductSnapshot {
  id: string;
  slug: string;
  name: string;
  sku: string;
  brand: string;
  image: string;
  priceLei: number | null;
  shank: string;
  material: string;
  grit: string;
  shape: string;
  diameterMm: number | null;
  isoCode: string;
  recommendedRpm: string | null;
  stockStatus: string;
}

export function toSnapshot(p: Product): ProductSnapshot {
  return {
    id: p.id,
    slug: p.slug,
    name: displayName(p.name, p.sku),
    sku: p.sku,
    brand: p.brand,
    image: p.image,
    priceLei: p.priceLei,
    shank: p.shank,
    material: p.material,
    grit: p.grit,
    shape: p.shape,
    diameterMm: p.diameterMm,
    isoCode: p.isoCode,
    recommendedRpm: p.recommendedRpm,
    stockStatus: p.stockStatus,
  };
}

export type CustomerType = "pf" | "pj";

export interface CheckoutCustomer {
  type: CustomerType;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  cui: string;
  address: string;
  city: string;
  county: string;
  postalCode: string;
  notes: string;
  acceptTerms: boolean;
}

export const EMPTY_CUSTOMER: CheckoutCustomer = {
  type: "pf",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  company: "",
  cui: "",
  address: "",
  city: "",
  county: "",
  postalCode: "",
  notes: "",
  acceptTerms: false,
};

export interface CartLine {
  productId: string;
  qty: number;
}

export const MAX_QTY = 999;

export const JUDETE = [
  "Alba", "Arad", "Argeș", "Bacău", "Bihor", "Bistrița-Năsăud", "Botoșani", "Brăila",
  "Brașov", "București", "Buzău", "Călărași", "Caraș-Severin", "Cluj", "Constanța",
  "Covasna", "Dâmbovița", "Dolj", "Galați", "Giurgiu", "Gorj", "Harghita", "Hunedoara",
  "Ialomița", "Iași", "Ilfov", "Maramureș", "Mehedinți", "Mureș", "Neamț", "Olt",
  "Prahova", "Sălaj", "Satu Mare", "Sibiu", "Suceava", "Teleorman", "Timiș", "Tulcea",
  "Vâlcea", "Vaslui", "Vrancea",
] as const;

export type CustomerErrors = Partial<Record<keyof CheckoutCustomer, string>>;

const req = "Câmp obligatoriu";

export function validateCustomer(c: CheckoutCustomer): CustomerErrors {
  const e: CustomerErrors = {};
  const t = (v: string) => (v ?? "").trim();

  if (!t(c.firstName)) e.firstName = req;
  if (!t(c.lastName)) e.lastName = req;
  if (!t(c.email)) e.email = req;
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t(c.email))) e.email = "Adresă de email invalidă";
  if (!t(c.phone)) e.phone = req;
  else if (!/^\+?[0-9\s().-]{9,16}$/.test(t(c.phone))) e.phone = "Număr de telefon invalid";
  if (c.type === "pj") {
    if (!t(c.company)) e.company = req;
    if (!t(c.cui)) e.cui = req;
    else if (!/^(RO)?\s?\d{2,10}$/i.test(t(c.cui))) e.cui = "CUI invalid (ex: RO12345678)";
  }
  if (!t(c.address)) e.address = req;
  if (!t(c.city)) e.city = req;
  if (!t(c.county)) e.county = "Alege județul";
  else if (!(JUDETE as readonly string[]).includes(c.county)) e.county = "Județ invalid";
  if (!t(c.postalCode)) e.postalCode = req;
  else if (!/^\d{6}$/.test(t(c.postalCode))) e.postalCode = "Codul poștal are 6 cifre";
  if (!c.acceptTerms) e.acceptTerms = "Trebuie să accepți termenii și condițiile";
  return e;
}

export interface PricedLine {
  product: Product;
  qty: number;
  lineTotal: number;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotal: number;
  shipping: number;
  total: number;
}

/** Authoritative pricing. Throws on unknown, unpriced or invalid lines. */
export function priceCart(items: CartLine[], catalog: Product[]): PricedCart {
  if (!Array.isArray(items) || items.length === 0) throw new Error("Coșul este gol.");
  if (items.length > 200) throw new Error("Prea multe produse într-o singură comandă.");

  const byId = new Map(catalog.map((p) => [p.id, p]));
  const merged = new Map<string, number>();
  for (const item of items) {
    const qty = Math.floor(Number(item?.qty));
    if (!item?.productId || !Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) {
      throw new Error("Cantitate invalidă în coș.");
    }
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + qty);
  }

  const lines: PricedLine[] = [];
  for (const [productId, qty] of merged) {
    const product = byId.get(productId);
    if (!product) throw new Error("Un produs din coș nu mai există în catalog.");
    if (product.priceLei == null || product.priceLei <= 0) {
      throw new Error(`Produsul ${product.sku} are preț la cerere și nu poate fi plătit online.`);
    }
    lines.push({ product, qty, lineTotal: roundLei(product.priceLei * qty) });
  }

  const subtotal = roundLei(lines.reduce((s, l) => s + l.lineTotal, 0));
  const shipping = shippingFor(subtotal);
  return { lines, subtotal, shipping, total: roundLei(subtotal + shipping) };
}
