"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ShankDemo {
  code: string;
  group: string;
  name: string;
  detail: string;
  count: number;
  image: string;
  /** source photo height (ACURATA photos share one scale, 2250 = longest) */
  h: number;
}

interface Props {
  example: { sku: string; slug: string | null };
  shanks: ShankDemo[];
  materials: { name: string; code: string; count: number; href: string }[];
}

const GRITS = [
  { code: "494", name: "Ultrafină", ring: "#f4f4f2", border: true },
  { code: "504", name: "Extrafină", ring: "#f1c40f" },
  { code: "514", name: "Fină", ring: "#d63a2f" },
  { code: "524", name: "Medie", ring: "#2f6fd6" },
  { code: "534", name: "Grosieră", ring: "#2e9e57" },
  { code: "544", name: "Super grosieră", ring: "#1a1a1a" },
];

const LABELS = ["Material", "Tijă", "Formă", "Granulație", "Diametru"];

export function IsoDecoder({ example, shanks, materials }: Props) {
  const groups = example.sku.split(" ");
  const [active, setActive] = useState(1);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  // Gentle auto-advance so it reads as interactive; stops for good on first interaction,
  // never runs off-screen or with reduced motion.
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    const t = setInterval(() => visible && setActive((a) => (a + 1) % 5), 3600);
    return () => {
      clearInterval(t);
      io.disconnect();
    };
  }, [auto]);

  const pick = (i: number) => {
    setAuto(false);
    setActive(i);
  };

  const diameter = (Number(groups[4]) / 10).toLocaleString("ro-RO");
  const grit = GRITS.find((g) => g.code === groups[3]);

  return (
    <div ref={ref}>
      <div role="tablist" aria-label="Grupele codului ISO" className="grid grid-cols-5 gap-1 sm:gap-3">
        {groups.map((g, i) => (
          <button
            key={i}
            role="tab"
            type="button"
            aria-selected={active === i}
            aria-controls="iso-panel"
            onClick={() => pick(i)}
            className={cn(
              "group flex flex-col items-center rounded-xl px-0.5 pb-2.5 pt-2 transition-colors duration-300 sm:pb-4 sm:pt-3",
              active === i ? "bg-accent-soft" : "hover:bg-surface-2",
            )}
          >
            <span
              className={cn(
                "code text-[clamp(1.5rem,7.6vw,4.25rem)] font-semibold leading-none tracking-tight transition-colors duration-300",
                active === i ? "text-primary" : "text-fg/40 group-hover:text-fg/70",
              )}
            >
              {g}
            </span>
            <span
              className={cn(
                "mt-2 text-[11px] font-medium transition-colors sm:mt-3 sm:text-sm",
                active === i ? "text-accent-ink" : "text-muted-foreground",
              )}
            >
              {LABELS[i]}
            </span>
          </button>
        ))}
      </div>

      <div id="iso-panel" role="tabpanel" className="mt-4 min-h-[300px] rounded-2xl border border-line bg-surface p-5 sm:mt-6 sm:min-h-[280px] sm:p-8">
        <div key={active} className="animate-in fade-in slide-in-from-bottom-1 duration-300">
          {active === 0 && (
            <Panel title={`${groups[0]}: diamant`} body="Prima grupă arată materialul părții active. 806 este diamant, 500 este carbură de tungsten (carbid).">
              <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
                {materials.map((m) => (
                  <Link key={m.name} href={m.href} className="group rounded-xl border border-line p-4 transition-colors hover:border-fg/30">
                    <p className="code text-sm text-muted-foreground">{m.code}</p>
                    <p className="mt-1 font-semibold">{m.name}</p>
                    <p className="mt-3 flex items-center gap-1 text-sm text-primary">
                      {m.count} produse <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </p>
                  </Link>
                ))}
              </div>
            </Panel>
          )}

          {active === 1 && (
            <Panel title={`${groups[1]}: tijă FG`} body="A doua grupă arată tija, deci piesa în care intră freza. Aceeași formă există adesea pe toate trei.">
              <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-6">
                {shanks.map((s) => (
                  <Link key={s.code} href={`/produse?compat=${s.code}`} className="group flex flex-col items-center text-center">
                    <div className="flex h-44 w-full items-end justify-center rounded-xl bg-[linear-gradient(180deg,#f2faf6,#ddf1e6)] pb-3 sm:h-52">
                      <div className="relative w-10 mix-blend-multiply sm:w-12" style={{ height: `${(s.h / 1900) * 90}%` }}>
                        <Image src={s.image} alt="" fill sizes="96px" className="object-cover transition-transform duration-500 group-hover:-translate-y-1.5" />
                      </div>
                    </div>
                    <p className="code mt-3 text-lg font-semibold text-primary">{s.code}</p>
                    <p className="text-sm font-medium">{s.name}</p>
                    <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{s.detail}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="code">{s.group}</span>, {s.count} produse
                    </p>
                  </Link>
                ))}
              </div>
            </Panel>
          )}

          {active === 2 && (
            <Panel
              title={`${groups[2]}: sferă`}
              body="A treia grupă este forma părții active. Sferă, con invers, cilindru, flacără sau pară: fiecare are numărul ei, același la toți producătorii."
            >
              <Link href="/produse?q=806%20314%20001" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                Toate diamantele sferice FG <ArrowRight className="size-4" />
              </Link>
            </Panel>
          )}

          {active === 3 && (
            <Panel title={`${groups[3]}: granulație ${grit?.name.toLowerCase() ?? ""}`} body="La diamante, a patra grupă este granulația. Inelul colorat de pe tijă o arată dintr-o privire.">
              <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {GRITS.map((g) => (
                  <li
                    key={g.code}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors",
                      g.code === groups[3] ? "border-primary bg-accent-soft" : "border-line",
                    )}
                  >
                    <span
                      className={cn("h-3 w-10 rounded-full", g.border && "ring-1 ring-line")}
                      style={{ background: g.ring }}
                      aria-hidden
                    />
                    <span className="code text-xs text-muted-foreground">{g.code}</span>
                    <span className="text-xs font-medium leading-tight">{g.name}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {active === 4 && (
            <Panel title={`${groups[4]}: ${diameter} mm`} body="Ultima grupă este diametrul maxim al părții active, în zecimi de milimetru. 012 înseamnă 1,2 mm, 023 înseamnă 2,3 mm.">
              <div className="mt-8 max-w-md">
                <div className="flex items-end gap-1.5">
                  {[8, 10, 12, 14, 16, 18, 21, 23].map((d) => (
                    <div key={d} className="flex flex-1 flex-col items-center gap-2">
                      <span
                        className={cn("rounded-full", d === Number(groups[4]) ? "bg-primary" : "bg-line")}
                        style={{ width: `${d * 1.6}px`, height: `${d * 1.6}px` }}
                      />
                      <span className={cn("code text-[11px]", d === Number(groups[4]) ? "font-semibold text-primary" : "text-muted-foreground")}>
                        {String(d).padStart(3, "0")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>

      {example.slug && (
        <p className="mt-4 text-sm text-muted-foreground">
          Exemplu real din catalog:{" "}
          <Link href={`/produs/${example.slug}`} className="code text-primary hover:underline">
            {example.sku}
          </Link>
        </p>
      )}
    </div>
  );
}

function Panel({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h3>
      <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}
