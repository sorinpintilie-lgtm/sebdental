import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { articles } from "@/data/articles";
import { JsonLd } from "@/components/JsonLd";
import { ORGANIZATION_ID, SITE_NAME, absoluteUrl, openGraph } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) return { title: "Ghid indisponibil", robots: { index: false, follow: false } };
  const url = `/ghiduri/${article.slug}`;
  return {
    title: article.title,
    description: article.excerpt,
    alternates: { canonical: url },
    openGraph: openGraph({ type: "article", title: `${article.title} | ${SITE_NAME}`, description: article.excerpt, url }),
  };
}

export default async function GhidPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = articles.find((a) => a.slug === slug);
  if (!article) notFound();
  const others = articles.filter((a) => a.slug !== slug).slice(0, 3);
  const url = absoluteUrl(`/ghiduri/${article.slug}`);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      "@id": `${url}#article`,
      headline: article.title,
      description: article.excerpt,
      url,
      mainEntityOfPage: url,
      inLanguage: "ro-RO",
      author: { "@id": ORGANIZATION_ID },
      publisher: { "@id": ORGANIZATION_ID },
      articleSection: "Ghiduri",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Acasă", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Ghiduri", item: absoluteUrl("/ghiduri") },
        { "@type": "ListItem", position: 3, name: article.title, item: url },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <JsonLd data={jsonLd} />
      <Link href="/ghiduri" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-fg">
        <ArrowLeft className="size-4" /> Toate ghidurile
      </Link>
      <article className="prose-doc mt-6">
        <h1>{article.title}</h1>
        <p className="text-lg text-muted-foreground">{article.excerpt}</p>
        {article.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            <ul>
              {s.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-10">
          <Link href="/produse">Caută în catalog</Link> sau folosește <Link href="/comanda-rapida">comanda rapidă după cod</Link>.
        </p>
      </article>

      {others.length > 0 && (
        <aside className="mt-16 border-t border-line pt-8">
          <p className="text-sm font-semibold">Alte ghiduri</p>
          <ul className="mt-4 space-y-3">
            {others.map((a) => (
              <li key={a.id}>
                <Link href={`/ghiduri/${a.slug}`} className="text-primary hover:underline">
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
