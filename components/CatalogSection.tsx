"use client";

import dynamic from "next/dynamic";
import { Download } from "lucide-react";

const PdfFlipbook = dynamic(() => import("@/components/PdfFlipbook"), {
  ssr: false,
  loading: () => <div className="h-[520px] animate-pulse rounded-lg bg-surface-2" aria-label="Se încarcă catalogul" />,
});

const CATALOGS = [
  { title: "Catalog laborator Edenta", file: "/EDENTA%20LABORATOR_230822_140644.pdf" },
  { title: "Catalog cabinet (Praxiskatalog)", file: "/Praxiskatalog.pdf" },
];

export function CatalogSection() {
  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Cataloage PDF</h2>
      <p className="mt-2 max-w-xl text-muted-foreground">Răsfoiește cataloagele producătorilor. Codurile din ele se caută direct în magazin.</p>
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        {CATALOGS.map((c) => (
          <article key={c.file} className="rounded-xl border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-medium">{c.title}</p>
              <a href={c.file} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                <Download className="size-4" /> PDF
              </a>
            </div>
            <PdfFlipbook title={c.title} file={c.file} />
          </article>
        ))}
      </div>
    </section>
  );
}

export default CatalogSection;
