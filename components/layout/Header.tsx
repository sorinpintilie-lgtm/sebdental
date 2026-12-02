"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Heart, Menu, Phone, Search, ShoppingBag, Truck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { COMPANY, SHIPPING } from "@/lib/shop";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { cartCount, useCartStore } from "@/stores/useCartStore";
import { useWishlistStore } from "@/stores/useWishlistStore";

const links = [
  { href: "/produse/cabinet", label: "Cabinet", long: "ACURATA Cabinet" },
  { href: "/produse/laborator", label: "Laborator", long: "ACURATA Laborator" },
  { href: "/comanda-rapida", label: "Comandă rapidă" },
  { href: "/ghiduri", label: "Ghiduri" },
  { href: "/contact", label: "Contact" },
];

const openSearch = () => window.dispatchEvent(new Event("open-search-palette"));

function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground ring-2 ring-bg">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Header() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const openCart = useCartStore((s) => s.open);
  const count = useCartStore((s) => cartCount(s.items));
  const favs = useWishlistStore((s) => s.items.length);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <div className="border-b border-line bg-surface text-xs text-muted-foreground">
        <div className="mx-auto flex h-8 max-w-[1320px] items-center justify-center gap-4 px-4 sm:h-9 sm:justify-between md:px-8">
          <a href={COMPANY.phoneHref} className="hidden items-center gap-1.5 hover:text-fg sm:inline-flex">
            <Phone className="size-3.5" />
            <span>
              {COMPANY.phone}
              <span className="hidden sm:inline">, {COMPANY.hours}</span>
            </span>
          </a>
          <p className="inline-flex items-center gap-1.5">
            <Truck className="size-3.5" />
            <span>
              Livrare gratuită de la <strong className="font-medium text-fg">{SHIPPING.freeFromLei} lei</strong>
            </span>
          </p>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/75">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center gap-2 px-4 sm:h-16 sm:gap-3 md:px-8">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="-ml-2 lg:hidden" aria-label="Deschide meniul">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[86vw] max-w-sm border-r border-line bg-surface p-0">
              <SheetHeader className="border-b border-line px-5 py-4">
                <SheetTitle className="text-left">Meniu</SheetTitle>
              </SheetHeader>
              <nav className="grid gap-1 p-3">
                {[...links, { href: "/listele-mele", label: "Favorite" }, { href: "/cont", label: "Comenzile mele" }].map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={cn(
                      "rounded-lg px-3 py-3 text-[15px] hover:bg-surface-2",
                      isActive(l.href) && "bg-accent-soft font-medium text-accent-ink",
                    )}
                  >
                    {"long" in l ? l.long : l.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-auto border-t border-line p-5 text-sm text-muted-foreground">
                <p>{COMPANY.phone}</p>
                <p>{COMPANY.email}</p>
              </div>
            </SheetContent>
          </Sheet>

          <Link href="/" className="shrink-0" aria-label="SebDental, pagina principală">
            <Image src="/Sdental.png" alt="SebDental" width={907} height={320} priority className="h-8 w-auto md:h-9" />
          </Link>

          <nav className="ml-4 hidden items-center gap-0.5 whitespace-nowrap lg:flex xl:ml-6 xl:gap-1" aria-label="Navigare principală">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-2 hover:text-fg",
                  isActive(l.href) && "text-fg",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Caută în catalog (Ctrl K)"
              className="hidden h-10 w-56 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-3 text-sm text-muted-foreground transition-colors hover:border-fg/25 lg:flex xl:w-72"
            >
              <Search className="size-4" />
              <span className="flex-1 text-left">Caută cod sau produs</span>
              <kbd className="code rounded border border-line px-1.5 py-0.5 text-[10px]">Ctrl K</kbd>
            </button>
            <Button asChild variant="ghost" size="icon" className="lg:hidden">
              <a href={COMPANY.phoneHref} aria-label={`Sună la ${COMPANY.phone}`}>
                <Phone />
              </a>
            </Button>
            <Button variant="ghost" size="icon" className="-mr-2 lg:hidden" onClick={openSearch} aria-label="Caută în catalog">
              <Search />
            </Button>
            <Button asChild variant="ghost" size="icon" className="relative hidden lg:inline-flex">
              <Link href="/listele-mele" aria-label={`Favorite (${hydrated ? favs : 0})`}>
                <Heart />
                {hydrated && <CountBadge n={favs} />}
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" className="hidden lg:inline-flex">
              <Link href="/cont" aria-label="Comenzile mele">
                <UserRound />
              </Link>
            </Button>
            <Button variant="ghost" size="icon" className="relative hidden lg:inline-flex" onClick={openCart} aria-label={`Coș (${hydrated ? count : 0} produse)`}>
              <ShoppingBag />
              {hydrated && <CountBadge n={count} />}
            </Button>
          </div>
        </div>
      </header>
    </>
  );
}
