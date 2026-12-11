import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { toSnapshot } from "@/lib/checkout";
import { familyTitle, getFamily, isKnown, toListingItem, type ListingItem } from "@/lib/catalog";
import { ProductImage } from "@/components/product/ProductImage";
import { Price } from "@/components/product/Price";
import { AddToCartIcon, CompareToggle, FavoriteButton } from "@/components/product/ProductActions";
import { Button } from "@/components/ui/button";
import { formatLei } from "@/lib/shop";

/** Shared leading code groups of a family, e.g. "806 314 001 ..." */
function familyCode(skus: string[]): string {
  const split = skus.map((s) => s.trim().split(/\s+/));
  const first = split[0];
  let n = 0;
  while (n < first.length && split.every((g) => g[n] === first[n])) n++;
  if (n === first.length) return skus[0];
  return n === 0 ? skus[0] : `${first.slice(0, n).join(" ")} …`;
}

export function ProductCard({ product, item, priority }: { product: Product; item?: ListingItem; priority?: boolean }) {
  const info = item ?? toListingItem(product);
  const isFamily = info.familySize > 1;
  const snap = toSnapshot(product);
  const href = `/produs/${product.slug}`;
  const title = familyTitle(product);

  const code = isFamily && info.matching > 1 ? familyCode(getFamily(product).map((p) => p.sku)) : product.sku;

  const chips = isFamily
    ? [info.shanks.join(" / "), `${info.familySize} variante`].filter(Boolean)
    : ([
        product.shank,
        isKnown(product.grit) ? product.grit : null,
        product.diameterMm != null ? `Ø ${String(product.diameterMm).replace(".", ",")}` : null,
      ].filter(Boolean) as string[]);

  const priceRange = isFamily && info.minPrice != null && info.maxPrice != null && info.minPrice !== info.maxPrice;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-[border-color,box-shadow] duration-200 hover:border-fg/20 hover:shadow-[var(--shadow-card)]">
      <Link href={href} className="block" tabIndex={-1} aria-hidden>
        <ProductImage
          src={product.image}
          alt={`${title} ACURATA ${product.sku}`}
          priority={priority}
          sizes="(min-width: 1280px) 280px, (min-width: 768px) 30vw, 50vw"
          className="aspect-[4/3] border-b border-line"
        />
      </Link>
      <div className="absolute right-2 top-2 z-10">
        <FavoriteButton product={snap} />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span>{isKnown(product.brand) ? product.brand : product.category}</span>
          <span className="code text-[11px]">{code}</span>
        </div>
        <Link href={href} className="text-[15px] font-medium leading-snug after:absolute after:inset-0 hover:text-primary">
          <span className="line-clamp-2">{title}</span>
        </Link>
        {chips.length > 0 && (
          <ul className="flex flex-wrap gap-1">
            {chips.map((c, i) => (
              <li
                key={c}
                className={
                  isFamily && i === chips.length - 1
                    ? "rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-ink"
                    : "rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                }
              >
                {c}
              </li>
            ))}
          </ul>
        )}
        <div className="relative z-10 mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="flex min-w-0 flex-col gap-1">
            {priceRange ? (
              <span className="text-lg font-semibold tabular-nums tracking-tight">
                <span className="text-sm font-normal text-muted-foreground">de la </span>
                {formatLei(info.minPrice!)}
              </span>
            ) : (
              <Price value={isFamily ? info.minPrice : product.priceLei} />
            )}
            {!isFamily && (
              <span className="hidden sm:block">
                <CompareToggle product={snap} />
              </span>
            )}
          </div>
          {isFamily ? (
            <Button asChild size="sm" variant="soft" className="h-10 shrink-0 px-3 sm:h-9">
              <Link href={href}>
                Alege <ChevronRight className="-mr-1" />
              </Link>
            </Button>
          ) : (
            <AddToCartIcon product={snap} />
          )}
        </div>
      </div>
    </article>
  );
}
