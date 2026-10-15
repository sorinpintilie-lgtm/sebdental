"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ChevronDown, Loader2, Lock, Mail, MailCheck, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product/ProductImage";
import { NetopiaBadge } from "@/components/NetopiaBadge";
import {
  EMPTY_CUSTOMER,
  JUDETE,
  validateCustomer,
  type CheckoutCustomer,
  type CustomerErrors,
  type ProductSnapshot,
} from "@/lib/checkout";
import { COMPANY, formatLei, roundLei, shippingFor, SHIPPING } from "@/lib/shop";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { cartSubtotal, useCartStore, type CartItem } from "@/stores/useCartStore";
import { useOrdersStore } from "@/stores/useOrdersStore";

const SAVED_KEY = "sebdental-date-livrare";
type Field = keyof CheckoutCustomer;

const FIELD_ORDER: Field[] = [
  "firstName", "lastName", "email", "phone", "company", "cui", "address", "city", "county", "postalCode", "acceptTerms",
];

function TextField({
  id,
  label,
  value,
  error,
  onChange,
  className,
  ...rest
}: {
  id: Field;
  label: string;
  value: string;
  error?: string;
  onChange: (v: string) => void;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id">) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        className="field"
        {...rest}
      />
      {error && (
        <p id={`${id}-err`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-8 first:border-t-0 first:pt-0">
      <fieldset>
        <legend className="flex items-center gap-3 text-lg font-semibold">
          <span className="grid size-7 place-items-center rounded-full bg-accent-soft text-sm text-accent-ink">{n}</span>
          {title}
        </legend>
        <div className="mt-5">{children}</div>
      </fieldset>
    </div>
  );
}

function newOrderId() {
  const rand = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0, 5);
  return `SEB-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

/** Plain-text order for the email fallback (used while card payments are not active). */
function orderEmail(orderId: string, c: CheckoutCustomer, items: CartItem[], subtotal: number, shipping: number, total: number) {
  const lines = items.map(
    (i) => `- ${i.product.sku} | ${i.product.name} | ${i.qty} buc x ${formatLei(i.product.priceLei ?? 0)} = ${formatLei((i.product.priceLei ?? 0) * i.qty)}`,
  );
  const body = [
    `Comandă ${orderId}`,
    "",
    "PRODUSE",
    ...lines,
    "",
    `Subtotal: ${formatLei(subtotal)}`,
    `Livrare: ${shipping === 0 ? "gratuită" : formatLei(shipping)}`,
    `TOTAL: ${formatLei(total)} (TVA inclus)`,
    "",
    "CLIENT",
    c.type === "pj" ? `Firmă: ${c.company}, CUI ${c.cui}` : "Persoană fizică",
    `Nume: ${c.firstName} ${c.lastName}`,
    `Telefon: ${c.phone}`,
    `Email: ${c.email}`,
    `Adresă livrare: ${c.address}, ${c.city}, jud. ${c.county}, ${c.postalCode}`,
    c.notes.trim() ? `Observații: ${c.notes.trim()}` : "",
    "",
    "Am citit și accept Termenii și condițiile și Politica de retur.",
  ]
    .filter((l, idx, arr) => !(l === "" && arr[idx - 1] === ""))
    .join("\n");
  return `mailto:${COMPANY.email}?subject=${encodeURIComponent(`Comandă nouă ${orderId}`)}&body=${encodeURIComponent(body)}`;
}

export function CheckoutForm({ paymentsEnabled }: { paymentsEnabled: boolean }) {
  const hydrated = useHydrated();
  const items = useCartStore((s) => s.items);
  const refresh = useCartStore((s) => s.refresh);
  const clearCart = useCartStore((s) => s.clear);
  const recordOrder = useOrdersStore((s) => s.record);

  const [c, setC] = useState<CheckoutCustomer>(EMPTY_CUSTOMER);
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [emailed, setEmailed] = useState<{ orderId: string; href: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Pre-fill details saved from a previous order on this device.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_KEY);
      if (saved) setC((prev) => ({ ...prev, ...JSON.parse(saved), acceptTerms: false }));
    } catch {
      /* storage unavailable */
    }
  }, []);

  const set = <K extends Field>(k: K, v: CheckoutCustomer[K]) => {
    setC((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const subtotal = cartSubtotal(items);
  const shipping = shippingFor(subtotal);
  const total = roundLei(subtotal + shipping);

  function saveDetails() {
    try {
      const { acceptTerms: _ignored, ...toSave } = c;
      localStorage.setItem(SAVED_KEY, JSON.stringify(toSave));
    } catch {
      /* storage unavailable */
    }
  }

  function focusFirstError(errs: CustomerErrors) {
    const first = FIELD_ORDER.find((f) => errs[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");
    const errs = validateCustomer(c);
    setErrors(errs);
    if (Object.keys(errs).length) {
      focusFirstError(errs);
      return;
    }

    if (!paymentsEnabled) {
      const orderId = newOrderId();
      const href = orderEmail(orderId, c, items, subtotal, shipping, total);
      saveDetails();
      recordOrder({
        orderId,
        ntpID: null,
        createdAt: new Date().toISOString(),
        total,
        status: "pending",
        items: items.map((i) => ({ product: i.product, qty: i.qty })),
      });
      setEmailed({ orderId, href });
      window.location.href = href;
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/netopia/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: c,
          items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
          expectedTotal: total,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && Array.isArray(data.priceUpdate)) {
        refresh(data.priceUpdate as ProductSnapshot[]);
        setServerError(data.error);
        setSubmitting(false);
        return;
      }
      if (!res.ok || !data.paymentURL) {
        if (data.fields) {
          setErrors(data.fields);
          focusFirstError(data.fields);
        }
        setServerError(data.error || "Plata nu a putut fi inițiată. Încearcă din nou.");
        setSubmitting(false);
        return;
      }

      saveDetails();
      recordOrder({
        orderId: data.orderId,
        ntpID: data.ntpID,
        createdAt: new Date().toISOString(),
        total: data.total,
        status: "pending",
        items: items.map((i) => ({ product: i.product, qty: i.qty })),
      });
      window.location.assign(data.paymentURL);
    } catch {
      setServerError("Conexiunea a eșuat. Verifică internetul și încearcă din nou.");
      setSubmitting(false);
    }
  }

  if (emailed) {
    return (
      <section className="mx-auto max-w-lg py-10 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-accent-soft text-accent-ink">
          <MailCheck className="size-7" />
        </div>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Mai e un pas: trimite emailul</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Comanda <span className="code text-fg">{emailed.orderId}</span> s-a deschis în aplicația ta de email, completată. Trimite-o și te
          contactăm pentru confirmare și plată.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Button
            size="lg"
            onClick={() => {
              clearCart();
              window.location.assign("/cont");
            }}
          >
            Am trimis emailul
          </Button>
          <Button asChild variant="outline" size="lg">
            <a href={emailed.href}>
              <Mail /> Deschide din nou
            </a>
          </Button>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Nu se deschide nimic? Sună-ne la{" "}
          <a href={COMPANY.phoneHref} className="text-primary underline underline-offset-4">
            {COMPANY.phone}
          </a>{" "}
          sau scrie la {COMPANY.email}.
        </p>
      </section>
    );
  }

  if (!hydrated) {
    return (
      <div className="grid gap-10 lg:grid-cols-[1fr_400px]" aria-busy="true">
        <div className="h-[640px] animate-pulse rounded-xl bg-surface-2" />
        <div className="h-80 animate-pulse rounded-xl bg-surface-2" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center text-center">
        <div className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent-ink">
          <ShoppingBag className="size-6" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold">Coșul este gol</h1>
        <p className="mt-2 text-muted-foreground">Adaugă produse din catalog sau folosește comanda rapidă după cod.</p>
        <div className="mt-6 flex gap-2">
          <Button asChild>
            <Link href="/produse">Vezi produsele</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/comanda-rapida">Comandă rapidă</Link>
          </Button>
        </div>
      </section>
    );
  }

  const submitLabel = submitting ? (
    <>
      <Loader2 className="animate-spin" /> Se pregătește plata
    </>
  ) : paymentsEnabled ? (
    <>
      <Lock /> Plătește {formatLei(total)}
    </>
  ) : (
    <>
      <Mail /> Trimite comanda
    </>
  );

  const summary = (
    <>
            <ul className="mt-4 max-h-80 space-y-4 overflow-y-auto pr-1">
              {items.map(({ productId, qty, product }) => (
                <li key={productId} className="flex gap-3">
                  <div className="relative shrink-0">
                    <ProductImage src={product.image} alt="" sizes="56px" inset="sm" className="size-14 rounded-lg border border-line" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-fg px-1 text-[11px] font-semibold text-bg">
                      {qty}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm leading-snug">{product.name}</p>
                    <p className="code text-[11px] text-muted-foreground">{product.sku}</p>
                  </div>
                  <p className="shrink-0 text-sm font-medium tabular-nums">{formatLei((product.priceLei ?? 0) * qty)}</p>
                </li>
              ))}
            </ul>

            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatLei(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>Livrare prin curier</dt>
                <dd className="tabular-nums">{shipping === 0 ? "Gratuită" : formatLei(shipping)}</dd>
              </div>
              {shipping > 0 && (
                <p className="text-xs text-muted-foreground">
                  Livrare gratuită de la {formatLei(SHIPPING.freeFromLei)}. Mai adaugă {formatLei(SHIPPING.freeFromLei - subtotal)}.
                </p>
              )}
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <dt className="font-semibold">Total</dt>
                <dd className="text-2xl font-semibold tabular-nums tracking-tight">{formatLei(total)}</dd>
              </div>
              <p className="text-right text-xs text-muted-foreground">TVA inclus</p>
            </dl>
    </>
  );

  return (
    <div>
      <Link href="/produse" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-fg">
        <ArrowLeft className="size-4" /> Continuă cumpărăturile
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">Finalizează comanda</h1>

      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-6 grid items-start gap-4 md:mt-8 lg:grid-cols-[1fr_400px] lg:gap-10">
        <details className="group rounded-xl border border-line bg-surface lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
            <span className="flex items-center gap-2 font-medium">
              <ShoppingBag className="size-4 text-primary" />
              {items.length === 1 ? "1 produs" : `${items.length} produse`}
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </span>
            <span className="font-semibold tabular-nums">{formatLei(total)}</span>
          </summary>
          <div className="border-t border-line px-5 pb-5">{summary}</div>
        </details>
        <div className="space-y-8 rounded-xl border border-line bg-surface p-4 sm:p-5 md:p-8">
          <Section n={1} title="Facturare">
            <div role="radiogroup" aria-label="Tip client" className="inline-grid grid-cols-2 rounded-lg bg-surface-2 p-1">
              {(
                [
                  ["pf", "Persoană fizică"],
                  ["pj", "Firmă / cabinet"],
                ] as const
              ).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={c.type === v}
                  onClick={() => set("type", v)}
                  className={cn(
                    "rounded-md px-4 py-2 text-sm font-medium transition-colors",
                    c.type === v ? "bg-surface text-fg shadow-sm" : "text-muted-foreground hover:text-fg",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {c.type === "pj" && (
                <>
                  <TextField id="company" label="Denumire firmă" value={c.company} error={errors.company} onChange={(v) => set("company", v)} autoComplete="organization" />
                  <TextField id="cui" label="CUI" value={c.cui} error={errors.cui} onChange={(v) => set("cui", v)} placeholder="RO12345678" />
                </>
              )}
              <TextField id="firstName" label="Prenume" value={c.firstName} error={errors.firstName} onChange={(v) => set("firstName", v)} autoComplete="given-name" />
              <TextField id="lastName" label="Nume" value={c.lastName} error={errors.lastName} onChange={(v) => set("lastName", v)} autoComplete="family-name" />
              <TextField id="email" label="Email" type="email" value={c.email} error={errors.email} onChange={(v) => set("email", v)} autoComplete="email" inputMode="email" />
              <TextField id="phone" label="Telefon" type="tel" value={c.phone} error={errors.phone} onChange={(v) => set("phone", v)} autoComplete="tel" placeholder="07xx xxx xxx" />
            </div>
          </Section>

          <Section n={2} title="Adresa de livrare">
            <div className="grid gap-4 sm:grid-cols-6">
              <TextField
                id="address"
                label="Stradă, număr, bloc, apartament"
                value={c.address}
                error={errors.address}
                onChange={(v) => set("address", v)}
                autoComplete="street-address"
                className="sm:col-span-6"
              />
              <TextField id="city" label="Localitate" value={c.city} error={errors.city} onChange={(v) => set("city", v)} autoComplete="address-level2" className="sm:col-span-2" />
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label htmlFor="county" className="text-sm font-medium">
                  Județ
                </label>
                <select
                  id="county"
                  name="county"
                  value={c.county}
                  onChange={(e) => set("county", e.target.value)}
                  aria-invalid={errors.county ? true : undefined}
                  className="field"
                  autoComplete="address-level1"
                >
                  <option value="">Alege</option>
                  {JUDETE.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
                {errors.county && <p className="text-sm text-danger">{errors.county}</p>}
              </div>
              <TextField
                id="postalCode"
                label="Cod poștal"
                value={c.postalCode}
                error={errors.postalCode}
                onChange={(v) => set("postalCode", v.replace(/\D/g, "").slice(0, 6))}
                autoComplete="postal-code"
                inputMode="numeric"
                className="sm:col-span-2"
              />
              <div className="flex flex-col gap-1.5 sm:col-span-6">
                <label htmlFor="notes" className="text-sm font-medium">
                  Observații <span className="font-normal text-muted-foreground">(opțional)</span>
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  value={c.notes}
                  onChange={(e) => set("notes", e.target.value.slice(0, 500))}
                  className="field"
                  placeholder="Interval de livrare, persoană de contact..."
                />
              </div>
            </div>
          </Section>

          <Section n={3} title={paymentsEnabled ? "Plata" : "Confirmare"}>
            <div className="flex items-start gap-3 rounded-lg border border-line bg-surface-2/60 p-4 text-sm">
              <Lock className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-muted-foreground">
                {paymentsEnabled
                  ? "Vei fi redirecționat pe pagina securizată NETOPIA Payments pentru introducerea datelor cardului. Datele cardului nu ajung la noi."
                  : "Plata online cu cardul va fi disponibilă în curând. Trimite comanda acum: se deschide un email completat automat, iar noi te contactăm pentru confirmare și plată."}
              </p>
            </div>
            <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="acceptTerms"
                checked={c.acceptTerms}
                onChange={(e) => set("acceptTerms", e.target.checked)}
                aria-invalid={errors.acceptTerms ? true : undefined}
                className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
              />
              <span>
                Am citit și sunt de acord cu{" "}
                <Link href="/termeni-si-conditii" target="_blank" className="text-primary underline underline-offset-4">
                  Termenii și condițiile
                </Link>
                , cu{" "}
                <Link href="/politica-de-retur" target="_blank" className="text-primary underline underline-offset-4">
                  Politica de retur
                </Link>{" "}
                și cu prelucrarea datelor conform{" "}
                <Link href="/gdpr" target="_blank" className="text-primary underline underline-offset-4">
                  Politicii GDPR
                </Link>
                .
              </span>
            </label>
            {errors.acceptTerms && <p className="ml-7 mt-1.5 text-sm text-danger">{errors.acceptTerms}</p>}
          </Section>
        </div>

        <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-semibold">Comanda ta</h2>
            {summary}

            {serverError && (
              <div role="alert" className="mt-4 flex gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p>{serverError}</p>
              </div>
            )}

            <Button type="submit" size="lg" className="mt-5 w-full" disabled={submitting}>
              {submitLabel}
            </Button>
          </div>

          {paymentsEnabled && (
            <div className="flex flex-wrap items-center justify-center gap-3 px-2">
              <NetopiaBadge className="h-8 w-40" />
            </div>
          )}
        </aside>

        {serverError && (
          <div role="alert" className="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm text-danger lg:hidden">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{serverError}</p>
          </div>
        )}

        <div className="mobile-bar lg:hidden">
          <div className="mx-auto flex h-16 max-w-xl items-center gap-3 px-4">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-xs text-muted-foreground">Total cu TVA</p>
              <p className="text-lg font-semibold tabular-nums">{formatLei(total)}</p>
            </div>
            <Button type="submit" size="lg" className="h-11 px-5" disabled={submitting}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
