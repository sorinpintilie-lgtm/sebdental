"use client";

import Link from "next/link";
import { useState } from "react";
import { GitCompareArrows, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ProductImage } from "@/components/product/ProductImage";
import { Price } from "@/components/product/Price";
import type { ProductSnapshot } from "@/lib/checkout";
import { formatMm, isKnown, shankLabel } from "@/lib/catalog-shared";
import { useHydrated } from "@/lib/use-hydrated";
import { useCompareStore } from "@/stores/useCompareStore";

const dash = (v: string | null | undefined) => (isKnown(v) ? v : "-");

const rows: [string, (p: ProductSnapshot) => React.ReactNode][] = [
  ["Cod", (p) => <span className="code">{p.sku}</span>],
  ["Producător", (p) => dash(p.brand)],
  ["Tijă", (p) => shankLabel(p.shank)],
  ["Material", (p) => dash(p.material)],
  ["Formă", (p) => dash(p.shape)],
  ["Granulație", (p) => dash(p.grit)],
  ["Diametru", (p) => formatMm(p.diameterMm) || "-"],
  ["Turație", (p) => p.recommendedRpm || "-"],
  ["Preț", (p) => <Price value={p.priceLei} size="sm" />],
];

export function CompareBar() {
  const hydrated = useHydrated();
  const { items, toggle, clear } = useCompareStore();
  const [open, setOpen] = useState(false);

  if (!hydrated || items.length === 0) return null;

  return (
    <>
      <div className="fixed inset-x-3 bottom-[calc(var(--mobile-bar)+0.5rem)] z-40 mx-auto flex max-w-2xl lg:bottom-3 items-center gap-3 rounded-xl border border-line bg-surface/95 p-2.5 pl-4 shadow-[var(--shadow-pop)] backdrop-blur">
        <GitCompareArrows className="size-4 shrink-0 text-primary" />
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
          {items.map((p) => (
            <span key={p.id} className="code inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 py-1 pl-2.5 pr-1 text-[11px]">
              {p.sku}
              <button type="button" onClick={() => toggle(p)} className="grid size-4 place-items-center rounded-full hover:bg-line" aria-label={`Scoate ${p.sku} din comparație`}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={clear}>
          Golește
        </Button>
        <Button size="sm" onClick={() => setOpen(true)} disabled={items.length < 2}>
          Compară ({items.length})
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[min(1100px,96vw)] gap-0 border-line bg-surface p-0 sm:rounded-xl">
          <DialogHeader className="border-b border-line px-6 py-4">
            <DialogTitle>Comparare produse</DialogTitle>
            <DialogDescription>Diferențele tehnice dintre produsele selectate.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[72vh] overflow-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr>
                  <th className="w-36 p-4" />
                  {items.map((p) => (
                    <th key={p.id} className="p-4 text-left align-top font-normal">
                      <ProductImage src={p.image} alt="" sizes="160px" inset="sm" className="aspect-[4/3] w-full max-w-40 rounded-lg border border-line" />
                      <Link href={`/produs/${p.slug}`} onClick={() => setOpen(false)} className="mt-2 line-clamp-2 block font-medium hover:text-primary">
                        {p.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, get], i) => (
                  <tr key={label} className={i % 2 === 0 ? "bg-surface-2/60" : undefined}>
                    <td className="px-4 py-2.5 text-muted-foreground">{label}</td>
                    {items.map((p) => (
                      <td key={p.id} className="px-4 py-2.5">
                        {get(p)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
