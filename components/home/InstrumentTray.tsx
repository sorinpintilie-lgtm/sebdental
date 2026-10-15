import Link from "next/link";
import Image from "next/image";
import { products } from "@/data/products";
import { displayName } from "@/lib/catalog-shared";

/**
 * Hero visual: real instruments from the catalog standing on a tray, to scale.
 * The ACURATA product photos share one scale (750 px wide, height = instrument length,
 * 2250 px = longest HP), so column heights below keep their true relative size.
 * White photo backgrounds disappear into the tray via mix-blend-multiply; the tray is
 * always light, like a product surface, in both colour schemes.
 */
const PICKS: { sku: string; h: number }[] = [
  { sku: "500 204 001 071 023", h: 1100 },
  { sku: "806 104 173 524 025", h: 1900 },
  { sku: "800 314 278 514 020", h: 1100 },
  { sku: "500 104 257 140 060", h: 2250 },
  { sku: "800 314 167 514 011", h: 1100 },
  { sku: "530 104 278 140 040", h: 2250 },
  { sku: "806 313 249 524 012", h: 1100 },
  { sku: "500 104 277 140 040", h: 1900 },
];

const MAX_H = 2250;

export function InstrumentTray({ className = "" }: { className?: string }) {
  const items = PICKS.map(({ sku, h }) => {
    const p = products.find((x) => x.sku === sku && x.image);
    return p ? { p, h } : null;
  }).filter(Boolean) as { p: (typeof products)[number]; h: number }[];

  if (items.length === 0) return null;

  return (
    <figure
      className={`relative overflow-hidden rounded-2xl bg-[linear-gradient(180deg,#f2faf6_0%,#ddf1e6_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_40px_80px_-40px_rgba(15,90,60,0.45)] ring-1 ring-[#0f7a5a]/10 ${className}`}
    >
      {/* soft key light from the top left */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_20%_0%,rgba(255,255,255,0.95),transparent_60%)]" />
      {/* tray floor */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(180deg,transparent,rgba(15,90,60,0.07))] sm:h-20" />
      <div aria-hidden className="pointer-events-none absolute inset-x-5 bottom-12 h-px bg-[#0f7a5a]/15 sm:bottom-16" />

      <ul className="relative mx-auto flex h-[240px] max-w-[560px] items-end justify-center gap-[2%] px-4 pb-12 pt-8 sm:h-[360px] sm:pb-16 lg:h-[440px]">
        {items.map(({ p, h }, i) => (
          <li
            key={p.id}
            className="tray-item relative w-[10.5%] max-w-[62px] mix-blend-multiply"
            style={{ height: `${(h / MAX_H) * 100}%`, ["--i" as string]: i }}
          >
            <Link
              href={`/produs/${p.slug}`}
              aria-label={`${displayName(p.name, p.sku)}, cod ${p.sku}`}
              className="group block h-full outline-offset-4"
            >
              <span className="relative block h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-3 group-focus-visible:-translate-y-3">
                <Image
                  src={p.image}
                  alt=""
                  fill
                  priority={i < 4}
                  sizes="(min-width: 1024px) 160px, 18vw"
                  className="object-cover"
                />
              </span>
              {/* contact shadow on the tray */}
              <span
                aria-hidden
                className="absolute -bottom-1.5 left-1/2 h-2 w-[70%] -translate-x-1/2 rounded-[50%] bg-[#0b3d2c]/25 blur-[3px] transition-opacity duration-500 group-hover:opacity-40"
              />
              <span className="code pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0f1614] px-2 py-1 text-[11px] font-medium opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 lg:block">
                <span className="text-white">{p.sku}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <figcaption className="absolute inset-x-5 bottom-3.5 flex items-center justify-between text-[11px] text-[#2c4a3f] sm:bottom-5 sm:text-xs">
        <span>Instrumente din catalog, la aceeași scară</span>
        <span className="hidden sm:inline">Alege una pentru detalii</span>
      </figcaption>
    </figure>
  );
}
