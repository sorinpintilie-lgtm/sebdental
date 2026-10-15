"use client";

import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const OPEN_EVENT = "open-catalog-filters";

/**
 * The filter list is rendered once: a sticky sidebar on desktop, and the same element
 * shown as a bottom sheet on phones/tablets. Filter links navigate in place, so the sheet
 * stays open while several filters are combined.
 */
export function FilterPanel({ total, children }: { total: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      {open && <div className="fixed inset-0 z-50 bg-black/40 animate-in fade-in lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <div
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-label={open ? "Filtre" : undefined}
        className={cn(
          open
            ? "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl border-t border-line bg-surface shadow-[var(--shadow-pop)] animate-in slide-in-from-bottom duration-300"
            : "hidden",
          "lg:static lg:z-auto lg:flex lg:max-h-none lg:flex-col lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:animate-none",
        )}
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-4 lg:hidden">
          <p className="text-lg font-semibold">Filtre</p>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            className="-mr-2 grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-surface-2"
            aria-label="Închide filtrele"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 lg:overflow-visible lg:px-0">{children}</div>
        <div className="border-t border-line p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
          <Button size="lg" className="w-full" onClick={() => setOpen(false)}>
            Vezi {total.toLocaleString("ro-RO")} {total === 1 ? "produs" : "produse"}
          </Button>
        </div>
      </div>
    </>
  );
}

export function FilterTrigger({ active }: { active: number }) {
  return (
    <Button variant="outline" className="h-11 flex-1 lg:hidden" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}>
      <SlidersHorizontal /> Filtre
      {active > 0 && (
        <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{active}</span>
      )}
    </Button>
  );
}
