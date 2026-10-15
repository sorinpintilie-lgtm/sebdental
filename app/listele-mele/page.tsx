"use client";

import Link from "next/link";
import { Heart, Mail, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product/ProductImage";
import { Price } from "@/components/product/Price";
import { quoteHref } from "@/components/product/ProductActions";
import { useHydrated } from "@/lib/use-hydrated";
import { useCartStore } from "@/stores/useCartStore";
import { useWishlistStore } from "@/stores/useWishlistStore";

export default function FavoritePage() {
  const hydrated = useHydrated();
  const { items, remove, clear } = useWishlistStore();
  const add = useCartStore((s) => s.add);
  const openCart = useCartStore((s) => s.open);
  const list = hydrated ? items : [];
  const buyable = list.filter((p) => p.priceLei != null);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Favorite</h1>
          <p className="mt-2 text-muted-foreground">Produsele salvate rămân pe acest dispozitiv, gata pentru următoarea comandă.</p>
        </div>
        {buyable.length > 0 && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={clear}>
              Golește lista
            </Button>
            <Button
              onClick={() => {
                buyable.forEach((p) => add(p, 1, false));
                openCart();
              }}
            >
              Adaugă tot în coș ({buyable.length})
            </Button>
          </div>
        )}
      </div>

      {!hydrated ? (
        <div className="mt-8 h-64 animate-pulse rounded-xl bg-surface-2" />
      ) : list.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <Heart className="size-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-4 font-medium">Nu ai produse favorite</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">Apasă pe inimioara de pe orice produs ca să-l salvezi pentru comenzile recurente.</p>
          <Button asChild className="mt-5">
            <Link href="/produse">Vezi produsele</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line rounded-xl border border-line bg-surface">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-4 p-4">
              <Link href={`/produs/${p.slug}`} className="shrink-0">
                <ProductImage src={p.image} alt="" sizes="64px" inset="sm" className="size-16 rounded-lg border border-line" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/produs/${p.slug}`} className="line-clamp-1 font-medium hover:text-primary">
                  {p.name}
                </Link>
                <p className="code text-xs text-muted-foreground">{p.sku}</p>
              </div>
              <Price value={p.priceLei} className="hidden sm:block" />
              {p.priceLei == null ? (
                <Button asChild variant="outline" size="sm">
                  <a href={quoteHref(p)}>
                    <Mail /> Ofertă
                  </a>
                </Button>
              ) : (
                <Button size="sm" onClick={() => add(p, 1)}>
                  În coș
                </Button>
              )}
              <button
                type="button"
                onClick={() => remove(p.id)}
                className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-danger-soft hover:text-danger"
                aria-label={`Elimină ${p.sku} din favorite`}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
