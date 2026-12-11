import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { LineSummary } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const tallest = (line: LineSummary) => Math.max(...line.picks.map((p) => p.h));

/** Big entry card for ACURATA Cabinet / ACURATA Laborator: real instruments, name, top categories. */
export function LineCard({
  line,
  className,
  headingLevel = "h2",
  hero = false,
}: {
  line: LineSummary;
  className?: string;
  headingLevel?: "h2" | "h3";
  /** Bigger version used as the home page hero. */
  hero?: boolean;
}) {
  const Heading = headingLevel;
  const topCategories = [...line.categories].sort((a, b) => b.count - a.count).slice(0, 4);

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] duration-200 hover:border-fg/20 hover:shadow-[var(--shadow-card)]",
        className,
      )}
    >
      <div
        aria-hidden
        className={cn("relative h-44 overflow-hidden bg-[linear-gradient(180deg,#f2faf6_0%,#ddf1e6_100%)] sm:h-52", hero && "sm:h-56 lg:h-64")}
      >
        <div className="absolute inset-0 bg-[radial-gradient(120%_70%_at_20%_0%,rgba(255,255,255,0.95),transparent_60%)]" />
        <ul className="relative flex h-full items-end justify-center -space-x-3 px-6 pb-6 pt-5">
          {line.picks.map((p, i) => (
            // Photos are 750 px wide and as tall as the instrument, so the aspect ratio keeps them
            // uncropped; the tallest one in each card fills the tray, the rest stay to scale.
            <li
              key={p.image}
              className="relative flex-none mix-blend-multiply"
              style={{ height: `${(p.h / tallest(line)) * 100}%`, aspectRatio: `750 / ${p.h}` }}
            >
              <span className="relative block h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1.5" style={{ transitionDelay: `${i * 40}ms` }}>
                <Image src={p.image} alt="" fill sizes="60px" className="object-cover" />
              </span>
            </li>
          ))}
        </ul>
        <div className="absolute inset-x-6 bottom-5 h-px bg-[#0f7a5a]/15" />
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <Heading className={cn("text-2xl font-semibold tracking-tight", hero && "md:text-3xl")}>
          <Link href={line.href} className="after:absolute after:inset-0 hover:text-primary">
            {line.title}
          </Link>
        </Heading>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{line.blurb}</p>

        <ul className="relative z-10 mt-5 flex flex-wrap gap-1.5">
          {topCategories.map((c) => (
            <li key={c.slug}>
              <Link
                href={`${line.href}?categorie=${c.slug}`}
                className="inline-flex rounded-full border border-line bg-bg px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm">
          <span className="text-muted-foreground">
            {line.families.toLocaleString("ro-RO")} produse, {line.codes.toLocaleString("ro-RO")} coduri
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-primary">
            Vezi produsele <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </p>
      </div>
    </article>
  );
}
