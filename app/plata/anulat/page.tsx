"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/shop";
import { useOrdersStore } from "@/stores/useOrdersStore";

function Cancelled() {
  const orderId = useSearchParams().get("orderId") ?? "";
  const setStatus = useOrdersStore((s) => s.setStatus);

  useEffect(() => {
    if (orderId) setStatus(orderId, "failed");
  }, [orderId, setStatus]);

  return (
    <section className="mx-auto max-w-lg py-10 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-danger-soft">
        <XCircle className="size-7 text-danger" />
      </div>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Plata a fost anulată</h1>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        Nu ți-a fost retrasă nicio sumă. Produsele au rămas în coș și poți relua plata oricând.
      </p>
      {orderId && <p className="code mt-4 text-sm text-muted-foreground">{orderId}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Button asChild size="lg">
          <Link href="/checkout">Reia plata</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <a href={COMPANY.phoneHref}>Ai nevoie de ajutor? {COMPANY.phone}</a>
        </Button>
      </div>
    </section>
  );
}

export default function AnulatPage() {
  return (
    <Suspense>
      <Cancelled />
    </Suspense>
  );
}
