// Titles, descriptions, intro text and indexing rules for the catalog listing pages.
import type { Metadata } from "next";
import { FILTER_KEYS, LINE_INFO, categoryBySlug, lineBySlug, lineHref, listingHref, type ListingParams } from "@/lib/catalog";
import type { ProductCategory, ProductLine } from "@/lib/types";
import { openGraph } from "@/lib/seo";

/** Where the products of a line are used, as it reads after "pentru". */
const LINE_FOR: Record<ProductLine, string> = { Cabinet: "cabinet", Laborator: "laborator" };

export const LINE_SEO: Record<ProductLine, { title: string; description: string; intro: string }> = {
  Cabinet: {
    title: "Freze dentare ACURATA pentru cabinet stomatologic",
    description:
      "Catalogul ACURATA Cabinet: freze diamantate și carbid pentru turbină și contraunghi, freze chirurgicale, polipanți, perii de profilaxie și discuri. Prețuri cu TVA, livrare în toată România.",
    intro:
      "Instrumentar rotativ ACURATA pentru medicul stomatolog: freze diamantate și carbid pentru turbină (FG) și contraunghi (RA), freze chirurgicale, polipanți pentru compozit și ceramică și perii de profilaxie. Caută după codul ISO sau alege o categorie.",
  },
  Laborator: {
    title: "Freze dentare ACURATA pentru laborator de tehnică dentară",
    description:
      "Catalogul ACURATA Laborator: freze carbid și diamantate pentru piesa dreaptă, discuri de tăiere, polipanți, perii de lustruit și mandrine. Prețuri cu TVA, livrare în toată România.",
    intro:
      "Instrumentar rotativ ACURATA pentru tehnicianul dentar: freze carbid și diamantate pentru piesa dreaptă (HP), discuri de tăiere și separare, polipanți și perii de lustruit pentru metal, acrilat, ceramică și zirconiu, plus mandrine. Caută după codul ISO sau alege o categorie.",
  },
};

const CATEGORY_INTRO: Partial<Record<ProductCategory, Partial<Record<ProductLine, string>>>> = {
  "Freze diamantate": {
    Cabinet:
      "Freze diamantate ACURATA pentru turbină (FG) și contraunghi (RA), pentru prepararea cavităților și a bonturilor, ajustări și finisarea compozitului. Fiecare formă vine în mai multe diametre și granulații, marcate cu inelul colorat de pe tijă.",
    Laborator:
      "Freze diamantate ACURATA pentru piesa dreaptă (HP), folosite în laborator la ajustarea și finisarea ceramicii, zirconiei și compozitului. Granulația se recunoaște după inelul colorat de pe tijă.",
  },
  "Freze carbid": {
    Cabinet:
      "Freze carbid (carbură de wolfram) ACURATA pentru cabinet: excavarea cariilor, îndepărtarea obturațiilor, tăierea coroanelor și finisarea compozitului, pentru turbină și contraunghi.",
    Laborator:
      "Freze carbid ACURATA pentru piesa dreaptă, cu dantură de la fină la grosieră, pentru prelucrarea aliajelor, a acrilatului și a gipsului în laboratorul de tehnică dentară.",
  },
  "Freze chirurgie": {
    Cabinet:
      "Freze chirurgicale ACURATA pentru extracții, osteotomie și secționarea dinților, în variante pentru contraunghi și piesă dreaptă.",
  },
  Discuri: {
    Cabinet: "Discuri diamantate ACURATA pentru separări, ajustări interproximale și finisare în cabinet.",
    Laborator: "Discuri ACURATA pentru tăiere și separare în laborator: diamantate și abrazive, pentru aliaje, ceramică și gips.",
  },
  "Lustruire și polipanți": {
    Cabinet: "Polipanți ACURATA pentru cabinet, pentru compozit și ceramică, de la pre-lustruire până la luciul final.",
    Laborator: "Polipanți și gume de lustruit ACURATA pentru aliaje, acrilat, ceramică și zirconiu, în laboratorul de tehnică dentară.",
  },
  "Perii și profilaxie": {
    Cabinet: "Perii și cupe de profilaxie ACURATA pentru contraunghi, pentru curățarea profesională și lustruirea suprafețelor dentare.",
    Laborator: "Perii de lustruit ACURATA pentru piesa dreaptă, din păr natural și fibre sintetice, pentru luciu pe acrilat și aliaje.",
  },
  "Mandrine și accesorii": {
    Cabinet: "Mandrine și accesorii ACURATA pentru montarea discurilor și a polipanților în cabinet.",
    Laborator: "Mandrine ACURATA pentru piesa dreaptă (Snap-On, cu șurub și alte sisteme) pentru discuri și polipanți.",
  },
  Altele: {
    Laborator: "Alte instrumente ACURATA pentru laboratorul de tehnică dentară.",
  },
};

const categoryPhrase = (cat: ProductCategory) => (cat === "Altele" ? "Alte instrumente" : cat);

export function categoryIntro(cat: ProductCategory, line: ProductLine): string {
  return CATEGORY_INTRO[cat]?.[line] ?? `${categoryPhrase(cat)} ACURATA pentru ${LINE_FOR[line]}.`;
}

export interface ListingSeo {
  title: string;
  h1: string;
  description: string;
  intro: string | null;
  canonical: string;
  indexable: boolean;
  page: number;
  breadcrumbs: { name: string; href: string }[];
}

/** Everything a listing page needs for search engines, from its URL params. */
export function listingSeo(params: ListingParams): ListingSeo {
  const line = params.linie ? lineBySlug(params.linie) : undefined;
  const cat = params.categorie ? categoryBySlug(params.categorie) : undefined;
  const page = Math.max(1, Number.parseInt(params.pagina ?? "1", 10) || 1);
  const narrowed = Boolean(params.q || params.sort || FILTER_KEYS.some((k) => k !== "categorie" && params[k]));
  const pageSuffix = page > 1 ? `, pagina ${page}` : "";

  const breadcrumbs = [{ name: "Acasă", href: "/" }, { name: "Produse", href: "/produse" }];

  if (!line) {
    return {
      title: params.q ? `Rezultate pentru „${params.q}”` : cat ? `${cat} ACURATA` : "Produse ACURATA",
      h1: params.q ? `Rezultate pentru „${params.q}”` : cat ?? "Produse ACURATA",
      description: "Caută în catalogul ACURATA pentru cabinet și laborator după cod ISO sau nume.",
      intro: null,
      canonical: "/produse",
      indexable: false,
      page,
      breadcrumbs,
    };
  }

  const info = LINE_INFO[line];
  breadcrumbs.push({ name: info.title, href: lineHref(line) });
  if (cat) breadcrumbs.push({ name: cat, href: listingHref({ linie: params.linie, categorie: params.categorie }, {}) });

  const base = listingHref({ linie: params.linie, categorie: cat ? params.categorie : undefined }, {});
  const canonical = page > 1 ? `${base}?pagina=${page}` : base;

  if (params.q) {
    return {
      title: `Rezultate pentru „${params.q}” în ${info.title}`,
      h1: `Rezultate pentru „${params.q}”`,
      description: LINE_SEO[line].description,
      intro: null,
      canonical: base,
      indexable: false,
      page,
      breadcrumbs,
    };
  }

  if (cat) {
    return {
      title: `${categoryPhrase(cat)} ACURATA pentru ${LINE_FOR[line]}${pageSuffix}`,
      h1: `${categoryPhrase(cat)} pentru ${LINE_FOR[line]}`,
      description: `${categoryIntro(cat, line)} Prețuri cu TVA, livrare în toată România.`,
      intro: page === 1 ? categoryIntro(cat, line) : null,
      canonical,
      indexable: !narrowed,
      page,
      breadcrumbs,
    };
  }

  return {
    title: `${LINE_SEO[line].title}${pageSuffix}`,
    h1: info.title,
    description: LINE_SEO[line].description,
    intro: page === 1 ? LINE_SEO[line].intro : null,
    canonical,
    indexable: !narrowed,
    page,
    breadcrumbs,
  };
}

export function listingMetadata(seo: ListingSeo): Metadata {
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonical },
    robots: seo.indexable ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: openGraph({ title: seo.title, description: seo.description, url: seo.canonical }),
  };
}
