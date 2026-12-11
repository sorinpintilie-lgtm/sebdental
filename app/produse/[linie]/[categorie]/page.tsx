import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogListing, readListingParams } from "@/components/catalog/CatalogListing";
import { getCategories, lineBySlug } from "@/lib/catalog";
import { listingMetadata, listingSeo } from "@/lib/listing-seo";

type Props = {
  params: Promise<{ linie: string; categorie: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** A category exists in a line only when that line has products in it. */
function isValid(linie: string, categorie: string) {
  const line = lineBySlug(linie);
  return Boolean(line && getCategories(line).some((c) => c.slug === categorie));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { linie, categorie } = await params;
  if (!isValid(linie, categorie)) return { title: "Pagina nu există", robots: { index: false, follow: false } };
  return listingMetadata(listingSeo(readListingParams(await searchParams, linie, categorie)));
}

export default async function CategoriePage({ params, searchParams }: Props) {
  const { linie, categorie } = await params;
  if (!isValid(linie, categorie)) notFound();
  return <CatalogListing params={readListingParams(await searchParams, linie, categorie)} />;
}
