"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Mail, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product/ProductImage";
import { Price } from "@/components/product/Price";
import { quoteHref } from "@/components/product/ProductActions";
import { MAX_QTY, type ProductSnapshot } from "@/lib/checkout";
import { formatLei } from "@/lib/shop";
import { useCartStore } from "@/stores/useCartStore";

interface Row {
  code: string;
  qty: number;
  match: ProductSnapshot | null;
  suggestions: ProductSnapshot[];
}

/**
 * One product per line. Code groups are 3 characters with single spaces, so a trailing
 * number is read as quantity only when the separator is unambiguous:
 * "806 314 001 524 012   5" | "806314001524012;5" | "010.204.010.300.060 x5" | "... 012 5"
 */
const QTY_AT_END = /^(.*?)(?:\s*[;,\t]\s*|\s+[xX*]\s*|\s{2,}|\s+(?=\d{1,2}$))(\d{1,3})$/;

function parse(text: string): { code: string; qty: number }[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(QTY_AT_END);
      const code = (m ? m[1] : line).trim();
      const qty = Math.min(MAX_QTY, Math.max(1, Number(m?.[2] ?? 1)));
      return { code, qty };
    })
    .filter((r) => r.code.length >= 3)
    .slice(0, 200);
}

export default function ComandaRapidaPage() {
  const add = useCartStore((s) => s.add);
  const openCart = useCartStore((s) => s.open);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function lookup() {
    const parsed = parse(text);
    if (!parsed.length) {
      setError("Scrie cel puțin un cod de produs.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codes: parsed.map((p) => p.code) }),
      });
      const data = await res.json();
      setRows(
        parsed.map((p, i) => ({
          ...p,
          match: data.results?.[i]?.match ?? null,
          suggestions: data.results?.[i]?.suggestions ?? [],
        })),
      );
    } catch {
      setError("Căutarea a eșuat. Încearcă din nou.");
    } finally {
      setLoading(false);
    }
  }

  const choose = (i: number, p: ProductSnapshot) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, match: p, suggestions: [] } : r)));

  const buyable = rows.filter((r) => r.match && r.match.priceLei != null);
  const onRequest = rows.filter((r) => r.match && r.match.priceLei == null);
  const notFound = rows.filter((r) => !r.match);
  const total = buyable.reduce((s, r) => s + (r.match!.priceLei ?? 0) * r.qty, 0);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr]">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Comandă rapidă după cod</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Un produs pe rând: codul, apoi cantitatea. Codurile pot avea spații, puncte sau nimic între grupe.
        </p>
        <label htmlFor="codes" className="mt-6 block text-sm font-medium">
          Lista de coduri
        </label>
        <textarea
          id="codes"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          spellCheck={false}
          className="field code mt-2 text-sm leading-7"
          placeholder={"806 314 001 524 012   5\n500104001001023   2\n010.204.010.300.060 x10"}
        />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <div className="mt-4 flex gap-2">
          <Button onClick={lookup} disabled={loading} size="lg">
            {loading && <Loader2 className="animate-spin" />} Găsește produsele
          </Button>
          {rows.length > 0 && (
            <Button
              variant="ghost"
              size="lg"
              onClick={() => {
                setRows([]);
                setText("");
              }}
            >
              Golește
            </Button>
          )}
        </div>
      </section>

      <section aria-live="polite">
        {rows.length === 0 ? (
          <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted-foreground">
            Rezultatele apar aici, cu prețul fiecărui produs găsit.
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-line px-5 py-4 text-sm">
              <span className="inline-flex items-center gap-1.5 text-primary">
                <CheckCircle2 className="size-4" /> {buyable.length} găsite
              </span>
              {onRequest.length > 0 && <span className="text-muted-foreground">{onRequest.length} cu preț la cerere</span>}
              {notFound.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-warn">
                  <AlertTriangle className="size-4" /> {notFound.length} negăsite
                </span>
              )}
            </div>
            <ul className="divide-y divide-line">
              {rows.map((r, i) => (
                <li key={`${r.code}-${i}`} className="flex items-center gap-3 px-5 py-3">
                  {r.match ? (
                    <>
                      <ProductImage src={r.match.image} alt="" sizes="48px" inset="sm" className="size-12 shrink-0 rounded-lg border border-line" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/produs/${r.match.slug}`} className="line-clamp-1 text-sm font-medium hover:text-primary">
                          {r.match.name}
                        </Link>
                        <p className="code text-xs text-muted-foreground">{r.match.sku}</p>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={MAX_QTY}
                        value={r.qty}
                        onChange={(e) =>
                          setRows((rs) => rs.map((x, j) => (j === i ? { ...x, qty: Math.min(MAX_QTY, Math.max(1, Number(e.target.value) || 1)) } : x)))
                        }
                        className="field h-9 w-16 px-2 text-center text-sm"
                        aria-label={`Cantitate ${r.match.sku}`}
                      />
                      <div className="w-24 text-right">
                        {r.match.priceLei == null ? (
                          <a href={quoteHref(r.match, r.qty)} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                            <Mail className="size-3.5" /> Cere ofertă
                          </a>
                        ) : (
                          <Price value={r.match.priceLei * r.qty} size="sm" />
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="code">{r.code}</span> <span className="text-warn">nu există în catalog</span>
                      </p>
                      {r.suggestions.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground">Ai vrut:</span>
                          {r.suggestions.map((s) => (
                            <button key={s.id} type="button" onClick={() => choose(i, s)} className="code rounded-full bg-surface-2 px-2.5 py-1 hover:bg-accent-soft">
                              {s.sku}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    aria-label="Elimină rândul"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4">
              <p className="text-sm">
                Total produse găsite: <strong className="tabular-nums">{formatLei(total)}</strong>
              </p>
              <Button
                disabled={buyable.length === 0}
                onClick={() => {
                  buyable.forEach((r) => add(r.match!, r.qty, false));
                  openCart();
                }}
              >
                Adaugă {buyable.length} în coș
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
