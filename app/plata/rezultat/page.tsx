"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMPANY, formatLei } from "@/lib/shop";
import { useCartStore } from "@/stores/useCartStore";
import { useOrdersStore, type LocalOrderStatus } from "@/stores/useOrdersStore";

type View = "checking" | LocalOrderStatus | "unknown";

function Result() {
  const params = useSearchParams();
  const orderId = params.get("orderId") ?? "";
  const clearCart = useCartStore((s) => s.clear);
  const setStatus = useOrdersStore((s) => s.setStatus);
  const order = useOrdersStore((s) => s.orders.find((o) => o.orderId === orderId));
  const ntpID = order?.ntpID ?? params.get("ntpID") ?? "";
  const [view, setView] = useState<View>("checking");

  useEffect(() => {
    if (!orderId) {
      setView("unknown");
      return;
    }
    if (!ntpID) {
      // Order started on another device / storage cleared: we cannot query the status.
      setView("unknown");
      return;
    }
    let cancelled = false;
    let attempt = 0;

    const check = async () => {
      attempt += 1;
      try {
        const res = await fetch(`/api/netopia/status?orderId=${encodeURIComponent(orderId)}&ntpID=${encodeURIComponent(ntpID)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (cancelled) return;
        const outcome = data.outcome as View;
        if (outcome === "paid" || outcome === "failed" || outcome === "refunded") {
          setView(outcome);
          setStatus(orderId, outcome);
          if (outcome === "paid") clearCart();
          return;
        }
        if (outcome === "pending" && attempt < 6) {
          setTimeout(check, 2500);
          return;
        }
        setView(outcome === "pending" ? "pending" : "unknown");
      } catch {
        if (!cancelled) setView("unknown");
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [orderId, ntpID, clearCart, setStatus]);

  const content: Record<View, { icon: React.ReactNode; title: string; body: string }> = {
    checking: {
      icon: <Loader2 className="size-7 animate-spin text-muted-foreground" />,
      title: "Verificăm plata",
      body: "Confirmăm tranzacția cu NETOPIA Payments. Durează câteva secunde.",
    },
    paid: {
      icon: <CheckCircle2 className="size-7 text-primary" />,
      title: "Plata a fost confirmată",
      body: "Îți mulțumim! Am primit comanda și o pregătim de expediere. Confirmarea plății vine pe email de la NETOPIA.",
    },
    pending: {
      icon: <Clock className="size-7 text-warn" />,
      title: "Plata este în procesare",
      body: "Banca nu a finalizat încă tranzacția. Vei primi confirmarea pe email imediat ce plata este aprobată.",
    },
    failed: {
      icon: <XCircle className="size-7 text-danger" />,
      title: "Plata nu a fost efectuată",
      body: "Tranzacția a fost refuzată sau anulată și nu ți-a fost retrasă nicio sumă. Produsele au rămas în coș.",
    },
    refunded: {
      icon: <Clock className="size-7 text-muted-foreground" />,
      title: "Plata a fost rambursată",
      body: "Pentru detalii despre această comandă te rugăm să ne contactezi.",
    },
    unknown: {
      icon: <Clock className="size-7 text-muted-foreground" />,
      title: "Nu putem afișa statusul plății",
      body: "Dacă plata a reușit, primești confirmarea pe email de la NETOPIA Payments. Pentru orice nelămurire, sună-ne.",
    },
  };
  const c = content[view];

  return (
    <section className="mx-auto max-w-lg py-10 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-surface-2">{c.icon}</div>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{c.title}</h1>
      <p className="mt-3 leading-relaxed text-muted-foreground">{c.body}</p>

      {orderId && (
        <div className="mx-auto mt-8 grid max-w-sm grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-left text-sm">
          <div className="bg-surface p-4">
            <p className="text-xs text-muted-foreground">Număr comandă</p>
            <p className="code mt-1 font-medium">{orderId}</p>
          </div>
          <div className="bg-surface p-4">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="mt-1 font-medium tabular-nums">{order ? formatLei(order.total) : "-"}</p>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {view === "failed" ? (
          <Button asChild size="lg">
            <Link href="/checkout">Încearcă din nou</Link>
          </Button>
        ) : (
          <Button asChild size="lg">
            <Link href="/produse">Continuă cumpărăturile</Link>
          </Button>
        )}
        <Button asChild variant="outline" size="lg">
          <a href={COMPANY.phoneHref}>Sună-ne: {COMPANY.phone}</a>
        </Button>
      </div>
    </section>
  );
}

export default function RezultatPlataPage() {
  return (
    <Suspense>
      <Result />
    </Suspense>
  );
}
