import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { products } from "@/data/products";
import { ProductCard } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { familyKey, getBrandBySlug, getBrands, slugify } from "@/lib/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return getBrands().map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const brand = getBrandBySlug(slug);
  if (!brand) return { title: "Brand indisponibil", robots: { index: false, follow: false } };
  return {
    title: `Produse ${brand.name}`,
    description: `${brand.short} ${brand.count} produse ${brand.name} cu cod ISO în catalog.`,
    alternates: { canonical: `/branduri/${brand.slug}` },
  };
}

export default async function BrandPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const brand = getBrandBySlug(slug);
  if (!brand) notFound();

  const list = products.filter((p) => p.brand === brand.name);
  const byCategory = new Map<string, number>();
  list.forEach((p) => byCategory.set(p.category, (byCategory.get(p.category) ?? 0) + 1));
  const seenFamily = new Set<string>();
  const preview = [...list]
    .sort((a, b) => Number(!!b.image) - Number(!!a.image) || Number(b.isBestseller) - Number(a.isBestseller))
    .filter((p) => {
      const k = familyKey(p);
      if (seenFamily.has(k)) return false;
      seenFamily.add(k);
      return true;
    })
    .slice(0, 8);

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{brand.name}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        {brand.short} {brand.origin && `Producător din ${brand.origin}.`}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {[...byCategory.entries()].map(([cat, n]) => (
          <Link
            key={cat}
            href={`/produse?brand=${encodeURIComponent(brand.name)}&categorie=${slugify(cat)}`}
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm hover:border-fg/25"
          >
            {cat} <span className="text-muted-foreground">{n}</span>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {preview.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>

      {list.length > preview.length && (
        <div className="mt-8 flex justify-center">
          <Button asChild size="lg" variant="outline">
            <Link href={`/produse?brand=${encodeURIComponent(brand.name)}`}>
              Toate cele {list.length} produse {brand.name} <ArrowRight />
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
