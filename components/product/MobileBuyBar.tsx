"use client";

import { useState } from "react";
import { Check, Mail, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/product/Price";
import { quoteHref } from "@/components/product/ProductActions";
import type { ProductSnapshot } from "@/lib/checkout";
import { useHydrated } from "@/lib/use-hydrated";
import { cartCount, useCartStore } from "@/stores/useCartStore";

/** Phone-only bottom bar on product pages: price and the main action always under the thumb. */
export function MobileBuyBar({ product }: { product: ProductSnapshot }) {
  const hydrated = useHydrated();
  const add = useCartStore((s) => s.add);
  const openCart = useCartStore((s) => s.open);
  const count = useCartStore((s) => cartCount(s.items));
  const [added, setAdded] = useState(false);

  return (
    <div className="mobile-bar lg:hidden">
      <div className="mx-auto flex h-16 max-w-xl items-center gap-3 px-4">
        <button
          type="button"
          onClick={openCart}
          className="relative grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface"
          aria-label={`Coș, ${hydrated ? count : 0} produse`}
        >
          <ShoppingBag className="size-5" />
          {hydrated && count > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground ring-2 ring-surface">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <Price value={product.priceLei} />
          <p className="code truncate text-[11px] text-muted-foreground">{product.sku}</p>
        </div>
        {product.priceLei == null ? (
          <Button asChild size="lg" className="h-11 px-5">
            <a href={quoteHref(product)}>
              <Mail /> Cere ofertă
            </a>
          </Button>
        ) : (
          <Button
            size="lg"
            className="h-11 px-5"
            onClick={() => {
              add(product, 1);
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }}
          >
            {added ? <Check /> : <ShoppingBag />} {added ? "Adăugat" : "Adaugă"}
          </Button>
        )}
      </div>
    </div>
  );
}
