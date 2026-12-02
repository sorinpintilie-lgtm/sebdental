"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { BookOpen, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const PdfFlipbook = dynamic(() => import("@/components/PdfFlipbook"), {
  ssr: false,
  loading: () => <div className="h-[520px] animate-pulse rounded-lg bg-surface-2" aria-label="Se încarcă catalogul" />,
});

const CATALOGS = [
  { title: "Catalog ACURATA Cabinet", file: "/Praxiskatalog.pdf", size: "39 MB" },
  { title: "Catalog ACURATA Laborator", file: "/acurata-laborator.pdf", size: "9 MB" },
];

/** The PDFs are large, so nothing is downloaded until someone opens a catalog. */
function CatalogCard({ title, file, size }: (typeof CATALOGS)[number]) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">PDF, {size}</p>
        </div>
        <div className="flex items-center gap-2">
          {!open && (
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              <BookOpen /> Răsfoiește
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <a href={file} target="_blank" rel="noopener">
              <Download /> Descarcă
            </a>
          </Button>
        </div>
      </div>
      {open && (
        <div className="mt-4">
          <PdfFlipbook title={title} file={file} />
        </div>
      )}
    </article>
  );
}

export function CatalogSection() {
  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Cataloage PDF</h2>
      <p className="mt-2 max-w-xl text-muted-foreground">Cataloagele ACURATA pentru cabinet și laborator. Codurile din ele se caută direct în magazin.</p>
      <div className="mt-8 grid items-start gap-4 lg:grid-cols-2">
        {CATALOGS.map((c) => (
          <CatalogCard key={c.file} {...c} />
        ))}
      </div>
    </section>
  );
}

export default CatalogSection;
