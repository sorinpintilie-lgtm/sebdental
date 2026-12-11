import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "Comandă rapidă după cod",
  "Lipește lista de coduri ISO cu cantități și adaugă toate produsele în coș dintr-o singură mișcare.",
  "/comanda-rapida",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
