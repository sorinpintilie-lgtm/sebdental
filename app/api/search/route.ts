import { NextRequest, NextResponse } from "next/server";
import { products } from "@/data/products";
import { searchProducts } from "@/lib/search";
import { toSnapshot } from "@/lib/checkout";

const compact = (s: string) => s.replace(/[\s.\-/]/g, "").toUpperCase();
// ISO codes are shared across manufacturers; for an exact code prefer the
// listing that can actually be bought (has a price), then one with a photo.
const rank = (p: (typeof products)[number]) => (p.priceLei != null ? 2 : 0) + (p.image ? 1 : 0);
const bySku = new Map<string, (typeof products)[number]>();
const put = (key: string, p: (typeof products)[number]) => {
  const cur = bySku.get(key);
  if (!cur || rank(p) > rank(cur)) bySku.set(key, p);
};
for (const p of products) {
  put(compact(p.sku), p);
  if (p.isoCode) put(compact(p.isoCode), p);
}

/** GET /api/search?q=...&limit=8 : ranked quick results for the search palette. */
export function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  const limit = Math.min(20, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 8));
  if (!q.trim()) return NextResponse.json({ results: [], total: 0 });
  const all = searchProducts(products, q);
  return NextResponse.json(
    { results: all.slice(0, limit).map(toSnapshot), total: all.length },
    { headers: { "Cache-Control": "public, max-age=60" } },
  );
}

/** POST /api/search { codes: string[] } : exact code lookup for quick order. */
export async function POST(req: NextRequest) {
  let codes: unknown;
  try {
    codes = (await req.json())?.codes;
  } catch {
    return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });
  }
  if (!Array.isArray(codes)) return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });

  const results = codes.slice(0, 200).map((raw) => {
    const code = String(raw ?? "").slice(0, 60);
    const key = compact(code.replace(/^A(?=\d)/i, ""));
    const exact = key ? bySku.get(key) : undefined;
    if (exact) return { code, match: toSnapshot(exact), suggestions: [] };
    const suggestions = key.length >= 3 ? searchProducts(products, code, 3).map(toSnapshot) : [];
    return { code, match: null, suggestions };
  });
  return NextResponse.json({ results });
}
