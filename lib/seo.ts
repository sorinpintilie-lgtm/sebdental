export const SITE_NAME = "SebDental";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://sebdentalstore.ro").replace(/\/$/, "");

export const DEFAULT_TITLE = "Freze dentare profesionale pentru cabinet și laborator";
export const DEFAULT_DESCRIPTION =
  "Freze dentare ACURATA pentru cabinet și laborator: diamantate, carbid, discuri și polipanți. Căutare după cod ISO, comandă rapidă și livrare în toată țara.";

export const DEFAULT_OG_IMAGE = "/young-female-dentist-in-dental-office-dentist-at-2026-01-09-06-51-47-utc.jpg";

export const DEFAULT_KEYWORDS = [
  "freze dentare",
  "freze acurata",
  "freze diamantate",
  "freze carbid",
  "freze FG",
  "freze RA",
  "freze HP",
  "consumabile stomatologice",
  "instrumente stomatologice",
  "frezedentare",
  "sebdental",
];

export const absoluteUrl = (path = "/") => new URL(path, SITE_URL).toString();


/** Date the catalog content last changed; used as <lastmod> in the sitemap. Update when products change. */
export const SITE_UPDATED = "2026-12-11";

/**
 * Next.js replaces the layout's openGraph object instead of merging it, so pages that set
 * their own openGraph start from these defaults to keep site name, locale and a share image.
 */
export function openGraph(og: { title: string; description: string; url: string; type?: "website" | "article"; images?: { url: string; alt?: string }[] }) {
  return {
    siteName: SITE_NAME,
    locale: "ro_RO",
    type: og.type ?? "website",
    title: og.title,
    description: og.description,
    url: absoluteUrl(og.url),
    images: og.images?.length ? og.images : [{ url: absoluteUrl(DEFAULT_OG_IMAGE), width: 1200, height: 630, alt: SITE_NAME }],
  };
}

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/** Title, description, canonical and share card for a simple page. */
export function pageMetadata(title: string, description: string, path: string) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: openGraph({ title: `${title} | ${SITE_NAME}`, description, url: path }),
  };
}
