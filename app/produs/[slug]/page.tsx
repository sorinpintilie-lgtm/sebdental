import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ChevronRight, CreditCard, RotateCcw, Truck } from "lucide-react";
import { getProductBySlug, products } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";
import { ProductImage } from "@/components/product/ProductImage";
import { Price } from "@/components/product/Price";
import { AddToCartPanel, CompareToggle } from "@/components/product/ProductActions";
import { CopyCode } from "@/components/product/CopyCode";
import { MobileBuyBar } from "@/components/product/MobileBuyBar";
import { toSnapshot } from "@/lib/checkout";
import { displayName, formatMm, getBrands, getFamily, getRelated, getVariantAxes, isKnown, shankLabel, slugify } from "@/lib/catalog";
import { VariantPicker } from "@/components/product/VariantPicker";
import { COMPANY, SHIPPING } from "@/lib/shop";
import { absoluteUrl } from "@/lib/seo";
import { isNetopiaConfigured } from "@/lib/netopia";
import type { Product } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

function describe(p: Product): string {
  const bits = [
    displayName(p.name, p.sku),
    `cod ${p.sku}`,
    isKnown(p.material) ? p.material.toLowerCase() : null,
    p.shank ? `tijă ${p.shank}` : null,
    isKnown(p.grit) ? `granulație ${p.grit.toLowerCase()}` : null,
    p.diameterMm != null ? `Ø ${formatMm(p.diameterMm)}` : null,
  ].filter(Boolean);
  return `${bits.join(", ")}. ${p.priceLei != null ? "Comandă online cu plata cu cardul." : "Cere ofertă de preț."}`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProductBySlug(slug);
  if (!p) return { title: "Produs indisponibil", robots: { index: false, follow: false } };
  const title = `${displayName(p.name, p.sku)} ${p.sku}`;
  return {
    title,
    description: describe(p),
    alternates: { canonical: `/produs/${p.slug}` },
    openGraph: {
      type: "website",
      title,
      description: describe(p),
      url: absoluteUrl(`/produs/${p.slug}`),
      images: p.image ? [{ url: absoluteUrl(p.image), alt: p.name }] : undefined,
    },
  };
}

const HIDDEN_SPEC_KEYS = new Set(
  ["cod produs", "cod", "sursa", "catalog sursa", "cataloage disponibile", "tip cod", "potrivire imagine externa", "familie varianta", "numar variante familie"].map(
    (k) => k,
  ),
);
const keyNorm = (k: string) => k.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

function buildSpecs(p: Product): [string, string][] {
  const base: [string, string | null][] = [
    ["Cod produs", p.sku],
    ["Cod ISO", p.isoCode && p.isoCode.replace(/\s/g, "") !== p.sku.replace(/\s/g, "") ? p.isoCode : null],
    ["Producător", isKnown(p.brand) ? p.brand : null],
    ["Categorie", p.category ?? null],
    ["Tijă", p.shank ? shankLabel(p.shank) : null],
    ["Material", isKnown(p.material) ? p.material : null],
    ["Formă", isKnown(p.shape) ? p.shape : null],
    ["Granulație", isKnown(p.grit) ? p.grit : null],
    ["Inel culoare", isKnown(p.colorCode) ? p.colorCode : null],
    ["Diametru", p.diameterMm != null ? formatMm(p.diameterMm) : null],
    ["Turație recomandată", p.recommendedRpm ? `${p.recommendedRpm} rpm`.replace(/rpm rpm/, "rpm") : null],
    ["Acoperire", isKnown(p.coating ?? "") && p.coating !== "Fără" ? p.coating! : null],
  ];
  const out = base.filter((r): r is [string, string] => Boolean(r[1]));
  const seen = new Set(out.map(([k]) => keyNorm(k)));
  for (const [k, v] of Object.entries(p.specs ?? {})) {
    const nk = keyNorm(k);
    if (!v || HIDDEN_SPEC_KEYS.has(nk) || seen.has(nk) || nk === "diametru (mm)") continue;
    seen.add(nk);
    out.push([k, v]);
  }
  return out;
}

export default async function ProdusPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const snap = toSnapshot(product);
  const specs = buildSpecs(product);
  const variants = getFamily(product);
  const axes = getVariantAxes(product);
  const related = getRelated(product, 4);
  const brand = getBrands().find((b) => b.name === product.brand);
  const bullets = (product.bulletsShort ?? []).filter((b) => !/^cod produs|^compatibilitate/i.test(b));

  const stock =
    product.stockStatus === "in_stock" ? "În stoc" : product.stockStatus === "low_stock" ? "Stoc limitat" : "La comandă";

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: displayName(product.name, product.sku),
    sku: product.sku,
    mpn: product.isoCode || product.sku,
    category: product.category,
    image: product.image ? [absoluteUrl(product.image)] : undefined,
    description: describe(product),
    brand: isKnown(product.brand) ? { "@type": "Brand", name: product.brand } : undefined,
    offers:
      product.priceLei != null
        ? {
            "@type": "Offer",
            url: absoluteUrl(`/produs/${product.slug}`),
            priceCurrency: "RON",
            price: product.priceLei,
            availability:
              product.stockStatus === "in_stock" ? "https://schema.org/InStock" : "https://schema.org/BackOrder",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: COMPANY.legalName },
          }
        : undefined,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Acasă", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Produse", item: absoluteUrl("/produse") },
      { "@type": "ListItem", position: 3, name: product.name, item: absoluteUrl(`/produs/${product.slug}`) },
    ],
  };

  return (
    <div className="space-y-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <MobileBuyBar product={snap} />

      <div>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-fg">
            Acasă
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href="/produse" className="hover:text-fg">
            Produse
          </Link>
          {product.category && (
            <>
              <ChevronRight className="size-3.5" />
              <Link href={`/produse?categorie=${slugify(product.category)}`} className="hover:text-fg">
                {product.category}
              </Link>
            </>
          )}
        </nav>

        <section className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductImage
              src={product.image}
              alt={product.name}
              priority
              inset="lg"
              sizes="(min-width: 1024px) 620px, 100vw"
              className="aspect-[4/3] rounded-2xl border border-line sm:aspect-square"
            />
          </div>

          <div>
            {brand ? (
              <Link href={`/branduri/${brand.slug}`} className="text-sm font-medium text-primary hover:underline">
                {brand.name}
              </Link>
            ) : (
              <span className="text-sm text-muted-foreground">{product.category}</span>
            )}
            <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{snap.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <CopyCode code={product.sku} />
              <span className="inline-flex items-center gap-1.5">
                <span className={product.stockStatus === "in_stock" ? "text-primary" : "text-warn"}>●</span> {stock}
              </span>
            </div>

            {axes.length > 0 && (
              <div className="mt-6 rounded-xl border border-line bg-surface p-4 sm:p-5">
                <VariantPicker axes={axes} />
                <p className="mt-4 text-xs text-muted-foreground">{variants.length} variante în această familie</p>
              </div>
            )}

            <div className="mt-6 flex items-baseline gap-3">
              <Price value={product.priceLei} size="lg" />
              {product.priceLei != null && <span className="text-sm text-muted-foreground">TVA inclus, per bucată</span>}
            </div>

            <div className="mt-6">
              <AddToCartPanel product={snap} />
              <div className="mt-3">
                <CompareToggle product={snap} />
              </div>
            </div>

            <ul className="mt-8 grid gap-3 rounded-xl border border-line bg-surface p-4 text-sm sm:grid-cols-3 sm:gap-4">
              <li className="flex gap-2.5">
                <Truck className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>Livrare gratuită de la {SHIPPING.freeFromLei} lei</span>
              </li>
              <li className="flex gap-2.5">
                <CreditCard className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{isNetopiaConfigured() ? "Plată cu cardul prin NETOPIA" : "Confirmare telefonică a comenzii"}</span>
              </li>
              <li className="flex gap-2.5">
                <RotateCcw className="mt-0.5 size-4 shrink-0 text-primary" />
                <Link href="/politica-de-retur" className="underline-offset-4 hover:underline">
                  Retur în 14 zile
                </Link>
              </li>
            </ul>

            <h2 className="mt-10 text-lg font-semibold">Specificații</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
              {specs.map(([k, v]) => (
                <div key={k} className={k.startsWith("Cod") ? "col-span-2" : undefined}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className={k.startsWith("Cod") ? "code mt-0.5 text-[15px]" : "mt-0.5 text-[15px]"}>{v}</dd>
                </div>
              ))}
            </dl>

            {bullets.length > 0 && (
              <>
                <h2 className="mt-10 text-lg font-semibold">Pe scurt</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-fg/85">
                  {bullets.slice(0, 5).map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </>
            )}

            {product.warnings?.length > 0 && (
              <>
                <h2 className="mt-10 text-lg font-semibold">Recomandări de utilizare</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-fg/85">
                  {product.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      </div>

      {variants.length > 1 && (
        <section>
          <h2 className="text-2xl font-semibold tracking-tight">Toate codurile din familie</h2>
          <ul className="mt-5 divide-y divide-line rounded-xl border border-line bg-surface sm:hidden">
            {variants.map((v) => {
              const current = v.id === product.id;
              const meta = [v.shank, formatMm(v.diameterMm), isKnown(v.grit) ? v.grit : "", v.lengthLabel ?? ""].filter(Boolean).join(", ");
              return (
                <li key={v.id}>
                  <Link
                    href={`/produs/${v.slug}`}
                    scroll={false}
                    aria-current={current ? "true" : undefined}
                    className={`flex items-center justify-between gap-3 px-4 py-3 ${current ? "bg-accent-soft" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className={`code block text-sm ${current ? "font-semibold text-accent-ink" : "text-primary"}`}>{v.sku}</span>
                      <span className="block truncate text-xs text-muted-foreground">{meta}</span>
                    </span>
                    <Price value={v.priceLei} size="sm" className="shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 hidden overflow-x-auto rounded-xl border border-line bg-surface sm:block">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-surface-2 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Cod</th>
                  <th className="px-4 py-3 font-medium">Diametru</th>
                  <th className="px-4 py-3 font-medium">Granulație</th>
                  <th className="px-4 py-3 font-medium">Tijă</th>
                  <th className="px-4 py-3 text-right font-medium">Preț</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const current = v.id === product.id;
                  return (
                    <tr key={v.id} className={current ? "bg-accent-soft" : "hover:bg-surface-2/60"}>
                      <td className="px-4 py-2.5">
                        {current ? (
                          <span className="code font-medium text-accent-ink">{v.sku}</span>
                        ) : (
                          <Link href={`/produs/${v.slug}`} className="code text-primary hover:underline">
                            {v.sku}
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-2.5">{formatMm(v.diameterMm) || "-"}</td>
                      <td className="px-4 py-2.5">{isKnown(v.grit) ? v.grit : "-"}</td>
                      <td className="px-4 py-2.5">{v.shank}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Price value={v.priceLei} size="sm" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold tracking-tight">Produse similare</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
