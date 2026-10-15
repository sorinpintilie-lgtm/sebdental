"use client";

import Link from "next/link";
import { PackageOpen, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product/ProductImage";
import { formatLei } from "@/lib/shop";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/useCartStore";
import { useOrdersStore, type LocalOrderStatus } from "@/stores/useOrdersStore";

const STATUS: Record<LocalOrderStatus, { label: string; cls: string }> = {
  paid: { label: "Plătită", cls: "bg-accent-soft text-accent-ink" },
  pending: { label: "În așteptare", cls: "bg-surface-2 text-muted-foreground" },
  failed: { label: "Neplătită", cls: "bg-danger-soft text-danger" },
  refunded: { label: "Rambursată", cls: "bg-surface-2 text-muted-foreground" },
};

export function OrdersList() {
  const hydrated = useHydrated();
  const orders = useOrdersStore((s) => s.orders);
  const add = useCartStore((s) => s.add);
  const openCart = useCartStore((s) => s.open);

  if (!hydrated) return <div className="mt-8 h-48 animate-pulse rounded-xl bg-surface-2" />;

  if (orders.length === 0) {
    return (
      <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-16 text-center">
        <PackageOpen className="size-8 text-muted-foreground" strokeWidth={1.5} />
        <p className="mt-4 font-medium">Nicio comandă încă</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">După prima comandă, o găsești aici, gata de repetat.</p>
        <div className="mt-5 flex gap-2">
          <Button asChild>
            <Link href="/produse">Vezi produsele</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/listele-mele">Favorite</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ul className="mt-8 space-y-4">
      {orders.map((o) => (
        <li key={o.orderId} className="rounded-xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="code font-medium">{o.orderId}</p>
              <p className="text-sm text-muted-foreground">
                {new Date(o.createdAt).toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" })}, {formatLei(o.total)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STATUS[o.status].cls)}>{STATUS[o.status].label}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  o.items.forEach((i) => add(i.product, i.qty, false));
                  openCart();
                }}
              >
                <RotateCcw /> Comandă din nou
              </Button>
            </div>
          </div>
          <ul className="mt-4 flex gap-2 overflow-x-auto">
            {o.items.map((i) => (
              <li key={i.product.id} className="relative shrink-0" title={`${i.product.name} x${i.qty}`}>
                <Link href={`/produs/${i.product.slug}`}>
                  <ProductImage src={i.product.image} alt={i.product.name} sizes="56px" inset="sm" className="size-14 rounded-lg border border-line" />
                </Link>
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-fg px-1 text-[10px] font-semibold text-bg">
                  {i.qty}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
