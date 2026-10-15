import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, SearchX, X } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { SortSelect } from "@/components/catalog/SortSelect";
import { FilterPanel, FilterTrigger } from "@/components/catalog/FilterPanel";
import { Button } from "@/components/ui/button";
import {
  FILTER_KEYS,
  categoryBySlug,
  listingHref,
  queryCatalog,
  type Facet,
  type ListingParams,
} from "@/lib/catalog";
import { cn } from "@/lib/utils";

type SP = Promise<Record<string, string | string[] | undefined>>;

function readParams(raw: Record<string, string | string[] | undefined>): ListingParams {
  const get = (k: string) => {
    const v = raw[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s.trim() ? s.trim().slice(0, 100) : undefined;
  };
  // Legacy links from the old site used "tip"/"color"; "aplicatie" kept as-is.
  return {
    q: get("q"),
    categorie: get("categorie"),
    brand: get("brand"),
    compat: get("compat"),
    material: get("material"),
    granulatie: get("granulatie"),
    diametru: get("diametru"),
    aplicatie: get("aplicatie"),
    pret: get("pret"),
    sort: get("sort"),
    pagina: get("pagina"),
  };
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const p = readParams(await searchParams);
  const cat = p.categorie ? categoryBySlug(p.categorie) : undefined;
  const filtered = Boolean(p.q || p.sort || p.pagina || FILTER_KEYS.some((k) => p[k] && !(k === "categorie" && cat)));
  const title = p.q ? `Rezultate pentru „${p.q}”` : cat ?? "Catalog freze dentare";
  return {
    title,
    description: cat
      ? `${cat} pentru cabinet și laborator. Filtre după tijă, granulație, diametru și producător.`
      : "Catalog complet de freze dentare, discuri și polipanți. Căutare după cod ISO, filtre după tijă FG/RA/HP, granulație și diametru.",
    alternates: { canonical: cat ? `/produse?categorie=${p.categorie}` : "/produse" },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
  };
}

function FacetGroup({ facet, params }: { facet: Facet; params: ListingParams }) {
  const active = params[facet.key];
  const visible = facet.options.slice(0, 8);
  const more = facet.options.slice(8);

  // Compact markup (styles live in globals.css .facet-*): long facets have 100+ options.
  const Option = ({ o }: { o: Facet["options"][number] }) => {
    const on = active === o.value;
    return (
      <li>
        <Link
          href={listingHref(params, { [facet.key]: on ? undefined : o.value })}
          scroll={false}
          prefetch={false}
          aria-current={on ? "true" : undefined}
          data-empty={!on && o.count === 0 ? "" : undefined}
          className="facet-opt"
        >
          <span className="facet-l">
            <span aria-hidden className="facet-box">
              {on && <X className="size-3" strokeWidth={3} />}
            </span>
            {o.label}
          </span>
          <span className="facet-n">{o.count}</span>
        </Link>
      </li>
    );
  };

  return (
    <div className="border-b border-line py-4 last:border-b-0">
      <p className="px-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{facet.label}</p>
      <ul className="mt-2 space-y-0.5">
        {visible.map((o) => (
          <Option key={o.value} o={o} />
        ))}
      </ul>
      {more.length > 0 && (
        <details className="group mt-0.5">
          <summary className="cursor-pointer list-none px-2.5 py-2.5 text-sm font-medium text-primary hover:underline lg:py-1.5">
            <span className="group-open:hidden">Încă {more.length}</span>
            <span className="hidden group-open:inline">Mai puține</span>
          </summary>
          <ul className="space-y-0.5">
            {more.map((o) => (
              <Option key={o.value} o={o} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function Pagination({ page, pages, params }: { page: number; pages: number; params: ListingParams }) {
  if (pages <= 1) return null;
  const nums = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const list = [...nums].sort((a, b) => a - b);
  return (
    <nav className="mt-10 flex items-center justify-center gap-1" aria-label="Paginare">
      <Button asChild variant="outline" size="icon" className={cn(page === 1 && "pointer-events-none opacity-40")}>
        <Link href={listingHref(params, { pagina: String(page - 1) })} aria-label="Pagina anterioară">
          <ChevronLeft />
        </Link>
      </Button>
      {list.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && list[i - 1] !== n - 1 && <span className="px-1 text-muted-foreground">...</span>}
          <Button asChild variant={n === page ? "default" : "ghost"} size="icon">
            <Link href={listingHref(params, { pagina: String(n) })} aria-current={n === page ? "page" : undefined}>
              {n}
            </Link>
          </Button>
        </span>
      ))}
      <Button asChild variant="outline" size="icon" className={cn(page === pages && "pointer-events-none opacity-40")}>
        <Link href={listingHref(params, { pagina: String(page + 1) })} aria-label="Pagina următoare">
          <ChevronRight />
        </Link>
      </Button>
    </nav>
  );
}

export default async function ProdusePage({ searchParams }: { searchParams: SP }) {
  const params = readParams(await searchParams);
  const { items, total, productTotal, page, pages, facets } = queryCatalog(params);
  const cat = params.categorie ? categoryBySlug(params.categorie) : undefined;
  const catFacet = facets.find((f) => f.key === "categorie");

  const activeChips = FILTER_KEYS.filter((k) => params[k]).map((k) => {
    const facet = facets.find((f) => f.key === k);
    const label = facet?.options.find((o) => o.value === params[k])?.label ?? params[k]!;
    return { key: k, label };
  });

  const filters = (
    <div className="-my-4">
      {facets.map((f) => (
        <FacetGroup key={f.key} facet={f} params={params} />
      ))}
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:gap-10">
      <aside className="max-lg:contents">
        <div className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:pr-2">
          <FilterPanel total={total}>{filters}</FilterPanel>
        </div>
      </aside>

      <div className="min-w-0">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            {params.q ? <>Rezultate pentru „{params.q}”</> : cat ?? "Catalog produse"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {total === 1 ? "1 produs" : `${total.toLocaleString("ro-RO")} produse`}
            {productTotal > total && `, ${productTotal.toLocaleString("ro-RO")} coduri`}
            {pages > 1 && `, pagina ${page} din ${pages}`}
          </p>
        </header>

        <div className="mt-5 flex flex-wrap items-center gap-2 md:mt-6">
          <form action="/produse" className="flex w-full min-w-0 gap-2 lg:w-auto lg:flex-1" role="search">
            {FILTER_KEYS.filter((k) => params[k]).map((k) => (
              <input key={k} type="hidden" name={k} value={params[k]} />
            ))}
            {params.sort && <input type="hidden" name="sort" value={params.sort} />}
            <label htmlFor="list-q" className="sr-only">
              Caută în catalog
            </label>
            <input id="list-q" name="q" type="search" enterKeyHint="search" defaultValue={params.q} placeholder="Cod, nume, formă..." className="field h-11 lg:h-10" />
            <Button type="submit" variant="outline" className="h-11 lg:h-10">
              Caută
            </Button>
          </form>
          <FilterTrigger active={activeChips.length} />
          <div className="flex-1 lg:flex-none">
            <Suspense>
              <SortSelect />
            </Suspense>
          </div>
        </div>

        {catFacet && catFacet.options.length > 1 && (
          <nav aria-label="Categorii" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
            {catFacet.options.map((o) => {
              const on = params.categorie === o.value;
              return (
                <Link
                  key={o.value}
                  href={listingHref(params, { categorie: on ? undefined : o.value })}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm",
                    on ? "border-primary bg-accent-soft font-medium text-accent-ink" : "border-line bg-surface",
                  )}
                >
                  {o.label}
                </Link>
              );
            })}
          </nav>
        )}

        {(activeChips.length > 0 || params.q) && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {params.q && (
              <Link href={listingHref(params, { q: undefined })} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-3 pr-2 text-sm hover:bg-line">
                „{params.q}” <X className="size-3.5" />
              </Link>
            )}
            {activeChips.map((c) => (
              <Link
                key={c.key}
                href={listingHref(params, { [c.key]: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-1 pl-3 pr-2 text-sm text-accent-ink hover:opacity-80"
              >
                {c.label} <X className="size-3.5" />
              </Link>
            ))}
            <Link href="/produse" className="px-2 text-sm text-muted-foreground underline-offset-4 hover:text-fg hover:underline">
              Șterge tot
            </Link>
          </div>
        )}

        {items.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 2xl:grid-cols-4">
            {items.map((it, i) => (
              <ProductCard key={it.product.id} product={it.product} item={it} priority={i < 4} />
            ))}
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-16 text-center">
            <SearchX className="size-8 text-muted-foreground" strokeWidth={1.5} />
            <p className="mt-4 font-medium">Niciun produs nu se potrivește</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Încearcă un cod fără spații (ex. 806314001) sau elimină câteva filtre.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link href="/produse">Vezi toate produsele</Link>
            </Button>
          </div>
        )}

        <Pagination page={page} pages={pages} params={params} />
      </div>
    </div>
  );
}
