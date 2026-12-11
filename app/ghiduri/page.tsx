import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { articles } from "@/data/articles";
import { CatalogSection } from "@/components/CatalogSection";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "Ghiduri și cataloage",
  "Ghiduri practice despre codurile ISO, granulație și compatibilitatea FG/RA/HP, plus cataloagele PDF ACURATA pentru cabinet și laborator.",
  "/ghiduri",
);

export default function GhiduriPage() {
  return (
    <div className="space-y-16">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Ghiduri și cataloage</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">Răspunsuri scurte la întrebările care apar cel mai des la comanda de freze.</p>
        <ul className="mt-10 divide-y divide-line border-y border-line">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/ghiduri/${a.slug}`} className="group grid gap-1 py-6 md:grid-cols-[1fr_auto] md:items-center md:gap-8">
                <span>
                  <span className="block text-lg font-medium group-hover:text-primary">{a.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{a.excerpt}</span>
                </span>
                <ArrowRight className="hidden size-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary md:block" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <CatalogSection />
    </div>
  );
}
