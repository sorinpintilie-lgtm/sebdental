import Link from "next/link";
import Image from "next/image";
import { NetopiaBadge } from "@/components/NetopiaBadge";
import { COMPANY } from "@/lib/shop";
import { isNetopiaConfigured } from "@/lib/netopia";

const shop = [
  { href: "/produse/cabinet", label: "ACURATA Cabinet" },
  { href: "/produse/laborator", label: "ACURATA Laborator" },
  { href: "/comanda-rapida", label: "Comandă rapidă după cod" },
  { href: "/ghiduri", label: "Ghiduri și cataloage PDF" },
  { href: "/listele-mele", label: "Favorite" },
];

const info = [
  { href: "/despre-noi", label: "Despre noi" },
  { href: "/contact", label: "Contact" },
  { href: "/termeni-si-conditii", label: "Termeni și condiții" },
  { href: "/politica-de-retur", label: "Livrare și retur" },
  { href: "/gdpr", label: "Protecția datelor (GDPR)" },
  { href: "/politica-cookies", label: "Politica de cookies" },
];

function Col({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-4 space-y-2.5 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-14 md:grid-cols-2 md:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
        <div className="max-w-sm">
          <Image src="/Sdental.png" alt="SebDental" width={907} height={320} className="h-9 w-auto" />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Freze ACURATA, discuri, polipanți și accesorii pentru cabinete stomatologice și laboratoare de tehnică dentară.
          </p>
          <address className="mt-5 space-y-1 text-xs not-italic leading-relaxed text-muted-foreground">
            <p className="font-medium text-fg">{COMPANY.legalName}</p>
            <p>
              CUI {COMPANY.cui}, Nr. Reg. Com. {COMPANY.regCom}
            </p>
            <p>{COMPANY.address}</p>
          </address>
        </div>

        <Col title="Magazin">
          {shop.map((l) => (
            <p key={l.href}>
              <Link href={l.href} className="hover:text-fg">
                {l.label}
              </Link>
            </p>
          ))}
        </Col>

        <Col title="Informații">
          {info.map((l) => (
            <p key={l.href}>
              <Link href={l.href} className="hover:text-fg">
                {l.label}
              </Link>
            </p>
          ))}
        </Col>

        <Col title="Contact">
          <p>
            <a href={COMPANY.phoneHref} className="text-base font-medium text-fg hover:text-primary">
              {COMPANY.phone}
            </a>
          </p>
          <p>
            <a href={`mailto:${COMPANY.email}`} className="hover:text-fg">
              {COMPANY.email}
            </a>
          </p>
          <p>{COMPANY.hours}</p>
        </Col>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-6 px-4 py-6 md:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <NetopiaBadge className="h-10 w-[200px]" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="nofollow noopener noreferrer" aria-label="ANPC, soluționarea alternativă a litigiilor">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="https://etamade-com.github.io/anpc-sal-sol-logo/anpc-sal.svg" alt="ANPC SAL" width={250} height={50} loading="lazy" className="h-[50px] w-[250px]" />
            </a>
            <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="nofollow noopener noreferrer" aria-label="Soluționarea online a litigiilor">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="https://etamade-com.github.io/anpc-sal-sol-logo/anpc-sol.svg" alt="SOL" width={250} height={50} loading="lazy" className="h-[50px] w-[250px]" />
            </a>
          </div>
        </div>
        <p className="mx-auto max-w-[1320px] px-4 pb-8 text-xs text-muted-foreground md:px-8">
          © {new Date().getFullYear()} {COMPANY.legalName} Prețurile includ TVA.{isNetopiaConfigured() && " Plățile cu cardul sunt procesate securizat de NETOPIA Payments."}
        </p>
      </div>
    </footer>
  );
}
