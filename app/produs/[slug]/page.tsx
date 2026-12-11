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
import { JsonLd } from "@/components/JsonLd";
import { toSnapshot } from "@/lib/checkout";
import { LINE_INFO, displayName, familyKey, formatMm, getFamily, getRelated, getVariantAxes, isKnown, lineHref, shankLabel, slugify } from "@/lib/catalog";
import { VariantPicker } from "@/components/product/VariantPicker";
import { SHIPPING, formatLei } from "@/lib/shop";
import { ORGANIZATION_ID, absoluteUrl, openGraph } from "@/lib/seo";
import { isNetopiaConfigured } from "@/lib/netopia";
import type { Product } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

/** Short variant label that tells codes of one family apart, e.g. "FG, Ø 0,8 mm, granulație medie". */
function variantSummary(p: Product): string {
  return [
    p.shank && p.shank !== "Accesoriu" ? p.shank : null,
    p.diameterMm != null ? `Ø ${formatMm(p.diameterMm)}` : null,
    isKnown(p.grit) ? `granulație ${p.grit.toLowerCase()}` : null,
    p.lengthLabel ? `lungime ${p.lengthLabel}` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

function pageTitle(p: Product): string {
  const v = variantSummary(p);
  return `${displayName(p.name, p.sku)}${v ? ` – ${v}` : ""} – ACURATA ${p.sku}`;
}

function describe(p: Product): string {
  const v = variantSummary(p);
  const price =
    p.priceLei != null ? `${formatLei(p.priceLei)} cu TVA, livrare în toată România.` : "Preț la cerere, trimite-ne codul pentru ofertă.";
  return `${displayName(p.name, p.sku)} ACURATA, cod ${p.sku}${v ? `: ${v}` : ""}. Din catalogul ${LINE_INFO[p.line].title}. ${price}`;
}

const SHANK_USE: Record<string, string> = {
  FG: "Are tijă FG (Ø 1,6 mm) și se folosește în turbină.",
  RA: "Are tijă RA (Ø 2,35 mm, cu canelură) și se folosește în contraunghi.",
  HP: "Are tijă HP (Ø 2,35 mm) și se folosește în piesa dreaptă (micromotor).",
  UM: "Nu are tijă proprie și se montează pe mandrin.",
  "CAD/CAM": "Se folosește în mașinile de frezat CAD/CAM.",
};

/** A readable paragraph built from the product's own data, so every code has its own description. */
function productText(p: Product, familySize: number): string {
  const name = displayName(p.name, p.sku);
  const out: string[] = [`${name} ACURATA, cod ${p.sku}, din catalogul ${LINE_INFO[p.line].title}, categoria ${p.category.toLowerCase()}.`];
  if (SHANK_USE[p.shank]) out.push(SHANK_USE[p.shank]);
  // Mandrels and adapters have a type, not a working-part shape.
  const shape = isKnown(p.shape) && !/^(mandrin|adaptor|standard|marcator)/i.test(p.shape) ? p.shape : null;
  const active = [shape ? `forma de ${shape}` : null, p.diameterMm != null ? `diametrul de ${formatMm(p.diameterMm)}` : null].filter(Boolean);
  if (active.length) out.push(`Partea activă${isKnown(p.material) ? ` (${p.material.toLowerCase()})` : ""} are ${active.join(" și ")}.`);
  if (isKnown(p.grit)) out.push(`Granulația este ${p.grit.toLowerCase()}${isKnown(p.colorCode) ? `, marcată cu inel ${p.colorCode.toLowerCase().replace(" / ", " sau ")}` : ""}.`);
  if (p.recommendedRpm) out.push(`Turație recomandată: ${p.recommendedRpm.replace(/\s*rpm\s*$/i, "")} rpm.`);
  if (familySize > 1) out.push(`Același instrument există în ${familySize} variante (alte tije, diametre sau granulații), listate mai jos.`);
  out.push(
    p.priceLei != null
      ? `Costă ${formatLei(p.priceLei)} cu TVA, per bucată; livrarea este gratuită pentru comenzile de peste ${SHIPPING.freeFromLei} lei.`
      : "Prețul se oferă la cerere: trimite-ne codul și cantitatea și revenim cu o ofertă.",
  );
  return out.join(" ");
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProductBySlug(slug);
  if (!p) return { title: "Produs indisponibil", robots: { index: false, follow: false } };
  const title = pageTitle(p);
  const url = `/produs/${p.slug}`;
  return {
    title,
    description: describe(p),
    alternates: { canonical: url },
    openGraph: openGraph({
      title,
      description: describe(p),
      url,
      images: p.image ? [{ url: absoluteUrl(p.image), alt: `${displayName(p.name, p.sku)} ACURATA ${p.sku}` }] : undefined,
    }),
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
    ["Catalog", LINE_INFO[p.line].title],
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
  const lineTitle = LINE_INFO[product.line].title;
  const lineUrl = lineHref(product.line);
  const bullets = (product.bulletsShort ?? []).filter((b) => !/^cod produs|^compatibilitate/i.test(b));

  const stock =
    product.stockStatus === "in_stock" ? "În stoc" : product.stockStatus === "low_stock" ? "Stoc limitat" : "La comandă";

  const url = absoluteUrl(`/produs/${product.slug}`);
  const categoryUrl = `${lineUrl}/${slugify(product.category)}`;
  const imageAlt = `${displayName(product.name, product.sku)} ACURATA ${product.sku}`;
  const summary = variantSummary(product);

  // Google only accepts Product markup with a price, so codes with "preț la cerere" get breadcrumbs only.
  const productJsonLd =
    product.priceLei != null
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          "@id": `${url}#product`,
          url,
          name: `${displayName(product.name, product.sku)}${summary ? `, ${summary}` : ""}`,
          sku: product.sku,
          mpn: product.isoCode || product.sku,
          category: `${lineTitle} > ${product.category}`,
          image: product.image ? [absoluteUrl(product.image)] : undefined,
          description: productText(product, variants.length),
          brand: { "@type": "Brand", name: "ACURATA" },
          manufacturer: { "@type": "Organization", name: "acurata GmbH & Co. KGaA" },
          material: isKnown(product.material) ? product.material : undefined,
          color: isKnown(product.colorCode) ? product.colorCode : undefined,
          inProductGroupWithID: variants.length > 1 ? familyKey(product) : undefined,
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "RON",
            price: product.priceLei,
            availability: product.stockStatus === "backorder" ? "https://schema.org/BackOrder" : "https://schema.org/InStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@id": ORGANIZATION_ID },
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingRate: {
                "@type": "MonetaryAmount",
                value: product.priceLei >= SHIPPING.freeFromLei ? 0 : SHIPPING.feeLei,
                currency: "RON",
              },
              shippingDestination: { "@type": "DefinedRegion", addressCountry: "RO" },
            },
          },
        }
      : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Acasă", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: lineTitle, item: absoluteUrl(lineUrl) },
      { "@type": "ListItem", position: 3, name: product.category, item: absoluteUrl(categoryUrl) },
      { "@type": "ListItem", position: 4, name: `${displayName(product.name, product.sku)} ${product.sku}`, item: url },
    ],
  };

  return (
    <div className="space-y-16">
      <JsonLd data={productJsonLd ? [productJsonLd, breadcrumbJsonLd] : breadcrumbJsonLd} />
      <MobileBuyBar product={snap} />

      <div>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-fg">
            Acasă
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href={lineUrl} className="hover:text-fg">
            {lineTitle}
          </Link>
          {product.category && (
            <>
              <ChevronRight className="size-3.5" />
              <Link href={categoryUrl} className="hover:text-fg">
                {product.category}
              </Link>
            </>
          )}
        </nav>

        <section className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductImage
              src={product.image}
              alt={imageAlt}
              priority
              inset="lg"
              sizes="(min-width: 1024px) 620px, 100vw"
              className="aspect-[4/3] rounded-2xl border border-line sm:aspect-square"
            />
          </div>

          <div>
            <Link href={lineUrl} className="text-sm font-medium text-primary hover:underline">
              {lineTitle}
            </Link>
            <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
              {snap.name}
              {summary && <span className="mt-1.5 block text-lg font-normal tracking-normal text-muted-foreground md:text-xl">{summary}</span>}
            </h1>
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

            <h2 className="mt-10 text-lg font-semibold">Descriere</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-fg/85">{productText(product, variants.length)}</p>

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
