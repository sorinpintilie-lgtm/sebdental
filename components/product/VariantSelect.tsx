"use client";

import { useRouter } from "next/navigation";
import type { VariantOption } from "@/lib/catalog";

/** Native select for long code lists: opens the system picker on phones. */
export function VariantSelect({ label, options }: { label: string; options: (VariantOption & { hint?: string })[] }) {
  const router = useRouter();
  const current = options.find((o) => o.current);
  return (
    <label className="block">
      <span className="text-sm text-muted-foreground">
        {label} <span className="text-muted-foreground">({options.length} variante)</span>
      </span>
      <select
        className="field code mt-2 h-12"
        value={current?.slug ?? ""}
        onChange={(e) => router.push(`/produs/${e.target.value}`, { scroll: false })}
      >
        {options.map((o) => (
          <option key={o.slug} value={o.slug}>
            {o.label}
            {o.hint ? `  ${o.hint}` : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
