import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { COMPANY } from "@/lib/shop";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "Contact",
  `Contactează ${COMPANY.brand} pentru oferte, comenzi și informații despre instrumentarul dentar. Telefon ${COMPANY.phone}.`,
  "/contact",
);

export default function ContactPage() {
  const rows = [
    { icon: Phone, label: "Telefon", value: COMPANY.phone, href: COMPANY.phoneHref },
    { icon: Mail, label: "Email", value: COMPANY.email, href: `mailto:${COMPANY.email}` },
    { icon: Clock, label: "Program", value: COMPANY.hours },
    { icon: MapPin, label: "Sediu", value: COMPANY.address },
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Contact</h1>
        <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">
          Te ajutăm să găsești codul potrivit, îți facem ofertă pentru produsele cu preț la cerere și urmărim comanda până la livrare.
        </p>
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {rows.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="flex gap-4 py-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
              <div>
                <p className="text-sm text-muted-foreground">{label}</p>
                {href ? (
                  <a href={href} className="font-medium hover:text-primary">
                    {value}
                  </a>
                ) : (
                  <p className="font-medium">{value}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          {COMPANY.legalName}, CUI {COMPANY.cui}, Nr. Reg. Com. {COMPANY.regCom}
        </p>
      </section>

      <section className="rounded-xl border border-line bg-surface p-6 md:p-8">
        <h2 className="text-xl font-semibold">Trimite-ne un mesaj</h2>
        <p className="mt-1 text-sm text-muted-foreground">Mesajul se deschide în aplicația ta de email, gata de trimis.</p>
        <ContactForm />
      </section>
    </div>
  );
}
