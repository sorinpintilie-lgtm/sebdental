import Link from "next/link";
import type { VariantAxis } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { VariantSelect } from "@/components/product/VariantSelect";

/**
 * Variant chooser. Every option is a link to that variant's own page (own code, price,
 * photo, URL). Dashed options exist only in another combination: picking one jumps to the
 * closest variant and may change another choice.
 */
export function VariantPicker({ axes }: { axes: VariantAxis[] }) {
  if (axes.length === 0) return null;
  return (
    <div className="space-y-5">
      {axes.map((axis) => {
        if (axis.key === "code" && axis.options.length > 6) {
          return <VariantSelect key="code" label="Alege codul" options={axis.options} />;
        }
        const current = axis.options.find((o) => o.current);
        return (
          <fieldset key={axis.key}>
            <legend className="text-sm">
              <span className="text-muted-foreground">{axis.label}: </span>
              <span className="font-medium">{current?.label ?? "alege"}</span>
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {axis.options.map((o) =>
                o.current ? (
                  <span
                    key={o.value}
                    aria-current="true"
                    className={cn(
                      "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border-2 border-primary bg-accent-soft px-3.5 text-sm font-semibold text-accent-ink sm:h-10",
                      axis.key === "code" && "code text-[13px]",
                    )}
                  >
                    {o.label}
                  </span>
                ) : (
                  <Link
                    key={o.value}
                    href={`/produs/${o.slug}`}
                    scroll={false}
                    title={o.exact ? undefined : "Disponibil în altă combinație"}
                    className={cn(
                      "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border bg-surface px-3.5 text-sm transition-colors hover:border-fg/40 sm:h-10",
                      o.exact ? "border-line" : "border-dashed border-line text-muted-foreground",
                      axis.key === "code" && "code text-[13px]",
                    )}
                  >
                    {o.label}
                  </Link>
                ),
              )}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
