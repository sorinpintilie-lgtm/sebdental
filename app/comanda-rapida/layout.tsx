import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Comandă rapidă după cod",
  description: "Lipește lista de coduri ISO cu cantități și adaugă toate produsele în coș dintr-o singură mișcare.",
  alternates: { canonical: "/comanda-rapida" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
