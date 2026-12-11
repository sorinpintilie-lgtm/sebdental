import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Search, SearchX, X } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { ProductCard } from "@/components/ProductCard";
import { SortSelect } from "@/components/catalog/SortSelect";
import { Button } from "@/components/ui/button";
import {
  FILTER_KEYS,
  LINE_INFO,
  PAGE_SIZE,
  displayName,
  filterLabel,
  lineBySlug,
  listingHref,
  queryCatalog,
  type ListingParams,
} from "@/lib/catalog";
import { listingSeo } from "@/lib/listing-seo";
import { absoluteUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Raw = Record<string, string | string[] | undefined>;

/** Reads the query string; line and category come from the path when there is one. */
export function readListingParams(raw: Raw, linie?: string, categorie?: string): ListingParams {
  const get = (k: string) => {
    const v = raw[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s.trim() ? s.trim().slice(0, 100) : undefined;
  };
  return {
    q: get("q"),
    linie,
    categorie: categorie ?? get("categorie"),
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

const chip = (on: boolean) =>
  cn(
    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm transition-colors",
    on ? "border-primary bg-accent-soft font-medium text-accent-ink" : "border-line bg-surface hover:border-fg/25",
  );

/**
 * The whole catalog UI: Cabinet / Laborator switch, one search box, category chips, results.
 * No sidebar and no filter sheet; older filter links still work and show as removable chips.
 */
export function CatalogListing({ params }: { params: ListingParams }) {
  const line = params.linie ? lineBySlug(params.linie) : undefined;
  const { items, total, productTotal, page, pages, categories, categoriesTotal, lines } = queryCatalog(params);
  const seo = listingSeo(params);

  // Filters that no longer have their own control (old links): shown only when set.
  const extra = FILTER_KEYS.filter((k) => k !== "categorie" && params[k]).map((k) => ({ key: k, label: filterLabel(k, params[k]!) }));

  const jsonLd = seo.indexable
    ? [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: seo.breadcrumbs.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, item: absoluteUrl(b.href) })),
        },
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: seo.title,
          description: seo.description,
          url: absoluteUrl(seo.canonical),
          inLanguage: "ro-RO",
          isPartOf: { "@id": absoluteUrl("/#website") },
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: total,
            itemListElement: items.map((it, i) => ({
              "@type": "ListItem",
              position: (page - 1) * PAGE_SIZE + i + 1,
              url: absoluteUrl(`/produs/${it.product.slug}`),
              name: displayName(it.product.name, it.product.sku),
            })),
          },
        },
      ]
    : null;

  return (
    <div>
      {jsonLd && <JsonLd data={jsonLd} />}
      <header>
        {line && (
          <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            {seo.breadcrumbs.slice(1).map((b, i, arr) => (
              <span key={b.href} className="inline-flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5" />}
                {i === arr.length - 1 ? (
                  <span aria-current="page">{b.name}</span>
                ) : (
                  <Link href={b.href} className="hover:text-fg">
                    {b.name}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{seo.h1}</h1>
        <p className="mt-2 text-muted-foreground">
          {total === 1 ? "1 produs" : `${total.toLocaleString("ro-RO")} produse`}
          {productTotal > total && `, ${productTotal.toLocaleString("ro-RO")} coduri`}
          {pages > 1 && `, pagina ${page} din ${pages}`}
        </p>
        {seo.intro && <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-fg/80">{seo.intro}</p>}
      </header>

      {/* Cabinet / Laborator */}
      <nav aria-label="Catalog" className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-2 p-1 sm:inline-grid sm:min-w-[440px]">
        {lines.map((l) => {
          const on = params.linie === l.slug;
          return (
            <Link
              key={l.slug}
              href={listingHref(params, { linie: l.slug, categorie: undefined })}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[15px] transition-colors",
                on ? "bg-surface font-semibold text-fg shadow-[var(--shadow-card)]" : "text-muted-foreground hover:text-fg",
              )}
            >
              <span>
                <span className="hidden sm:inline">ACURATA </span>
                {l.name}
              </span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs tabular-nums", on ? "bg-accent-soft text-accent-ink" : "bg-surface")}>
                {l.count.toLocaleString("ro-RO")}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Search + sort */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <form
          action={listingHref({ linie: params.linie, categorie: params.linie ? params.categorie : undefined }, {})}
          className="relative flex min-w-0 flex-1 gap-2"
          role="search"
        >
          {params.categorie && !params.linie && <input type="hidden" name="categorie" value={params.categorie} />}
          {extra.map((f) => (
            <input key={f.key} type="hidden" name={f.key} value={params[f.key]} />
          ))}
          {params.sort && <input type="hidden" name="sort" value={params.sort} />}
          <label htmlFor="list-q" className="sr-only">
            Caută în catalog
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="list-q"
            name="q"
            type="search"
            enterKeyHint="search"
            defaultValue={params.q}
            placeholder="Cod sau nume, ex. 806 314 001"
            className="field h-11 pl-10"
          />
          <Button type="submit" className="h-11">
            Caută
          </Button>
        </form>
        <div className="sm:w-48">
          <Suspense>
            <SortSelect />
          </Suspense>
        </div>
      </div>

      {/* Categories */}
      {categories.length > 1 && (
        <nav aria-label="Categorii" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <Link href={listingHref(params, { categorie: undefined })} scroll={false} aria-current={!params.categorie ? "true" : undefined} className={chip(!params.categorie)}>
            Toate <span className="text-xs tabular-nums opacity-70">{categoriesTotal}</span>
          </Link>
          {categories.map((c) => {
            const on = params.categorie === c.value;
            return (
              <Link
                key={c.value}
                href={listingHref(params, { categorie: on ? undefined : c.value })}
                scroll={false}
                aria-current={on ? "true" : undefined}
                className={chip(on)}
              >
                {c.label} <span className="text-xs tabular-nums opacity-70">{c.count}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {(extra.length > 0 || params.q) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {params.q && (
            <Link href={listingHref(params, { q: undefined })} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-3 pr-2 text-sm hover:bg-line">
              „{params.q}” <X className="size-3.5" />
            </Link>
          )}
          {extra.map((f) => (
            <Link
              key={f.key}
              href={listingHref(params, { [f.key]: undefined })}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-1 pl-3 pr-2 text-sm text-accent-ink hover:opacity-80"
            >
              {f.label} <X className="size-3.5" />
            </Link>
          ))}
        </div>
      )}

      {items.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {items.map((it, i) => (
            <ProductCard key={it.product.id} product={it.product} item={it} priority={i < 4} />
          ))}
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <SearchX className="size-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-4 font-medium">Niciun produs nu se potrivește</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {line
              ? `Încearcă un cod fără spații (ex. 806314001) sau caută și în celălalt catalog.`
              : "Încearcă un cod fără spații (ex. 806314001) sau un alt cuvânt."}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href={line ? listingHref({ linie: params.linie }, {}) : "/produse"}>
              {line ? `Vezi tot ${LINE_INFO[line].title}` : "Înapoi la produse"}
            </Link>
          </Button>
        </div>
      )}

      <Pagination page={page} pages={pages} params={params} />
    </div>
  );
}
