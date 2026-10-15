// Catalog helpers safe for client components (no product data imported here).
import { normalizeSearchText } from "@/lib/search";

export function slugify(value: string): string {
  return normalizeSearchText(value).replace(/\s+/g, "-") || "x";
}

export const SHANK_LABELS: Record<string, string> = {
  FG: "FG (turbină)",
  RA: "RA (contraunghi)",
  HP: "HP (piesă dreaptă)",
  UM: "Fără tijă",
  "CAD/CAM": "CAD/CAM",
  Accesoriu: "Accesoriu",
};

export const shankLabel = (s: string) => SHANK_LABELS[s] ?? s;

const UNKNOWN = new Set(["", "Nespecificat", "Nespecificată", "Fără cod culoare", "Nu se aplică", "-"]);
export const isKnown = (v: string | null | undefined): v is string => Boolean(v && !UNKNOWN.has(v));

/** Product name without a trailing copy of its own code (the code is shown separately). */
export function displayName(name: string, sku: string): string {
  const compact = (s: string) => s.replace(/[\s.\-]/g, "").toUpperCase();
  const words = name.trim().split(/\s+/);
  const target = compact(sku);
  for (let i = Math.max(0, words.length - 8); i < words.length; i++) {
    if (compact(words.slice(i).join("")) === target && i > 0) return words.slice(0, i).join(" ");
  }
  return name;
}

export const formatMm =(d: number | null | undefined) => (d == null ? "" : `${String(d).replace(".", ",")} mm`);
