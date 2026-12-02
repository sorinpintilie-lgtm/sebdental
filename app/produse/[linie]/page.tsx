import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogListing, readListingParams } from "@/components/catalog/CatalogListing";
import { FILTER_KEYS, LINE_INFO, categoryBySlug, lineBySlug } from "@/lib/catalog";

type Props = {
  params: Promise<{ linie: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { linie } = await params;
  const line = lineBySlug(linie);
  if (!line) return { title: "Pagina nu există", robots: { index: false, follow: false } };
  const p = readListingParams(await searchParams, linie);
  const info = LINE_INFO[line];
  const cat = p.categorie ? categoryBySlug(p.categorie) : undefined;
  const filtered = Boolean(p.q || p.sort || p.pagina || FILTER_KEYS.some((k) => p[k] && !(k === "categorie" && cat)));
  return {
    title: p.q ? `Rezultate pentru „${p.q}” în ${info.title}` : cat ? `${cat}, ${info.title}` : info.title,
    description: info.blurb,
    alternates: { canonical: cat ? `/produse/${linie}?categorie=${p.categorie}` : `/produse/${linie}` },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function LiniePage({ params, searchParams }: Props) {
  const { linie } = await params;
  if (!lineBySlug(linie)) notFound();
  return <CatalogListing params={readListingParams(await searchParams, linie)} />;
}
