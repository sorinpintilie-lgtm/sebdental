import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CatalogListing, readListingParams } from "@/components/catalog/CatalogListing";
import { lineBySlug, listingHref } from "@/lib/catalog";
import { listingMetadata, listingSeo } from "@/lib/listing-seo";

type Props = {
  params: Promise<{ linie: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { linie } = await params;
  if (!lineBySlug(linie)) return { title: "Pagina nu există", robots: { index: false, follow: false } };
  return listingMetadata(listingSeo(readListingParams(await searchParams, linie)));
}

export default async function LiniePage({ params, searchParams }: Props) {
  const { linie } = await params;
  if (!lineBySlug(linie)) notFound();
  const p = readListingParams(await searchParams, linie);
  // Old links used ?categorie=; categories now have their own path.
  if (p.categorie) permanentRedirect(listingHref(p, { pagina: p.pagina }));
  return <CatalogListing params={p} />;
}
