import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { getBrands } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Branduri de freze dentare",
  description: "Producătorii de instrumentar rotativ dentar disponibili în catalog: Komet, NTI, ACURATA, Edenta și alții.",
  alternates: { canonical: "/branduri" },
};

export default function BranduriPage() {
  const brands = getBrands();
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Branduri</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">Producătorii din catalog, cu numărul de produse disponibile pentru fiecare.</p>
      <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((b) => (
          <li key={b.slug}>
            <Link href={`/branduri/${b.slug}`} className="group flex h-full flex-col rounded-xl border border-line bg-surface p-6 transition-colors hover:border-fg/25">
              <div className="flex items-start justify-between gap-4">
                <p className="text-xl font-semibold tracking-tight">{b.name}</p>
                <ArrowUpRight className="size-5 text-muted-foreground group-hover:text-primary" />
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{b.short}</p>
              <p className="mt-5 text-sm">
                <span className="font-medium tabular-nums">{b.count}</span> <span className="text-muted-foreground">produse{b.origin ? `, ${b.origin}` : ""}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
