import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // Private pages: cart, account, payment, API.
          "/checkout",
          "/cont",
          "/listele-mele",
          "/plata",
          "/api/",
          // Internal search results and re-sorted or filtered copies of listing pages:
          // endless combinations with no content of their own. Pages (?pagina=) stay crawlable.
          "/*?*q=",
          "/*?*sort=",
          "/*?*compat=",
          "/*?*material=",
          "/*?*granulatie=",
          "/*?*diametru=",
          "/*?*aplicatie=",
          "/*?*pret=",
          "/*?*brand=",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
