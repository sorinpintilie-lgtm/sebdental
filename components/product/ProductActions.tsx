"use client";

import { useState } from "react";
import { Check, GitCompareArrows, Heart, Mail, Minus, Plus, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_QTY, type ProductSnapshot } from "@/lib/checkout";
import { COMPANY } from "@/lib/shop";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/useCartStore";
import { useCompareStore, MAX_COMPARE } from "@/stores/useCompareStore";
import { useWishlistStore } from "@/stores/useWishlistStore";

export function quoteHref(p: Pick<ProductSnapshot, "name" | "sku">, qty = 1) {
  const subject = `Cerere ofertă ${p.sku}`;
  const body = `Bună ziua,\n\nVă rog să-mi trimiteți o ofertă pentru:\n${p.name}\nCod: ${p.sku}\nCantitate: ${qty}\n\nMulțumesc,`;
  return `mailto:${COMPANY.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Compact add-to-cart used on product cards. */
export function AddToCartIcon({ product }: { product: ProductSnapshot }) {
  const add = useCartStore((s) => s.add);
  const [done, setDone] = useState(false);

  if (product.priceLei == null) {
    return (
      <Button asChild variant="outline" size="icon-sm" aria-label={`Cere ofertă pentru ${product.sku}`}>
        <a href={quoteHref(product)}>
          <Mail />
        </a>
      </Button>
    );
  }

  return (
    <Button
      size="icon-sm"
      aria-label={`Adaugă ${product.sku} în coș`}
      onClick={() => {
        add(product, 1);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      {done ? <Check /> : <ShoppingBag />}
    </Button>
  );
}

/** Quantity stepper + add-to-cart used on the product page. */
export function AddToCartPanel({ product }: { product: ProductSnapshot }) {
  const add = useCartStore((s) => s.add);
  const [qty, setQty] = useState(1);
  const clamp = (n: number) => Math.min(MAX_QTY, Math.max(1, Math.floor(n) || 1));

  return (
    <div className="flex items-stretch gap-2">
      <div className="flex h-12 shrink-0 items-center rounded-lg border border-line bg-surface">
        <button
          type="button"
          className="grid h-full w-10 place-items-center text-muted-foreground hover:text-fg disabled:opacity-40 sm:w-11"
          onClick={() => setQty((q) => clamp(q - 1))}
          disabled={qty <= 1}
          aria-label="Scade cantitatea"
        >
          <Minus className="size-4" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QTY}
          value={qty}
          onChange={(e) => setQty(clamp(Number(e.target.value)))}
          className="h-full w-10 bg-transparent text-center text-base font-medium tabular-nums outline-none sm:w-12"
          aria-label="Cantitate"
        />
        <button
          type="button"
          className="grid h-full w-10 place-items-center text-muted-foreground hover:text-fg sm:w-11"
          onClick={() => setQty((q) => clamp(q + 1))}
          aria-label="Crește cantitatea"
        >
          <Plus className="size-4" />
        </button>
      </div>

      {product.priceLei == null ? (
        <Button asChild size="lg" className="min-w-0 flex-1 px-3">
          <a href={quoteHref(product, qty)}>
            <Mail /> Cere ofertă
          </a>
        </Button>
      ) : (
        <Button size="lg" className="min-w-0 flex-1 px-3 sm:min-w-48" onClick={() => add(product, qty)}>
          <ShoppingBag /> Adaugă în coș
        </Button>
      )}
      <FavoriteButton product={product} size="lg" className="shrink-0" />
    </div>
  );
}

export function FavoriteButton({
  product,
  size = "sm",
  className,
}: {
  product: ProductSnapshot;
  size?: "sm" | "lg";
  className?: string;
}) {
  const hydrated = useHydrated();
  const active = useWishlistStore((s) => s.items.some((p) => p.id === product.id)) && hydrated;
  const toggle = useWishlistStore((s) => s.toggle);
  return (
    <Button
      type="button"
      variant="outline"
      size={size === "lg" ? "icon-lg" : "icon-xs"}
      aria-pressed={active}
      aria-label={active ? "Elimină din favorite" : "Salvează la favorite"}
      onClick={() => toggle(product)}
      className={cn(size === "sm" && "rounded-full border-transparent bg-surface/90 shadow-sm backdrop-blur", className)}
    >
      <Heart className={cn(active && "fill-danger text-danger")} />
    </Button>
  );
}

export function CompareToggle({ product }: { product: ProductSnapshot }) {
  const hydrated = useHydrated();
  const items = useCompareStore((s) => s.items);
  const toggle = useCompareStore((s) => s.toggle);
  const active = hydrated && items.some((p) => p.id === product.id);
  const full = hydrated && !active && items.length >= MAX_COMPARE;
  return (
    <button
      type="button"
      onClick={() => toggle(product)}
      disabled={full}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-fg disabled:opacity-50",
        active && "text-accent-ink",
      )}
      title={full ? `Poți compara maximum ${MAX_COMPARE} produse` : undefined}
    >
      <GitCompareArrows className="size-3.5" />
      {active ? "În comparație" : "Compară"}
    </button>
  );
}
