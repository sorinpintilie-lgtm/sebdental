"use client";

import { useRouter, useSearchParams } from "next/navigation";

const OPTIONS = [
  ["relevanta", "Relevanță"],
  ["pret-mic", "Preț crescător"],
  ["pret-mare", "Preț descrescător"],
  ["cod", "Cod produs"],
] as const;

export function SortSelect() {
  const router = useRouter();
  const params = useSearchParams();
  const value = params.get("sort") ?? "relevanta";

  return (
    <label className="flex w-full items-center gap-2 text-sm">
      <span className="hidden text-muted-foreground sm:inline">Sortare</span>
      <select
        className="field h-11 w-full min-w-0 lg:h-10 lg:w-auto lg:min-w-40 lg:text-sm"
        value={value}
        onChange={(e) => {
          const sp = new URLSearchParams(params.toString());
          if (e.target.value === "relevanta") sp.delete("sort");
          else sp.set("sort", e.target.value);
          sp.delete("pagina");
          router.push(`/produse${sp.size ? `?${sp}` : ""}`);
        }}
      >
        {OPTIONS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
