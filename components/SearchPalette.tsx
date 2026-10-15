"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ProductImage } from "@/components/product/ProductImage";
import { Price } from "@/components/product/Price";
import type { ProductSnapshot } from "@/lib/checkout";

export function SearchPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ProductSnapshot[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const reqId = useRef(0);

  useEffect(() => {
    const openPalette = () => {
      setQ("");
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((s) => !s);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-search-palette", openPalette);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-search-palette", openPalette);
    };
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setResults([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}&limit=8`);
        const data = await res.json();
        if (id !== reqId.current) return;
        setResults(data.results ?? []);
        setTotal(data.total ?? 0);
      } catch {
        if (id === reqId.current) setResults([]);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, 160);
    return () => clearTimeout(t);
  }, [q]);

  const go = (href: string) => {
    router.push(href);
    setOpen(false);
  };
  const allHref = q.trim() ? `/produse?q=${encodeURIComponent(q.trim())}` : "/produse";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="top-0 h-dvh max-w-none translate-y-0 gap-0 overflow-hidden rounded-none border-0 bg-surface p-0 sm:top-[12vh] sm:h-auto sm:max-w-2xl sm:rounded-xl sm:border sm:border-line sm:shadow-[var(--shadow-pop)]"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Căutare în catalog</DialogTitle>
        <Command shouldFilter={false} className="relative flex h-full flex-col bg-surface">
          <CommandInput
            placeholder="Cod produs (ex. 806 314 001), nume, formă, brand..."
            className="pr-12 sm:pr-0"
            value={q}
            onValueChange={setQ}
            onKeyDown={(e) => {
              if (e.key === "Enter" && q.trim() && !results.length) {
                e.preventDefault();
                go(allHref);
              }
            }}
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-2 top-2 grid size-10 place-items-center rounded-lg text-sm font-medium text-primary sm:hidden"
            aria-label="Închide căutarea"
          >
            <X className="size-5" />
          </button>
          <CommandList className="max-h-none flex-1 pb-[env(safe-area-inset-bottom)] sm:max-h-[60vh] sm:flex-none">
            {q.trim() && !loading && <CommandEmpty>Niciun produs pentru „{q.trim()}”.</CommandEmpty>}
            {!q.trim() && (
              <div className="flex items-center gap-3 px-4 py-6 text-sm text-muted-foreground">
                <Search className="size-4" />
                Scrie un cod de produs, chiar și parțial sau fără spații.
              </div>
            )}
            {loading && results.length === 0 && (
              <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Se caută...
              </div>
            )}
            {results.length > 0 && (
              <CommandGroup heading={`${total} rezultate`}>
                {results.map((p) => (
                  <CommandItem key={p.id} value={p.id} onSelect={() => go(`/produs/${p.slug}`)} className="gap-3 py-2">
                    <ProductImage src={p.image} alt="" sizes="48px" inset="sm" className="size-12 shrink-0 rounded-lg border border-line" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="code truncate text-xs text-muted-foreground">
                        {p.sku} <span className="font-sans">· {p.brand}</span>
                      </p>
                    </div>
                    <Price value={p.priceLei} size="sm" />
                  </CommandItem>
                ))}
                <CommandItem value="__all" onSelect={() => go(allHref)} className="justify-between py-3 text-primary">
                  Vezi toate cele {total} rezultate <ArrowRight className="size-4" />
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
