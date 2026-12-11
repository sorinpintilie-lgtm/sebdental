import type { Metadata } from "next";
import { Search } from "lucide-react";
import { CatalogListing, readListingParams } from "@/components/catalog/CatalogListing";
import { LineCard } from "@/components/catalog/LineCard";
import { Button } from "@/components/ui/button";
import { FILTER_KEYS, getLines, type ListingParams } from "@/lib/catalog";
import { listingMetadata, listingSeo } from "@/lib/listing-seo";
import { openGraph } from "@/lib/seo";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** /produse without a search or filter is the choice between the two catalogs. */
const isLanding = (p: ListingParams) => !p.q && !p.sort && !p.pagina && !FILTER_KEYS.some((k) => p[k]);

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const p = readListingParams(await searchParams);
  if (isLanding(p)) {
    return {
      title: "Produse ACURATA pentru cabinet și laborator",
      description: "Două cataloage ACURATA: Cabinet (freze pentru turbină și contraunghi, chirurgie, profilaxie) și Laborator (freze pentru piesa dreaptă, discuri, polipanți).",
      alternates: { canonical: "/produse" },
      openGraph: openGraph({
        title: "Produse ACURATA pentru cabinet și laborator",
        description: "Două cataloage ACURATA: Cabinet și Laborator.",
        url: "/produse",
      }),
    };
  }
  return listingMetadata(listingSeo(p));
}

export default async function ProdusePage({ searchParams }: { searchParams: SP }) {
  const params = readListingParams(await searchParams);
  if (!isLanding(params)) return <CatalogListing params={params} />;

  const lines = getLines();

  return (
    <div>
      <header className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Produse ACURATA</h1>
        <p className="mt-2 text-muted-foreground">Alege catalogul în care lucrezi. Sau caută direct după cod.</p>
      </header>

      <form action="/produse" className="relative mt-6 flex max-w-2xl gap-2" role="search">
        <label htmlFor="landing-q" className="sr-only">
          Caută după cod sau nume
        </label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input id="landing-q" name="q" type="search" enterKeyHint="search" placeholder="Cod sau nume, ex. 806 314 001" className="field h-12 pl-10" />
        <Button type="submit" className="h-12 px-5">
          Caută
        </Button>
      </form>

      <div className="mt-8 grid gap-4 md:grid-cols-2 md:gap-6">
        {lines.map((l) => (
          <LineCard key={l.slug} line={l} />
        ))}
      </div>
    </div>
  );
}
