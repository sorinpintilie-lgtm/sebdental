import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Search } from "lucide-react";
import { products } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";
import { LineCard } from "@/components/catalog/LineCard";
import { InstrumentTray } from "@/components/home/InstrumentTray";
import { IsoDecoder, type ShankDemo } from "@/components/home/IsoDecoder";
import { Button } from "@/components/ui/button";
import { catalogStats, familyKey, getFeatured, getLines } from "@/lib/catalog";
import { SHIPPING } from "@/lib/shop";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Freze dentare ACURATA pentru cabinet și laborator",
  description:
    "Freze ACURATA diamantate și carbid, discuri, polipanți și accesorii, în două cataloage simple: Cabinet și Laborator. Căutare după cod ISO.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Freze dentare ACURATA pentru cabinet și laborator",
    description: "Freze ACURATA pentru cabinet și laborator, cu căutare după cod ISO.",
    url: absoluteUrl("/"),
  },
};

const TRY_CODES = ["806 314 001", "500 104", "Goldy"];

const SHANK_DEMO: Omit<ShankDemo, "count" | "image">[] = [
  { code: "FG", group: "314", name: "Turbină", detail: "Tijă de 1,6 mm", h: 1100 },
  { code: "RA", group: "204", name: "Contraunghi", detail: "Tijă de 2,35 mm cu canelură", h: 1100 },
  { code: "HP", group: "104", name: "Piesă dreaptă", detail: "Tijă de 2,35 mm, pentru micromotor", h: 1900 },
];
const SHANK_PHOTOS: Record<string, string> = {
  FG: "800 314 278 514 020",
  RA: "500 204 001 071 023",
  HP: "806 104 173 524 025",
};
const EXAMPLE_CODE = "806 314 001 534 012";

/** Distinct product families matching a predicate (cards shown in the catalog). */
const familiesWhere = (fn: (p: (typeof products)[number]) => boolean) =>
  new Set(products.filter(fn).map(familyKey)).size;

export default function HomePage() {
  const stats = catalogStats();
  const lines = getLines();
  const featured = getFeatured(8);
  const exampleCodes = products.filter((p) => p.priceLei != null).slice(0, 4).map((p) => p.sku);
  const roundedCodes = Math.floor(stats.products / 100) * 100;

  const shanks: ShankDemo[] = SHANK_DEMO.map((s) => ({
    ...s,
    count: familiesWhere((p) => p.shank === s.code),
    image: products.find((p) => p.sku === SHANK_PHOTOS[s.code])?.image ?? "",
  })).filter((s) => s.image);
  const materials = [
    { name: "Diamant", code: "806 / 800", count: familiesWhere((p) => p.material === "Diamant"), href: "/produse?material=Diamant" },
    { name: "Carbid", code: "500", count: familiesWhere((p) => p.material === "Carbid"), href: "/produse?material=Carbid" },
  ];
  const exampleSlug = products.find((p) => p.sku === EXAMPLE_CODE)?.slug ?? null;

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "SebDental",
    url: absoluteUrl("/"),
    inLanguage: "ro-RO",
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl("/produse")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="space-y-20 md:space-y-32">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />

      {/* Hero */}
      <section className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div className="max-w-xl">
          <h1 className="text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]">
            Freze dentare, găsite <span className="text-primary">după cod</span>.
          </h1>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted-foreground sm:text-lg">
            Peste {roundedCodes.toLocaleString("ro-RO")} de coduri ACURATA, în două cataloage: cabinet și laborator.
          </p>

          <form action="/produse" className="relative mt-7 sm:mt-9" role="search">
            <label htmlFor="hero-q" className="sr-only">
              Caută după cod sau nume
            </label>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              id="hero-q"
              name="q"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Cod sau nume, ex. 806 314 001"
              className="field h-14 rounded-xl pl-12 pr-28 text-base shadow-[var(--shadow-card)] md:text-base"
            />
            <Button type="submit" className="absolute right-1.5 top-1/2 h-11 -translate-y-1/2 px-5">
              Caută
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Încearcă:</span>
            {TRY_CODES.map((c) => (
              <Link
                key={c}
                href={`/produse?q=${encodeURIComponent(c)}`}
                className="code rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] transition-colors hover:border-primary hover:text-primary"
              >
                {c}
              </Link>
            ))}
          </div>
        </div>

        <InstrumentTray className="-mx-1 sm:mx-0" />
      </section>

      {/* Facts */}
      <section aria-label="Catalogul în cifre" className="-mt-4 grid grid-cols-2 gap-x-4 gap-y-8 md:-mt-12 md:grid-cols-4">
        {[
          [stats.products.toLocaleString("ro-RO"), "coduri în catalog"],
          [stats.families.toLocaleString("ro-RO"), "produse, grupate pe variante"],
          [String(stats.lines), "cataloage: cabinet și laborator"],
          [`${SHIPPING.freeFromLei} lei`, "prag pentru livrare gratuită"],
        ].map(([n, l]) => (
          <div key={l} className="border-t border-line pt-4">
            <p className="text-3xl font-semibold tracking-tight tabular-nums md:text-4xl">{n}</p>
            <p className="mt-1.5 text-sm text-muted-foreground">{l}</p>
          </div>
        ))}
      </section>

      {/* The two catalogs */}
      <section>
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Alege catalogul</h2>
          <Link href="/produse" className="hidden text-sm font-medium text-primary hover:underline sm:inline">
            Toate produsele
          </Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2 md:gap-6">
          {lines.map((l) => (
            <LineCard key={l.slug} line={l} headingLevel="h3" />
          ))}
        </div>
      </section>

      {/* ISO code decoder */}
      <section className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Un cod spune tot despre freză</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-muted-foreground">
            Codul ISO 6360 are cinci grupe, aceleași la toți producătorii. Alege o grupă ca să vezi ce înseamnă.
          </p>
          <Link
            href="/ghiduri/cum-citesti-codul-iso-al-unei-freze"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Ghidul complet <ArrowRight className="size-4" />
          </Link>
        </div>
        <IsoDecoder example={{ sku: EXAMPLE_CODE, slug: exampleSlug }} shanks={shanks} materials={materials} />
      </section>

      {/* Featured */}
      {featured.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Recomandate</h2>
            <Link href="/produse" className="text-sm font-medium text-primary hover:underline">
              Vezi catalogul
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Quick order */}
      <section className="grid items-center gap-8 overflow-hidden rounded-2xl bg-accent-soft p-6 md:grid-cols-2 md:p-12">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-accent-ink md:text-3xl">Ai deja lista de coduri?</h2>
          <p className="mt-3 max-w-md leading-relaxed text-accent-ink/80">
            Lipește codurile cu cantitățile, câte unul pe rând. Le găsim în catalog și le adaugi în coș dintr-un singur click.
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link href="/comanda-rapida">Comandă rapidă</Link>
          </Button>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-xs font-medium text-muted-foreground">Exemplu de listă</p>
          <pre className="code mt-3 space-y-1 text-sm leading-7">
            {exampleCodes.map((c, i) => `${c}   ${[5, 2, 10, 3][i] ?? 1}\n`).join("")}
          </pre>
        </div>
      </section>

    </div>
  );
}
