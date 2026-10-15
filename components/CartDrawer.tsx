"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product/ProductImage";
import { formatLei, shippingFor, SHIPPING } from "@/lib/shop";
import { useHydrated } from "@/lib/use-hydrated";
import { cartCount, cartSubtotal, useCartStore } from "@/stores/useCartStore";

export function CartDrawer() {
  const hydrated = useHydrated();
  const { isOpen, close, items, setQty, remove } = useCartStore();
  const lines = hydrated ? items : [];
  const subtotal = cartSubtotal(lines);
  const shipping = shippingFor(subtotal);
  const missing = Math.max(0, SHIPPING.freeFromLei - subtotal);

  return (
    <Sheet open={isOpen} onOpenChange={(o) => (!o ? close() : null)}>
      <SheetContent className="flex w-full flex-col gap-0 border-l border-line bg-surface p-0 sm:max-w-md">
        <SheetHeader className="border-b border-line px-5 py-4">
          <SheetTitle className="text-left text-lg">Coșul tău</SheetTitle>
          <SheetDescription className="text-left">
            {lines.length ? `${cartCount(lines)} produse` : "Niciun produs adăugat încă"}
          </SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <div className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent-ink">
              <ShoppingBag className="size-6" />
            </div>
            <div>
              <p className="font-medium">Coșul este gol</p>
              <p className="mt-1 text-sm text-muted-foreground">Caută după cod sau răsfoiește catalogul pe categorii.</p>
            </div>
            <div className="flex gap-2">
              <Button asChild onClick={close}>
                <Link href="/produse">Vezi produsele</Link>
              </Button>
              <Button asChild variant="outline" onClick={close}>
                <Link href="/comanda-rapida">Comandă după cod</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {lines.map(({ productId, qty, product }) => (
                <li key={productId} className="flex gap-3 py-4">
                  <Link href={`/produs/${product.slug}`} onClick={close} className="shrink-0">
                    <ProductImage src={product.image} alt={product.name} sizes="72px" inset="sm" className="size-[72px] rounded-lg border border-line" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/produs/${product.slug}`} onClick={close} className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary">
                      {product.name}
                    </Link>
                    <span className="code mt-0.5 text-[11px] text-muted-foreground">{product.sku}</span>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex h-8 items-center rounded-lg border border-line">
                        <button
                          type="button"
                          className="grid h-full w-8 place-items-center text-muted-foreground hover:text-fg disabled:opacity-40"
                          onClick={() => setQty(productId, qty - 1)}
                          disabled={qty <= 1}
                          aria-label="Scade cantitatea"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
                        <button
                          type="button"
                          className="grid h-full w-8 place-items-center text-muted-foreground hover:text-fg"
                          onClick={() => setQty(productId, qty + 1)}
                          aria-label="Crește cantitatea"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold tabular-nums">{formatLei((product.priceLei ?? 0) * qty)}</span>
                        <button
                          type="button"
                          onClick={() => remove(productId)}
                          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-danger-soft hover:text-danger"
                          aria-label={`Elimină ${product.sku} din coș`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-3 border-t border-line bg-surface px-5 py-5">
              {missing > 0 ? (
                <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent-ink">
                  Mai adaugă {formatLei(missing)} pentru livrare gratuită.
                </p>
              ) : (
                <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-accent-ink">Livrarea este gratuită pentru această comandă.</p>
              )}
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums">{formatLei(subtotal)}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>Livrare</dt>
                  <dd className="tabular-nums">{shipping === 0 ? "Gratuită" : formatLei(shipping)}</dd>
                </div>
                <div className="flex justify-between pt-1 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatLei(subtotal + shipping)}</dd>
                </div>
              </dl>
              <Button asChild size="lg" className="w-full" onClick={close}>
                <Link href="/checkout">Finalizează comanda</Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
