import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { catalogStats, getBrands } from "@/lib/catalog";
import { COMPANY } from "@/lib/shop";

export const metadata: Metadata = {
  title: "Despre noi",
  description: `${COMPANY.brand} livrează freze, discuri și polipanți pentru cabinete stomatologice și laboratoare de tehnică dentară din toată țara.`,
  alternates: { canonical: "/despre-noi" },
};

export default function DespreNoiPage() {
  const stats = catalogStats();
  const brands = getBrands().map((b) => b.name);

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <section className="prose-doc">
        <h1>Despre {COMPANY.brand}</h1>
        <p>
          {COMPANY.brand} este magazinul online al {COMPANY.legalName}, din {COMPANY.addressShort}. Aprovizionăm cabinete stomatologice și laboratoare
          de tehnică dentară cu instrumentar rotativ: freze diamantate și carbid, discuri, polipanți, perii și accesorii.
        </p>
        <p>
          Catalogul are {stats.products.toLocaleString("ro-RO")} de produse de la {brands.slice(0, -1).join(", ")} și {brands.at(-1)}. Fiecare produs are codul
          ISO al producătorului, astfel încât găsești exact freza pe care o folosești deja, fără echivalențe aproximative.
        </p>
        <h2>Cum lucrăm</h2>
        <ul>
          <li>Cauți după cod, nume sau caracteristici și vezi prețul cu TVA înainte de comandă.</li>
          <li>Plătești online cu cardul, prin NETOPIA Payments.</li>
          <li>Pentru cantități mari sau produse cu preț la cerere îți trimitem o ofertă.</li>
          <li>Livrăm prin curier în toată țara.</li>
        </ul>
      </section>
      <div className="lg:row-span-2">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-line">
          <Image
            src="/female-dentist-with-assistant-working-in-dental-cl-2026-01-07-07-00-33-utc.jpg"
            alt="Medic stomatolog și asistentă lucrând în cabinet"
            fill
            sizes="(min-width: 1024px) 520px, 100vw"
            className="object-cover"
          />
        </div>
      </div>
      <div className="-mt-4 flex flex-wrap gap-2 lg:-mt-8">
          <Button asChild size="lg">
            <Link href="/produse">Vezi catalogul</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/contact">Contact</Link>
          </Button>
      </div>
    </div>
  );
}
