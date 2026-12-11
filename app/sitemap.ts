import type { MetadataRoute } from "next";
import { articles } from "@/data/articles";
import { getLines } from "@/lib/catalog";
import { products } from "@/data/products";
import { SITE_UPDATED, absoluteUrl } from "@/lib/seo";

type Entry = MetadataRoute.Sitemap[number];

/** Every indexable page: home, both catalogs, every category, every product (with its photo), guides, info pages. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(SITE_UPDATED);
  const page = (path: string, changeFrequency: Entry["changeFrequency"], priority: number, images?: string[]): Entry => ({
    url: absoluteUrl(path),
    lastModified,
    changeFrequency,
    priority,
    ...(images?.length ? { images } : {}),
  });

  const core = [
    page("/", "weekly", 1),
    page("/produse", "weekly", 0.9),
    page("/comanda-rapida", "monthly", 0.5),
    page("/ghiduri", "monthly", 0.6),
    page("/contact", "yearly", 0.5),
    page("/despre-noi", "yearly", 0.5),
  ];

  const catalog = getLines().flatMap((line) => [
    page(line.href, "weekly", 0.9),
    ...line.categories.map((c) => page(`${line.href}/${c.slug}`, "weekly", 0.8)),
  ]);

  const productPages = products.map((p) => page(`/produs/${p.slug}`, "weekly", 0.7, p.image ? [absoluteUrl(p.image)] : undefined));

  const guides = articles.map((a) => page(`/ghiduri/${a.slug}`, "monthly", 0.6));

  const legal = ["/termeni-si-conditii", "/politica-de-retur", "/gdpr", "/politica-cookies"].map((path) => page(path, "yearly", 0.2));

  return [...core, ...catalog, ...productPages, ...guides, ...legal];
}
